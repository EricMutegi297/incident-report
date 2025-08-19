import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import socket from '../socket'; // Centralized socket instance
import logo from './images/logo.png';
import '../App.css';

const AddCase = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    taskingDate: new Date().toISOString().split('T')[0], // Default to today
    serviceNumber: '', // Start empty
    isCivilian: false,
    rank: '',
    name: '',
    unit: '',
    offence: '',
    description: '',
  });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [caseId, setCaseId] = useState(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socketConnected, setSocketConnected] = useState(socket.connected);

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);

    socket.on('connect', () => setSocketConnected(true));
    socket.on('connect_error', () => {
      setSocketConnected(false);
      setError('Real-time updates unavailable. You can still submit cases.');
    });
    socket.on('disconnect', () => setSocketConnected(false));

    socket.emit('ping');

    return () => {
      clearInterval(timer);
      socket.off('connect');
      socket.off('connect_error');
      socket.off('disconnect');
    };
  }, []);

  // Validate form data
  const validateForm = useCallback(() => {
    if (!formData.taskingDate) return 'Tasking Date is required.';
    if (!formData.serviceNumber.trim())
      return formData.isCivilian ? 'ID Number is required.' : 'Service Number is required.';
    if (!formData.isCivilian && !formData.rank) return 'Rank is required for non-civilian cases.';
    if (!formData.name.trim()) return 'Name is required.';
    if (!formData.unit.trim()) return 'Unit is required.';
    if (!formData.offence.trim()) return 'Offence is required.';
    if (!formData.description.trim()) return 'Description is required.';
    if (new Date(formData.taskingDate) > new Date()) return 'Tasking Date cannot be in the future.';
    if (!/^[a-zA-Z0-9]{1,20}$/.test(formData.serviceNumber.trim())) {
      return formData.isCivilian
        ? 'ID Number must be alphanumeric and up to 20 characters.'
        : 'Service Number must be alphanumeric and up to 20 characters.';
    }
    return '';
  }, [formData]);

  const handleChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'isCivilian' && checked ? { rank: '' } : {}),
    }));
    setError('');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      setIsSubmitting(false);
      return;
    }

    try {
      const { serviceNumber, isCivilian } = formData;
      if (!serviceNumber.trim()) {
        throw new Error(isCivilian ? 'ID Number is required.' : 'Service Number is required.');
      }

      console.log('Sending case creation request:', formData);
      const response = await fetch('http://localhost:5000/api/public/cases/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          taskingDate: new Date(formData.taskingDate).toISOString(),
        }),
      });

      const result = await response.json();
      console.log('Case creation response:', result);

      if (response.ok) {
        setCaseId(result.case.caseId);
        setFormData({
          taskingDate: new Date().toISOString().split('T')[0],
          serviceNumber: '', // Clear serviceNumber for next case
          isCivilian: false,
          rank: '',
          name: '',
          unit: '',
          offence: '',
          description: '',
        });
        if (socketConnected) {
          socket.emit('caseUpdated');
        } else {
          setError('Case added, but real-time updates may be delayed.');
        }
      } else {
        setError(
          result.message ||
            'Failed to add case. Please check your input or try again later.'
        );
      }
    } catch (error) {
      setError(`Error adding case: ${error.message}`);
      console.error('Case creation error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddAnother = useCallback(() => {
    setCaseId(null);
    setError('');
  }, []);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Africa/Nairobi',
  });

  const ranks = [
    'Rec', 'Spte', 'Cpl', 'Sgt', 'Ssgt', 'Wo1', 'Wo11', 'CADET', '2lt',
    'Lt', 'Capt', 'Maj', 'Lt Col', 'Col', 'Maj Gen', 'Gen', 'Bdr',
  ];

  return (
    <div className="add-case-page" role="main">
      <header className="form-header">
        <img src={logo} alt="Military Police Corps Logo" className="logo" />
        <h1>Add Case</h1>
      </header>
      <div className="date-clock" aria-live="polite">
        <p>Today's Date: {today}</p>
        <p>Current Time: {currentTime.toLocaleTimeString('en-US', { timeZone: 'Africa/Nairobi' })}</p>
      </div>

      {!caseId && (
        <main>
          <form onSubmit={handleSubmit} className="case-form" noValidate>
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="form-group">
              <label htmlFor="taskingDate">Tasking Date:</label>
              <input
                type="date"
                id="taskingDate"
                name="taskingDate"
                value={formData.taskingDate}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                max={new Date().toISOString().split('T')[0]}
                aria-required="true"
              />
            </div>
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  name="isCivilian"
                  checked={formData.isCivilian}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  aria-label="Is Civilian"
                />
                Is Civilian
              </label>
            </div>
            <div className="form-group">
              <label htmlFor="serviceNumber">{formData.isCivilian ? 'ID Number:' : 'Service Number:'}</label>
              <input
                type="text"
                id="serviceNumber"
                name="serviceNumber"
                value={formData.serviceNumber}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                maxLength={20}
                placeholder={formData.isCivilian ? 'Enter ID Number' : 'Enter Service Number'}
                aria-required="true"
              />
            </div>
            <div className="form-group">
              <label htmlFor="rank">Rank:</label>
              <select
                id="rank"
                name="rank"
                value={formData.rank}
                onChange={handleChange}
                disabled={formData.isCivilian || isSubmitting}
                required={!formData.isCivilian}
                aria-required={!formData.isCivilian}
              >
                <option value="">Select Rank</option>
                {ranks.map((rank) => (
                  <option key={rank} value={rank}>{rank}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="name">Name:</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                maxLength={100}
                aria-required="true"
              />
            </div>
            <div className="form-group">
              <label htmlFor="unit">Unit:</label>
              <input
                type="text"
                id="unit"
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                maxLength={50}
                aria-required="true"
              />
            </div>
            <div className="form-group">
              <label htmlFor="offence">Offence:</label>
              <input
                type="text"
                id="offence"
                name="offence"
                value={formData.offence}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                maxLength={100}
                aria-required="true"
              />
            </div>
            <div className="form-group">
              <label htmlFor="description">Description:</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                disabled={isSubmitting}
                maxLength={1000}
                rows={5}
                aria-required="true"
              />
            </div>
            <button
              type="submit"
              className="submit-button"
              disabled={isSubmitting}
              aria-label={isSubmitting ? 'Submitting case' : 'Submit case'}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Case'}
            </button>
          </form>
        </main>
      )}

      {caseId && (
        <div className="success-message" role="alert">
          <h2>Case Added Successfully!</h2>
          <p>Case ID: {caseId}</p>
          <button onClick={handleAddAnother} className="submit-button" disabled={isSubmitting}>
            Add Another Case
          </button>
          <button
            onClick={() => navigate('/')}
            className="submit-button"
            style={{ marginLeft: '10px' }}
          >
            Back to Home
          </button>
        </div>
      )}
    </div>
  );
};

export default AddCase;