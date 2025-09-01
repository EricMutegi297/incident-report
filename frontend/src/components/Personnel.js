import React, { useState, useEffect, useContext } from 'react';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { DutyContext } from '../context/DutyContext';
import logo from './images/logo.png';
import './personnel.css';

const ranks = [
  'Rec', 'Spte', 'Cpl', 'Sgt', 'Ssgt', 'Wo1', 'Wo11', 'CADET',
  '2lt', 'Lt', 'Capt', 'Maj', 'Lt Col', 'Col', 'Maj Gen', 'Gen', 'Bdr',
];

// Format a date to DD/MM/YYYY in EAT timezone
const formatDate = (date) => {
  if (!date || isNaN(new Date(date))) return '—';
  const eatDate = new Date(new Date(date).getTime() + 3 * 60 * 60 * 1000);
  return eatDate.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const Personnel = () => {
  const navigate = useNavigate();
  const context = useContext(DutyContext) || {};
  const { dutyError = null } = context;

  const [personnel, setPersonnel] = useState([]);
  const [currentDutyPersonnel, setCurrentDutyPersonnel] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    serviceNumber: '',
    rank: '',
    name: '',
    mobileNumber: '',
    email: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch all personnel data
  const fetchPersonnel = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No authentication token found. Please log in.');
        toast.error('Please log in to access personnel data.');
        navigate('/', { state: { openLoginModal: true } });
        return;
      }

      const response = await fetch('http://localhost:5000/api/personnel', {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 401) {
          localStorage.removeItem('token');
          setError('Session expired. Please log in again.');
          toast.error('Session expired. Please log in again.');
          navigate('/', { state: { openLoginModal: true } });
          return;
        }
        throw new Error(errorData.error || `Failed to fetch personnel (Status: ${response.status})`);
      }
      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('Expected an array of personnel, received: ' + JSON.stringify(data));
      }
      setPersonnel(data);
      if (data.length === 0) {
        toast.warn('No personnel found in the database.');
      }
    } catch (err) {
      setError(err.message);
      toast.error(`Error fetching personnel: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Fetch currently on-duty personnel
  const fetchCurrentDutyPersonnel = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please log in to access current duty data.');
        return;
      }
      const response = await fetch('http://localhost:5000/api/personnel/current', {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to fetch current duty personnel');
      }
      const data = await response.json();
      setCurrentDutyPersonnel(data.personnel || []);
    } catch (err) {
      toast.error(`Error fetching current duty: ${err.message}`);
    }
  };

  useEffect(() => {
    fetchPersonnel();
    fetchCurrentDutyPersonnel();
  }, []);

  // Handle input changes in forms
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: '' }));
  };

  // Form validation for adding personnel
  const validateForm = () => {
    const errors = {};
    if (!formData.serviceNumber.trim() || !/^\d{5,6}$/.test(formData.serviceNumber.trim())) {
      errors.serviceNumber = 'Service Number must be 5–6 digits';
    }
    if (!formData.rank) errors.rank = 'Rank is required';
    if (!formData.name.trim()) errors.name = 'Name is required';
    if (!formData.mobileNumber.trim() || !/^\+?\d{7,15}$/.test(formData.mobileNumber.trim())) {
      errors.mobileNumber = 'Valid Mobile Number is required';
    }
    if (!formData.email.trim()) errors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errors.email = 'Invalid email format';
    return errors;
  };

  // Add new personnel to backend
  const handleAddPersonnel = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      toast.error('Please fix form errors');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please log in to add personnel.');
        return;
      }
      const response = await fetch('http://localhost:5000/api/personnel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        body: JSON.stringify(formData),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to add personnel');
      }
      setShowAddModal(false);
      setFormData({ serviceNumber: '', rank: '', name: '', mobileNumber: '', email: '' });
      setFormErrors({});
      await fetchPersonnel();
      await fetchCurrentDutyPersonnel();
      toast.success('Personnel added successfully');
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Delete personnel by ID
  const handleDeletePersonnel = async (id) => {
    if (!window.confirm('Are you sure you want to delete this personnel?')) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please log in to delete personnel.');
        return;
      }
      const response = await fetch(`http://localhost:5000/api/personnel/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to delete personnel');
      }
      await fetchPersonnel();
      await fetchCurrentDutyPersonnel();
      toast.success('Personnel deleted successfully');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return <div className="loading">Loading personnel...</div>;
  }

  if (error || dutyError) {
    return (
      <div className="error">
        <p>Error: {error || dutyError}</p>
        <button
          onClick={() => {
            fetchPersonnel();
            fetchCurrentDutyPersonnel();
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <img src={logo} alt="OIRS Logo" className="sidebar-logo" />
          <h2 className="sidebar-title">OIRS | ADMIN</h2>
        </div>
        <ul>
          {[
            { name: 'Admin Dashboard', path: '/dashboard' },
            { name: 'Personnel', path: '/personnel', active: true },
            { name: 'Duties', path: '/duties' },
            { name: 'Teams', path: '/teams' },
            { name: 'Investigators', path: '/investigators' },
          ].map(({ name, path, active }) => (
            <li
              key={name}
              onClick={() => navigate(path)}
              className={active ? 'active' : ''}
            >
              {name}
            </li>
          ))}
        </ul>
      </aside>

      {/* Main Content */}
      <main className="main">
        <h1 className="main-title">Personnel Management</h1>

        {/* Controls */}
        <div className="controls">
          <div className="button-group">
            <button
              onClick={() => setShowAddModal(true)}
              className="control-button add"
            >
              Add Personnel
            </button>
          </div>
        </div>

        {/* Personnel Table */}
        <div className="table-container">
          <table>
            <thead>
              <tr>
                {['Service Number', 'Rank', 'Name', 'Mobile Number', 'Email', 'Duty Status', 'Duty Days', 'Actions'].map(head => (
                  <th key={head}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {personnel.length === 0 ? (
                <tr>
                  <td colSpan="8" className="no-personnel">
                    No personnel found. Try adding personnel or check your authentication.
                  </td>
                </tr>
              ) : (
                personnel.map((person, idx) => {
                  const currentDuty = currentDutyPersonnel.find(p => p.serviceNumber === person.serviceNumber);
                  const onDuty = currentDuty && currentDuty.dutyStatus === 'On Duty';
                  return (
                    <tr key={person._id} className={onDuty ? 'on-duty' : idx % 2 === 0 ? 'even' : 'odd'}>
                      <td>{person.serviceNumber}</td>
                      <td>{person.rank}</td>
                      <td>{person.name}</td>
                      <td>{person.mobileNumber}</td>
                      <td>{person.email}</td>
                      <td>
                        <span
                          title={onDuty ? `On duty: ${currentDuty?.shiftTime || ''} at ${currentDuty?.post || ''}` : 'Off duty'}
                          className={`duty-status ${onDuty ? 'on' : 'off'}`}
                        >
                          {onDuty ? 'On Duty' : 'Off Duty'}
                        </span>
                      </td>
                      <td>
                        {person.dutyDays && person.dutyDays.length > 0
                          ? person.dutyDays.map(d => `${d.day} (${formatDate(d.date)})`).join(', ')
                          : 'None'}
                      </td>
                      <td>
                        <button onClick={() => handleDeletePersonnel(person._id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Add Personnel Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button
              onClick={() => {
                setShowAddModal(false);
                setFormErrors({});
              }}
              className="close-button"
              aria-label="Close Add Personnel Modal"
            >
              ×
            </button>
            <h2>Add New Personnel</h2>
            <form onSubmit={handleAddPersonnel}>
              {['serviceNumber', 'name', 'mobileNumber', 'email'].map(field => (
                <div key={field} className="form-group">
                  <label>
                    {field.charAt(0).toUpperCase() + field.slice(1).replace(/([A-Z])/g, ' $1')}
                  </label>
                  <input
                    type={field === 'email' ? 'email' : field === 'mobileNumber' ? 'tel' : 'text'}
                    name={field}
                    value={formData[field]}
                    onChange={handleInputChange}
                  />
                  {formErrors[field] && (
                    <div className="form-error">{formErrors[field]}</div>
                  )}
                </div>
              ))}
              <div className="form-group">
                <label>Rank</label>
                <select
                  name="rank"
                  value={formData.rank}
                  onChange={handleInputChange}
                >
                  <option value="">Select Rank</option>
                  {ranks.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                {formErrors.rank && (
                  <div className="form-error">{formErrors.rank}</div>
                )}
              </div>
              <button type="submit" className="modal-button">
                Add Personnel
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Personnel;