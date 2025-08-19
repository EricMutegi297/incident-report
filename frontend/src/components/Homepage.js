// src/Homepage.js
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import '../App.css';
import logo from './images/logo.png';

// Homepage component for the Military Police Incident Reporting System
const Homepage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // --- State variables ---
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isSignup, setIsSignup] = useState(true);
  const [userRole, setUserRole] = useState('');
  const [signupData, setSignupData] = useState({
    serviceNo: '',
    rank: '',
    name: '',
    email: '',
    mobile: '',
    password: '',
  });
  const [loginData, setLoginData] = useState({
    serviceNo: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [serviceNo, setServiceNo] = useState('');
  const [password, setPassword] = useState('');
  const [serviceNoError, setServiceNoError] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [validated, setValidated] = useState(false);
  const [searchField, setSearchField] = useState('offence');
  const [searchValue, setSearchValue] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showServiceNoModal, setShowServiceNoModal] = useState(false);
  const [serviceNoInput, setServiceNoInput] = useState('');

  // --- Validation Functions ---
  const validateServiceNo = (value) => {
    if (!/^\d{5,6}$/.test(value)) {
      setServiceNoError('Service No. must be 5–6 digits and numeric only.');
      return false;
    }
    setServiceNoError('');
    return true;
  };

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validateMobile = (mobile) => /^\+?\d{7,15}$/.test(mobile);

  // --- Form Handlers ---
  const resetForms = () => {
    setSignupData({
      serviceNo: '',
      rank: '',
      name: '',
      email: '',
      mobile: '',
      password: '',
    });
    setLoginData({
      serviceNo: '',
      password: '',
    });
    setError('');
    setSuccessMsg('');
    setLoading(false);
    setShowPassword(false);
  };

  const openAuthModal = (role) => {
    resetForms();
    setUserRole(role);
    setIsSignup(true);
    setShowAuthModal(true);
  };

  const handleSignupChange = (e) => {
    setSignupData({ ...signupData, [e.target.name]: e.target.value });
  };

  const handleLoginChange = (e) => {
    setLoginData({ ...loginData, [e.target.name]: e.target.value });
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!userRole) {
      setError('Role not selected.');
      return;
    }
    if (!validateServiceNo(signupData.serviceNo)) {
      setError('Service Number must be 5–6 digits.');
      return;
    }
    if (!signupData.rank.trim()) {
      setError('Rank is required.');
      return;
    }
    if (!signupData.name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!validateEmail(signupData.email)) {
      setError('Valid Email is required.');
      return;
    }
    if (!validateMobile(signupData.mobile)) {
      setError('Valid Mobile Number is required.');
      return;
    }
    if (signupData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = userRole === 'co' ? 'co' : 'legalAuth';
      let payload = { ...signupData, role: userRole };
      if (userRole === 'co') {
        payload = { ...payload, serviceNumber: signupData.serviceNo };
        delete payload.serviceNo;
      }

      console.log('Sending signup request:', payload);
      const response = await fetch(`http://localhost:5000/api/${endpoint}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      console.log('Signup response:', result);

      if (response.ok) {
        setSuccessMsg('Signup successful! Please login.');
        setIsSignup(false);
        resetForms();
      } else {
        setError(result.message || 'Signup failed.');
        if (result.message.includes('role')) {
          setError('Invalid role selected. Please try again.');
        }
      }
    } catch (err) {
      setError('Network error: ' + err.message);
      console.error('Signup error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!userRole) {
      setError('Role not selected.');
      return;
    }
    if (!validateServiceNo(loginData.serviceNo)) {
      setError('Service Number must be 5–6 digits.');
      return;
    }
    if (!loginData.password) {
      setError('Password is required.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = userRole === 'co' ? 'co' : 'legalAuth';
      let payload = { ...loginData, role: userRole };
      if (userRole === 'co') {
        payload = { ...payload, serviceNumber: loginData.serviceNo };
        delete payload.serviceNo;
      }

      console.log('Sending login request:', payload);
      const response = await fetch(`http://localhost:5000/api/${endpoint}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      console.log('Login response:', result);

      if (response.ok) {
        localStorage.setItem(`${userRole}Token`, result.token);
        setSuccessMsg(`Welcome, ${result.name}! Redirecting...`);
        setTimeout(() => {
          setShowAuthModal(false);
          if (userRole === 'co') navigate('/co-dashboard');
          else if (userRole === 'legal') navigate('/legal-dashboard');
        }, 1500);
      } else {
        setError(result.message || 'Login failed.');
      }
    } catch (err) {
      setError('Network error: ' + err.message);
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => setShowPassword((prev) => !prev);

  const closeAuthModal = () => {
    setShowAuthModal(false);
    resetForms();
    setUserRole('');
  };

  useEffect(() => {
    if (location.state?.openLoginModal) {
      setShowModal(true);
      navigate('/', { replace: true, state: {} });
    }
  }, [location.state, navigate]);

  const handleServiceNoChange = (e) => {
    setServiceNo(e.target.value);
    validateServiceNo(e.target.value);
  };

  const toggleAdminPasswordVisibility = () => setShowPassword(!showPassword);

  const handleCloseModal = () => {
    setShowModal(false);
    setServiceNo('');
    setPassword('');
    setError('');
    setServiceNoError('');
    setShowPassword(false);
    setWelcomeMessage('');
  };

  const handleRegisterClick = () => {
    handleCloseModal();
    navigate('/register');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setWelcomeMessage('');

    if (!validateServiceNo(serviceNo)) return;

    try {
      console.log('Sending admin login request:', { serviceNo, password });
      const response = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ serviceNo, password }),
      });
      const result = await response.json();
      console.log('Admin login response:', result);

      if (response.ok) {
        localStorage.setItem('token', result.token);
        setWelcomeMessage(`Welcome, ${result.rank} ${result.name}! Redirecting...`);
        setTimeout(() => {
          setShowModal(false);
          navigate('/admin-dashboard');
        }, 2000);
      } else {
        setError(result.message || 'Login failed');
      }
    } catch (err) {
      setError('Error logging in: ' + err.message);
      console.error('Admin login error:', err);
    }
  };

  const openServiceNoModal = () => {
    setShowServiceNoModal(true);
    setServiceNoInput('');
    setError('');
  };

  const closeServiceNoModal = () => {
    setShowServiceNoModal(false);
    setServiceNoInput('');
    setError('');
  };

  const handleAddCase = async (input) => {
    setError('');
    setSuccessMsg('');
    if (!input) {
      setError('Service Number is required.');
      return;
    }

    const trimmed = input.trim();
    if (!/^\d{5,6}$/.test(trimmed)) {
      setError('Invalid Service Number. It must be 5–6 digits.');
      return;
    }

    try {
      setLoading(true);
      console.log('Validating service number:', trimmed);

      // Step 1: Validate service number existence
      const validateResponse = await fetch('http://localhost:5000/api/public/validate-personnel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ serviceNumber: trimmed }),
      });

      const validateResult = await validateResponse.json();
      console.log('Service number validation response:', validateResult);

      if (!validateResponse.ok) {
        setError(validateResult.message || 'Personnel not found.');
        return;
      }

      // Step 2: Check duty record for shiftStart, shift, and shiftTime
      console.log('Checking duty record for serviceNumber:', trimmed);
      const dutyResponse = await fetch('http://localhost:5000/api/personnel/current', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      const contentType = dutyResponse.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Duty response is not JSON');
      }

      const dutyData = await dutyResponse.json();
      console.log('Duty response:', JSON.stringify(dutyData, null, 2));

      if (!dutyResponse.ok) {
        throw new Error(dutyData.error || 'Failed to fetch duty records');
      }

      if (!dutyData.personnel || dutyData.personnel.length === 0) {
        throw new Error('No duty records found for the current shift.');
      }

      // Verify shiftStart dynamically
      const now = new Date();
      const eatOffsetMs = 3 * 60 * 60 * 1000; // 3 hours for EAT
      const nairobiNow = new Date(now.getTime() + eatOffsetMs);
      const y = nairobiNow.getUTCFullYear();
      const m = nairobiNow.getUTCMonth();
      const d = nairobiNow.getUTCDate();
      let expectedStart = new Date(Date.UTC(y, m, d, 5, 0, 0)); // 08:00 EAT = 05:00 UTC
      if (nairobiNow.getUTCHours() < 8) {
        expectedStart = new Date(expectedStart.getTime() - 24 * 60 * 60 * 1000); // Previous day
      }
      const expectedEnd = new Date(expectedStart.getTime() + 24 * 60 * 60 * 1000); // Next day 05:00 UTC

      if (!dutyData.date) {
        throw new Error('Duty date is missing in response');
      }
      const dutyDate = new Date(dutyData.date);
      console.log('Parsed dutyDate:', dutyDate.toISOString());
      console.log('Expected Start:', expectedStart.toISOString());
      console.log('Expected End:', expectedEnd.toISOString());
      console.log('Comparison:', {
        dutyDate: dutyDate.getTime(),
        expectedStart: expectedStart.getTime(),
        expectedEnd: expectedEnd.getTime(),
      });

      if (isNaN(dutyDate.getTime())) {
        throw new Error('Invalid duty date format: ' + dutyData.date);
      }

      if (dutyDate.getTime() < expectedStart.getTime() || dutyDate.getTime() > expectedEnd.getTime()) {
        console.warn('Duty date is outside expected window:', dutyData.date);
        throw new Error('Duty date is outside the current shift window.');
      }

      // Check if personnel is in the duty record with shift: "DutyRoom" and shiftTime: "08:00 - 08:00"
      console.log('Duty personnel:', JSON.stringify(dutyData.personnel, null, 2));
      const isAssigned = dutyData.personnel.some(
        (p) =>
          p.serviceNumber === trimmed &&
          p.shift === 'DutyRoom' &&
          p.shiftTime === '08:00 - 08:00'
      );
      console.log('Is assigned:', isAssigned, 'Service Number:', trimmed);

      if (isAssigned) {
        setSuccessMsg('Personnel verified for current shift. Redirecting to report...');
        setTimeout(() => {
          // Pass serviceNumber to /report route
          navigate('/report', { state: { serviceNumber: trimmed } });
        }, 1000);
      } else {
        setError(
          'Access Denied: You are not assigned to the DutyRoom shift with shift time 08:00 - 08:00 for the current shift.'
        );
      }
    } catch (err) {
      setError(`Failed to verify personnel or duty: ${err.message}`);
      console.error('Error in handleAddCase:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleValidateserviceNumber = async () => {
    const input = prompt('Enter your 5–6 digit Service Number:');
    
    if (!input || !/^\d{5,6}$/.test(input.trim())) {
      setError('Invalid Service Number. It must be 5–6 digits and numeric only.');
      return;
    }

    const trimmedInput = input.trim();
    const payload = { serviceNumber: trimmedInput };

    try {
      console.log('Sending validation request with payload:', payload);
      const res = await fetch('http://localhost:5000/api/public/validate-personnel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      console.log('Validation response:', { status: res.status, body: result });

      if (res.ok) {
        setValidated(true);
        setShowSearchModal(true);
        setSuccessMsg('Service number validated successfully.');
      } else {
        setError(result.message || 'Validation failed. Please check your service number.');
      }
    } catch (err) {
      setError(`Network error during validation: ${err.message}`);
      console.error('Validation error:', err);
    }
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    
    if (!validated) {
      setError('Please validate your Service Number first.');
      return;
    }
    
    if (!searchValue.trim()) {
      setError('Please enter a search value.');
      return;
    }

    try {
      console.log('Sending search request:', { type: searchField, value: searchValue });
      const res = await fetch(
        `http://localhost:5000/api/public/search?type=${searchField}&value=${encodeURIComponent(searchValue)}`
      );
      const data = await res.json();
      console.log('Search response:', data);

      if (res.ok) {
        setSearchResults(data);
      } else {
        setSearchResults([]);
        setError(data.message || 'No results found');
      }
    } catch (err) {
      console.error('Search failed:', err);
      setError('Failed to fetch case data');
      setSearchResults([]);
    }
  };

  // --- Render ---
  return (
    <div className="homepage">
      <header className="header">
        <img src={logo} alt="Logo" className="logo" />
        <h1>Military Police Incident Reporting System</h1>
        <nav className="home-nav">
          <button className="nav-button" onClick={handleValidateserviceNumber}>📂 Case Status</button>
          <button className="nav-button" onClick={openServiceNoModal} disabled={loading}>
            {loading ? 'Checking...' : '➕ Add Case'}
          </button>
          <button className="nav-button" onClick={() => setShowModal(true)}>👮 Admin</button>
          <button className="nav-button" onClick={() => navigate('/investigator-signup')}>🕵️ Investigator</button>
          <button className="nav-button" onClick={() => openAuthModal('co')}>🏢 Co</button>
          <button className="nav-button" onClick={() => openAuthModal('legal')}>⚖️ Legal</button>
        </nav>
      </header>

      <main className="main-content">
        {error && (
          <p role="alert" style={{ color: 'red', marginBottom: '10px', textAlign: 'center', fontWeight: '600' }}>
            {error}
          </p>
        )}
        {successMsg && (
          <p role="status" style={{ color: 'green', marginBottom: '10px', textAlign: 'center', fontWeight: '600' }}>
            {successMsg}
          </p>
        )}
        <div className="content">
          <img src={logo} alt="Military Police Corps Logo" className="main-logo" />
          <div className="text-section">
            <h2>REPORTING OF INCIDENTS</h2>
            <p>
              Together, we empower first responders with data and insights that improve quality and
              performance across health and public safety.
            </p>
            <button
              className="report-button"
              onClick={openServiceNoModal}
              disabled={loading}
              style={{
                opacity: loading ? 0.6 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Checking...' : 'ADD CASE'}
            </button>
          </div>
        </div>
      </main>

      {/* Service Number Modal for Add Case */}
      {showServiceNoModal && (
        <div className="modal-overlay" onClick={closeServiceNoModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px', padding: '20px' }}>
            <button className="close-button" onClick={closeServiceNoModal} style={{ position: 'absolute', top: '10px', right: '10px' }} aria-label="Close modal">×</button>
            <img src={logo} alt="Logo" style={{ maxWidth: '100px', marginBottom: '10px' }} />
            <h2>Enter Service Number</h2>
            <div className="form-group">
              <label htmlFor="serviceNoInput">Service Number*</label>
              <input
                type="text"
                id="serviceNoInput"
                value={serviceNoInput}
                onChange={(e) => setServiceNoInput(e.target.value)}
                placeholder="5–6 digit Service Number"
                required
              />
            </div>
            {error && <p style={{ color: 'red', marginBottom: '10px' }}>{error}</p>}
            <button
              onClick={() => {
                handleAddCase(serviceNoInput);
                closeServiceNoModal();
              }}
              disabled={loading || !/^\d{5,6}$/.test(serviceNoInput.trim())}
              style={{ marginTop: '10px' }}
            >
              {loading ? 'Verifying...' : 'Submit'}
            </button>
            <button onClick={closeServiceNoModal} style={{ marginTop: '10px', marginLeft: '10px' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Co/Legal Signup/Login Modal */}
      {showAuthModal && (
        <div className="modal-overlay" onClick={closeAuthModal} style={{ cursor: 'pointer' }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px', padding: '20px', position: 'relative' }} role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
            <button className="close-button" onClick={closeAuthModal} style={{ position: 'absolute', top: '10px', right: '10px' }} aria-label="Close modal">×</button>
            <img src={logo} alt="Logo" style={{ maxWidth: '100px', marginBottom: '10px' }} />
            <h2 id="auth-modal-title" style={{ marginBottom: '15px' }}>
              {isSignup ? (userRole === 'co' ? 'Co User Signup' : 'Legal User Signup') : (userRole === 'co' ? 'Co User Login' : 'Legal User Login')}
            </h2>
            {error && <p role="alert" style={{ color: 'red', marginBottom: '10px' }}>{error}</p>}
            {successMsg && <p role="status" style={{ color: 'green', marginBottom: '10px' }}>{successMsg}</p>}

            {isSignup ? (
              <form onSubmit={handleSignupSubmit} noValidate>
                <div className="form-group">
                  <label htmlFor="serviceNo">Service Number*</label>
                  <input
                    type="text"
                    id="serviceNo"
                    name="serviceNo"
                    value={signupData.serviceNo}
                    onChange={handleSignupChange}
                    placeholder="5–6 digit number"
                    required
                    autoComplete="username"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="rank">Rank*</label>
                  <input
                    type="text"
                    id="rank"
                    name="rank"
                    value={signupData.rank}
                    onChange={handleSignupChange}
                    placeholder="Rank"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="name">Name*</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={signupData.name}
                    onChange={handleSignupChange}
                    placeholder="Full Name"
                    required
                    autoComplete="name"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Email*</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={signupData.email}
                    onChange={handleSignupChange}
                    placeholder="Email"
                    required
                    autoComplete="email"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="mobile">Mobile Number*</label>
                  <input
                    type="tel"
                    id="mobile"
                    name="mobile"
                    value={signupData.mobile}
                    onChange={handleSignupChange}
                    placeholder="Mobile Number"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="password">Password*</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    name="password"
                    value={signupData.password}
                    onChange={handleSignupChange}
                    placeholder="At least 6 characters"
                    required
                    autoComplete="new-password"
                  />
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <label>
                    <input type="checkbox" checked={showPassword} onChange={togglePasswordVisibility} /> Show Password
                  </label>
                </div>
                <button type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                  {loading ? 'Signing up...' : 'Sign Up'}
                </button>
                <p
                  style={{ marginTop: '15px', cursor: 'pointer', color: '#007bff' }}
                  onClick={() => {
                    setIsSignup(false);
                    setError('');
                    setSuccessMsg('');
                  }}
                  tabIndex={0}
                  role="button"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setIsSignup(false);
                      setError('');
                      setSuccessMsg('');
                    }
                  }}
                >
                  Already have an account? Login here.
                </p>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} noValidate>
                <div className="form-group">
                  <label htmlFor="loginServiceNo">Service Number*</label>
                  <input
                    type="text"
                    id="loginServiceNo"
                    name="serviceNo"
                    value={loginData.serviceNo}
                    onChange={handleLoginChange}
                    placeholder="5–6 digit number"
                    required
                    autoComplete="username"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="loginPassword">Password*</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="loginPassword"
                    name="password"
                    value={loginData.password}
                    onChange={handleLoginChange}
                    placeholder="Password"
                    required
                    autoComplete="current-password"
                  />
                  <a href="#" className="forget-password" onClick={(e) => e.preventDefault()}>
                    Forget Password?
                  </a>
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <label>
                    <input type="checkbox" checked={showPassword} onChange={togglePasswordVisibility} /> Show Password
                  </label>
                </div>
                <button type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                  {loading ? 'Logging in...' : 'Login'}
                </button>
                <p
                  style={{ marginTop: '15px', cursor: 'pointer', color: '#007bff' }}
                  onClick={() => {
                    setIsSignup(true);
                    setError('');
                    setSuccessMsg('');
                  }}
                  tabIndex={0}
                  role="button"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setIsSignup(true);
                      setError('');
                      setSuccessMsg('');
                    }
                  }}
                >
                  Don't have an account? Sign up here.
                </p>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Admin Login Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <img src={logo} alt="Logo" className="modal-logo" />
              <h2>Incident Reporting System</h2>
            </div>
            <h3>Admin Login</h3>
            <p className="register-link">
              No account yet? <Link to="/register" onClick={handleRegisterClick}>Register here.</Link>
            </p>
            {welcomeMessage ? (
              <div className="welcome-message"><p>{welcomeMessage}</p></div>
            ) : (
              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label htmlFor="serviceNo">Service No.*</label>
                  <input
                    type="text"
                    id="serviceNo"
                    value={serviceNo}
                    onChange={handleServiceNoChange}
                    placeholder="Enter 5–6 digit Service No."
                    required
                  />
                  {serviceNoError && <p className="error-message">{serviceNoError}</p>}
                </div>
                <div className="form-group">
                  <label htmlFor="password">Password*</label>
                  <div className="password-container">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <span className="password-toggle" onClick={toggleAdminPasswordVisibility}>
                      {showPassword ? '🙈' : '👁️'}
                    </span>
                  </div>
                  <a href="#" className="forget-password" onClick={(e) => e.preventDefault()}>
                    Forget Password?
                  </a>
                </div>
                {error && <p className="error-message">{error}</p>}
                <button type="submit" className="sign-in-button" disabled={!serviceNo || serviceNoError}>
                  Sign In
                </button>
              </form>
            )}
            <p className="powered-by">Powered by SIU.</p>
            <button className="close-button" onClick={handleCloseModal}>×</button>
          </div>
        </div>
      )}

      {/* Case Status Search Modal */}
      {showSearchModal && (
        <div className="modal-overlay">
          <div className="modal-content wide">
            <div className="modal-header">
              <h2>Search Case Status</h2>
              <button className="close-button" onClick={() => setShowSearchModal(false)}>×</button>
            </div>
            <form onSubmit={handleSearchSubmit} className="search-form">
              <select value={searchField} onChange={(e) => setSearchField(e.target.value)}>
                <option value="offence">Offence</option>
                <option value="caseId">Case ID</option>
                <option value="unit">Unit</option>
                <option value="name">Name</option>
              </select>
              {searchField === 'unit' ? (
                <select
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  required
                >
                  <option value="">Select Unit</option>
                  <option value="Co">Co</option>
                  <option value="Legal Dpt">Legal Dpt</option>
                </select>
              ) : (
                <input
                  type="text"
                  placeholder={`Search by ${searchField}`}
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  required
                />
              )}
              <button type="submit">🔍 Search</button>
            </form>
            <div className="search-results">
              {searchResults.length > 0 ? (
                <ul>
                  {searchResults.map((result, i) => (
                    <li
                      key={i}
                      style={{
                        marginBottom: '1rem',
                        padding: '1rem',
                        border: '1px solid #ccc',
                        borderRadius: '6px',
                        background: '#f9f9f9',
                      }}
                    >
                      <p><strong>Case ID:</strong> {result.caseId}</p>
                      <p><strong>Offence:</strong> {result.offence}</p>
                      <p><strong>Unit:</strong> {result.unit}</p>
                      <p><strong>Name:</strong> {result.name}</p>
                      <p><strong>Description:</strong> {result.description || 'N/A'}</p>
                      <p><strong>Status:</strong> {result.status || 'Pending'}</p>
                      {Array.isArray(result.comments) && result.comments.length > 0 && (
                        <div style={{ marginTop: '10px' }}>
                          <strong>Comments:</strong>
                          <ul>
                            {result.comments.map((comment, idx) => (
                              <li key={idx}>
                                <div style={{ fontStyle: 'italic' }}>{comment.remark}</div>
                                <div style={{ fontSize: '12px', color: '#555' }}>
                                  🕒 {new Date(comment.createdAt).toLocaleString()}
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No results found or not searched yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Homepage;