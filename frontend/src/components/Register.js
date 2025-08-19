import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../App.css';
import logo from './images/logo.png';

const Register = () => {
  const navigate = useNavigate();
  const [serviceNo, setServiceNo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState(''); // New state for confirm password
  const [serviceNoError, setServiceNoError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState(''); // New error state
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const validateServiceNo = (value) => {
    if (!/^\d*$/.test(value)) {
      setServiceNoError('Service No. must contain numbers only');
      return false;
    }
    if (value.length < 5 || value.length > 6) {
      setServiceNoError('Service No. must be between 5 and 6 digits');
      return false;
    }
    setServiceNoError('');
    return true;
  };

  const validatePassword = (value) => {
    if (value.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return false;
    }
    setPasswordError('');
    return true;
  };

  const validateConfirmPassword = (password, confirmPassword) => {
    if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match');
      return false;
    }
    setConfirmPasswordError('');
    return true;
  };

  const handleServiceNoChange = (e) => {
    const value = e.target.value;
    setServiceNo(value);
    validateServiceNo(value);
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    validatePassword(value);
    // Validate confirm password whenever password changes
    if (confirmPassword) {
      validateConfirmPassword(value, confirmPassword);
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    validateConfirmPassword(password, value);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const isServiceNoValid = validateServiceNo(serviceNo);
    const isPasswordValid = validatePassword(password);
    const isConfirmPasswordValid = validateConfirmPassword(password, confirmPassword);

    if (!isServiceNoValid || !isPasswordValid || !isConfirmPasswordValid) {
      return;
    }

    try {
      const response = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ serviceNo, password }),
      });

      const result = await response.json();

      if (response.ok) {
        setSuccess('Registration successful! Redirecting to login...');
        setTimeout(() => {
          navigate('/', { state: { openLoginModal: true } }); // Redirect to homepage with state to open login modal
        }, 2000);
      } else {
        if (response.status === 403) {
          setError('This service number is not authorized to register. Please contact an administrator.');
        } else {
          setError(result.message || 'Registration failed');
        }
      }
    } catch (err) {
      setError('Error registering user: ' + err.message);
    }
  };

  return (
    <div className="register-page">
      <div className="modal-content">
        <div className="modal-header">
          <img src={logo} alt="Military Police Corps Logo" className="modal-logo" />
          <h2>Incident Reporting System</h2>
        </div>
        <h3>Admin Registration</h3>
        <p className="register-note">Note: Only authorized service numbers can register as admin.</p>
        <form onSubmit={handleRegister}>
          <div className="form-group">
            <label htmlFor="serviceNo">Service No.*</label>
            <input
              type="text"
              id="serviceNo"
              value={serviceNo}
              onChange={handleServiceNoChange}
              placeholder="Enter 5-6 digit Service No."
              required
            />
            {serviceNoError && <p className="error-message">{serviceNoError}</p>}
          </div>
          <div className="form-group">
            <label htmlFor="password">Password*</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={handlePasswordChange}
              placeholder="Enter at least 6 characters"
              required
            />
            {passwordError && <p className="error-message">{passwordError}</p>}
          </div>
          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm Password*</label>
            <input
              type="password"
              id="confirmPassword"
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              placeholder="Confirm your password"
              required
            />
            {confirmPasswordError && <p className="error-message">{confirmPasswordError}</p>}
          </div>
          {error && <p className="error-message">{error}</p>}
          {success && <p className="success-message">{success}</p>}
          <button type="submit" className="sign-in-button">Register</button>
        </form>
        <p className="powered-by">Powered by SIU.</p>
      </div>
    </div>
  );
};

export default Register;