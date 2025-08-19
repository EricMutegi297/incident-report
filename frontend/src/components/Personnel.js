import React, { useState, useEffect, useContext } from 'react';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { DutyContext } from '../context/DutyContext';
import logo from './images/logo.png';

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

// Get the day name in EAT timezone
const getDayName = (date) => {
  const eatDate = new Date(new Date(date).getTime() + 3 * 60 * 60 * 1000);
  return eatDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Nairobi' });
};

const Personnel = () => {
  const navigate = useNavigate();
  const context = useContext(DutyContext) || {};
  const { onDutyList = [], dutyError = null, fetchOnDutyList } = context;

  const [personnel, setPersonnel] = useState([]);
  const [currentDutyPersonnel, setCurrentDutyPersonnel] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDutyModal, setShowDutyModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedPersonnel, setSelectedPersonnel] = useState([]);
  const [availablePersonnel, setAvailablePersonnel] = useState([]);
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

  // Fetch available personnel for duty on a given date
  const fetchAvailablePersonnel = async (date) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please log in to access available personnel.');
        return;
      }
      const response = await fetch(`http://localhost:5000/api/duties/available-personnel?date=${date}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to fetch available personnel');
      }
      const data = await response.json();
      setAvailablePersonnel(Array.isArray(data.availablePersonnel) ? data.availablePersonnel : []);
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    fetchPersonnel();
    fetchCurrentDutyPersonnel();
    fetchAvailablePersonnel(selectedDate);
    if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
      fetchOnDutyList(selectedDate);
    }
  }, [selectedDate, fetchOnDutyList]);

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
      if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
        fetchOnDutyList(selectedDate);
      }
      toast.success('Personnel added successfully');
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Assign duty for selected personnel on a given date
  const handleAssignDuty = async (e) => {
    e.preventDefault();
    // Ensure one person per rank Sgt, Cpl, Spte
    if (selectedPersonnel.length !== 3 || !['Sgt', 'Cpl', 'Spte'].every(r => selectedPersonnel.some(p => p.rank === r))) {
      toast.error('Please select one personnel per rank (Sgt, Cpl, Spte)');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please log in to assign duties.');
        return;
      }
      const response = await fetch('http://localhost:5000/api/duties/assign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        body: JSON.stringify({
          date: selectedDate,
          personnel: selectedPersonnel,
          day: getDayName(selectedDate),
        }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to assign duty');
      }
      setShowDutyModal(false);
      setSelectedPersonnel([]);
      await fetchPersonnel();
      await fetchCurrentDutyPersonnel();
      if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
        fetchOnDutyList(selectedDate);
      }
      toast.success('Duty assigned successfully');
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
      if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
        fetchOnDutyList(selectedDate);
      }
      toast.success('Personnel deleted successfully');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div style={{
        padding: '3rem',
        textAlign: 'center',
        color: '#3ddad7',
        fontWeight: '600',
        fontSize: '1.7rem',
        fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        background: 'linear-gradient(135deg, #144266 0%, #62dadb 100%)',
        minHeight: '100vh',
      }}>
        Loading personnel...
      </div>
    );
  }

  if (error || dutyError) {
    return (
      <div style={{
        padding: '2rem',
        textAlign: 'center',
        color: '#ff4444',
        fontWeight: '700',
        fontSize: '1.2rem',
        fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        background: 'linear-gradient(135deg, #144266 0%, #36eded 100%)',
        minHeight: '100vh',
      }}>
        <p>Error: {error || dutyError}</p>
        <button
          onClick={() => {
            fetchPersonnel();
            fetchCurrentDutyPersonnel();
            if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
              fetchOnDutyList(selectedDate);
            }
          }}
          style={{
            marginTop: '1.5rem',
            padding: '12px 28px',
            backgroundColor: '#30adc9',
            color: '#fff',
            border: 'none',
            borderRadius: '30px',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '1rem',
            transition: 'background-color 0.3s ease',
            boxShadow: '0 2px 12px #28d6d6',
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #144266 0%, #3ddad7 80%, #80fff6 100%)',
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    }}>
      {/* Sidebar */}
      <aside style={{
        width: '270px',
        background: 'linear-gradient(180deg, #2780c2 0%, #0f4868 100%)',
        color: '#e6fbff',
        padding: '2rem 1.5rem',
        boxShadow: '3px 0 10px rgba(44,99,134,0.18)',
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '2.5rem' }}>
          <img src={logo} alt="OIRS Logo" style={{ height: 48, marginRight: 12, filter: 'drop-shadow(0 0 2px #8bf7fa)' }} />
          <h2 style={{ fontSize: '1.7rem', margin: 0, fontWeight: '700', letterSpacing: '2px' }}>OIRS | ADMIN</h2>
        </div>
        <ul style={{ listStyle: 'none', padding: 0, flexGrow: 1 }}>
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
              style={{
                marginBottom: 18,
                padding: '13px 20px',
                borderRadius: 25,
                cursor: 'pointer',
                backgroundColor: active ? '#23b6c7' : 'transparent',
                color: active ? '#163137' : '#e6fbff',
                fontWeight: active ? '700' : '600',
                transition: 'background-color 0.3s, color 0.3s',
                userSelect: 'none',
              }}
              onMouseEnter={e => {
                if (!active) {
                  e.target.style.backgroundColor = '#167ca3';
                  e.target.style.color = '#e3fff8';
                }
              }}
              onMouseLeave={e => {
                if (!active) {
                  e.target.style.backgroundColor = 'transparent';
                  e.target.style.color = '#e6fbff';
                }
              }}
            >
              {name}
            </li>
          ))}
        </ul>
      </aside>

      {/* Main Content */}
      <main style={{
        flex: 1,
        padding: '2.7rem 3rem',
        color: '#204823',
        overflowX: 'auto',
        backgroundColor: 'rgba(237, 254, 255, .98)',
        boxShadow: 'inset 0 0 60px 12px rgba(80, 235, 210, 0.14)',
      }}>
        <h1 style={{
          fontSize: '2.6rem',
          fontWeight: '800',
          letterSpacing: '1px',
          marginBottom: '2rem',
          color: '#157683',
          textShadow: '1px 1px 2px #60e1d6',
        }}>
          Personnel Management
        </h1>

        {/* Controls */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '2rem',
          gap: '12px',
          flexWrap: 'wrap',
        }}>
          <div>
            <label style={{
              marginRight: '12px',
              fontWeight: '600',
              fontSize: '1.08rem',
              color: '#277880',
            }}>
              Select Date:
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: '6px',
                border: '2px solid #22c6dd',
                fontSize: '1.1rem',
                fontWeight: '500',
                color: '#237d85',
                transition: 'border-color 0.3s',
                outline: 'none',
              }}
              onFocus={e => (e.target.style.borderColor = '#8ae6ea')}
              onBlur={e => (e.target.style.borderColor = '#22c6dd')}
            />
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {[
              {
                label: 'Refresh Duty List',
                onClick: () => {
                  fetchCurrentDutyPersonnel();
                  if (fetchOnDutyList && typeof fetchOnDutyList === 'function') {
                    fetchOnDutyList(selectedDate);
                  } else {
                    toast.warn('Duty list refresh unavailable');
                  }
                },
                bgColor: '#157683', hoverColor: '#246fad',
              },
              {
                label: 'Manage Duties',
                onClick: () => {
                  setShowDutyModal(true);
                  fetchAvailablePersonnel(selectedDate);
                },
                bgColor: '#119fa4', hoverColor: '#0d6771',
              },
              {
                label: 'Add Personnel',
                onClick: () => setShowAddModal(true),
                bgColor: '#22c6dd', hoverColor: '#2189a4',
              },
            ].map(({ label, onClick, bgColor, hoverColor }) => (
              <button
                key={label}
                onClick={onClick}
                style={{
                  padding: '14px 28px',
                  borderRadius: '50px',
                  backgroundColor: bgColor,
                  border: 'none',
                  color: '#fff',
                  fontWeight: '700',
                  fontSize: '1.04rem',
                  cursor: 'pointer',
                  boxShadow: `0 4px 10px ${bgColor}cc`,
                  transition: 'background-color 0.3s, box-shadow 0.3s',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={e => {
                  e.target.style.backgroundColor = hoverColor;
                  e.target.style.boxShadow = `0 6px 12px ${hoverColor}ee`;
                }}
                onMouseLeave={e => {
                  e.target.style.backgroundColor = bgColor;
                  e.target.style.boxShadow = `0 4px 10px ${bgColor}cc`;
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Personnel Table */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.99)',
          borderRadius: '13px',
          boxShadow: '0 6px 20px rgba(23, 235, 225, 0.19)',
          padding: '2rem',
          overflowX: 'auto',
        }}>
          <table style={{
            width: '100%',
            borderCollapse: 'separate',
            borderSpacing: '0 10px',
            fontSize: '1rem',
            color: '#245c69',
          }}>
            <thead>
              <tr style={{ color: '#1c81a2' }}>
                {['Service Number', 'Rank', 'Name', 'Mobile Number', 'Email', 'Duty Status', 'Duty Days', 'Actions'].map(head => (
                  <th key={head}
                    style={{
                      padding: '14px 18px',
                      backgroundColor: '#a6f7ea',
                      borderRadius: '10px 10px 0 0',
                      textAlign: 'left',
                      fontWeight: '700',
                      textShadow: '1px 1px 1px #5be3e4',
                      userSelect: 'none',
                    }}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {personnel.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{
                    padding: '1.5rem',
                    textAlign: 'center',
                    color: '#20808e',
                    fontWeight: '600',
                  }}>
                    No personnel found. Try adding personnel or check your authentication.
                  </td>
                </tr>
              ) : (
                personnel.map((person, idx) => {
                  const currentDuty = currentDutyPersonnel.find(p => p.serviceNumber === person.serviceNumber);
                  const onDuty = currentDuty && currentDuty.dutyStatus === 'On Duty';
                  const rowBg = onDuty ? 'rgba(44, 234, 195, 0.15)' : idx % 2 === 0 ? '#ecfcf9' : '#d3f7f1';
                  const hoverBg = onDuty ? 'rgba(12, 223, 159, 0.26)' : '#c2f0ea';
                  return (
                    <tr key={person._id}
                      style={{
                        backgroundColor: rowBg,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                        transition: 'background-color 0.25s',
                        cursor: 'default',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.backgroundColor = hoverBg)}
                      onMouseLeave={e => (e.currentTarget.style.backgroundColor = rowBg)}
                    >
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>{person.serviceNumber}</td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>{person.rank}</td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>{person.name}</td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>{person.mobileNumber}</td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>{person.email}</td>
                      <td style={{ padding: '10px 18px', borderBottom: '1px solid #a3f5ff' }}>
                        <span
                          title={onDuty ? `On duty: ${currentDuty?.shiftTime || ''} at ${currentDuty?.post || ''}` : 'Off duty'}
                          style={{
                            display: 'inline-block',
                            backgroundColor: onDuty ? '#5ce2be' : '#1aa095',
                            color: '#fff',
                            padding: '5px 15px',
                            borderRadius: '30px',
                            fontWeight: '600',
                            fontSize: '0.92rem',
                            textShadow: '0 1px 2px #227e94',
                            userSelect: 'none',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.08)')}
                          onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                        >
                          {onDuty ? 'On Duty' : 'Off Duty'}
                        </span>
                      </td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>
                        {person.dutyDays && person.dutyDays.length > 0
                          ? person.dutyDays.map(d => `${d.day} (${formatDate(d.date)})`).join(', ')
                          : 'None'}
                      </td>
                      <td style={{ padding: '14px 18px', borderBottom: '1px solid #a3f5ff' }}>
                        <button
                          onClick={() => handleDeletePersonnel(person._id)}
                          style={{
                            padding: '7px 15px',
                            backgroundColor: '#209ef1',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            boxShadow: '0 3px 7px #79e3ff55',
                            transition: 'background-color 0.3s',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#1689c6')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#209ef1')}
                        >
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
        <div style={{
          position: 'fixed',
          top: 0, left: 0,
          width: '100vw', height: '100vh',
          background: 'rgba(13, 71, 95, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1100,
        }}>
          <div style={{
            background: 'linear-gradient(180deg, #8ae6ea, #60e1d6)',
            padding: '2.5rem 3rem',
            borderRadius: '16px',
            width: '90%',
            maxWidth: '520px',
            boxShadow: '0 10px 30px 5px #1aa0bbcc',
            color: '#0b3d49',
            position: 'relative',
          }}>
            <button
              onClick={() => {
                setShowAddModal(false);
                setFormErrors({});
              }}
              style={{
                position: 'absolute',
                top: 15,
                right: 20,
                fontSize: '2rem',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: '#0f4868',
                padding: 0,
                lineHeight: 1,
                userSelect: 'none',
              }}
              aria-label="Close Add Personnel Modal"
            >
              ×
            </button>
            <h2 style={{ fontSize: '1.9rem', fontWeight: '700', marginBottom: '1.8rem' }}>
              Add New Personnel
            </h2>
            <form onSubmit={handleAddPersonnel}>
              {['serviceNumber', 'name', 'mobileNumber', 'email'].map(field => (
                <div key={field} style={{ marginBottom: '1.6rem' }}>
                  <label style={{
                    display: 'block',
                    fontWeight: '600',
                    marginBottom: '0.5rem',
                    color: '#104a5a',
                    fontSize: '1.05rem',
                  }}>
                    {field.charAt(0).toUpperCase() + field.slice(1).replace(/([A-Z])/g, ' $1')}
                  </label>
                  <input
                    type={field === 'email' ? 'email' : field === 'mobileNumber' ? 'tel' : 'text'}
                    name={field}
                    value={formData[field]}
                    onChange={handleInputChange}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderRadius: '8px',
                      border: '1.8px solid #22c6dd',
                      fontSize: '1rem',
                      fontWeight: '500',
                      color: '#0b3b4b',
                      outline: 'none',
                      boxShadow: 'inset 0 0 6px #60e1d6cc',
                      transition: 'border-color 0.3s ease',
                    }}
                    onFocus={e => (e.target.style.borderColor = '#8ae6ea')}
                    onBlur={e => (e.target.style.borderColor = '#22c6dd')}
                  />
                  {formErrors[field] && (
                    <div style={{ color: '#a12b2b', fontSize: '0.9rem', marginTop: '0.3rem' }}>
                      {formErrors[field]}
                    </div>
                  )}
                </div>
              ))}
              <div style={{ marginBottom: '1.8rem' }}>
                <label style={{
                  display: 'block',
                  fontWeight: '600',
                  marginBottom: '0.5rem',
                  color: '#104a5a',
                  fontSize: '1.05rem',
                }}>Rank</label>
                <select
                  name="rank"
                  value={formData.rank}
                  onChange={handleInputChange}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1.8px solid #22c6dd',
                    fontSize: '1rem',
                    fontWeight: '500',
                    color: '#0b3b4b',
                    outline: 'none',
                    boxShadow: 'inset 0 0 6px #60e1d6cc',
                    transition: 'border-color 0.3s',
                  }}
                  onFocus={e => (e.target.style.borderColor = '#8ae6ea')}
                  onBlur={e => (e.target.style.borderColor = '#22c6dd')}
                >
                  <option value="">Select Rank</option>
                  {ranks.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                {formErrors.rank && (
                  <div style={{ color: '#a12b2b', fontSize: '0.9rem', marginTop: '0.3rem' }}>
                    {formErrors.rank}
                  </div>
                )}
              </div>
              <button
                type="submit"
                style={{
                  backgroundColor: '#22c6dd',
                  color: '#fff',
                  padding: '14px 36px',
                  border: 'none',
                  borderRadius: '50px',
                  fontSize: '1.2rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 5px 15px #1aa0bbcc',
                  transition: 'background-color 0.3s ease',
                  userSelect: 'none',
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#2189a4'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#22c6dd'}
              >
                Add Personnel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Duty Assignment Modal */}
      {showDutyModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0,
          width: '100vw', height: '100vh',
          background: 'rgba(13, 71, 95, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1100,
        }}>
          <div style={{
            background: 'linear-gradient(180deg, #60e1d6, #2acacc)',
            padding: '2.5rem 3rem',
            borderRadius: '16px',
            width: '90%',
            maxWidth: '640px',
            boxShadow: '0 10px 30px 5px #1aa0bbcc',
            color: '#0b3d49',
            position: 'relative',
          }}>
            <button
              onClick={() => {
                setShowDutyModal(false);
                setSelectedPersonnel([]);
              }}
              style={{
                position: 'absolute',
                top: 15,
                right: 20,
                fontSize: '2rem',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: '#0f4868',
                padding: 0,
                lineHeight: 1,
                userSelect: 'none',
              }}
              aria-label="Close Duty Assignment Modal"
            >
              ×
            </button>
            <h2 style={{ fontSize: '1.9rem', fontWeight: '700', marginBottom: '1.8rem' }}>
              Assign Duty for {formatDate(selectedDate)}
            </h2>
            <form onSubmit={handleAssignDuty}>
              {['Sgt', 'Cpl', 'Spte'].map(rank => (
                <div key={rank} style={{ marginBottom: '1.6rem' }}>
                  <label style={{
                    display: 'block',
                    fontWeight: '600',
                    marginBottom: '0.5rem',
                    color: '#0b3d49',
                    fontSize: '1.05rem',
                  }}>
                    Select {rank}
                  </label>
                  <select
                    value={selectedPersonnel.find(p => p.rank === rank)?.serviceNumber || ''}
                    onChange={(e) => {
                      const selected = availablePersonnel.find(p => p.serviceNumber === e.target.value);
                      setSelectedPersonnel(prev => [
                        ...prev.filter(p => p.rank !== rank),
                        selected ? {
                          serviceNumber: selected.serviceNumber,
                          rank: selected.rank,
                          name: selected.name,
                          mobileNumber: selected.mobileNumber || '',
                          email: selected.email || '',
                        } : {}
                      ]);
                    }}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderRadius: '8px',
                      border: '1.8px solid #22c6dd',
                      fontSize: '1rem',
                      fontWeight: '500',
                      color: '#0b3b4b',
                      outline: 'none',
                      boxShadow: 'inset 0 0 6px #60e1d6cc',
                      transition: 'border-color 0.3s',
                    }}
                    onFocus={e => (e.target.style.borderColor = '#8ae6ea')}
                    onBlur={e => (e.target.style.borderColor = '#22c6dd')}
                  >
                    <option value="">Select {rank}</option>
                    {availablePersonnel.filter(p => p.rank === rank).map(p => (
                      <option key={p.serviceNumber} value={p.serviceNumber}>
                        {p.name} ({p.serviceNumber})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <button
                type="submit"
                style={{
                  backgroundColor: '#119fa4',
                  color: '#fff',
                  padding: '14px 36px',
                  border: 'none',
                  borderRadius: '50px',
                  fontSize: '1.2rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 5px 15px #0d6771cc',
                  transition: 'background-color 0.3s ease',
                  userSelect: 'none',
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#0d6771'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#119fa4'}
              >
                Assign Duty
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Personnel;
