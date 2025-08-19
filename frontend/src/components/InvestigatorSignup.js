import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './images/logo.png';
import './InvestigatorAuth.css';
import axios from 'axios';

const InvestigatorSignup = () => {
  const [serviceNumber, setServiceNumber] = useState('');
  const [password, setPassword] = useState('');
  const [accountExists, setAccountExists] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // 🔍 Check if investigator account already exists
  const checkAccount = async () => {
    const cleanNo = serviceNumber.trim();
    if (!/^\d{5,6}$/.test(cleanNo)) return;

    try {
      const res = await axios.post('/api/investigators/check-exists', { serviceNo: cleanNo });
      setAccountExists(res.data.exists);
    } catch (err) {
      console.error('Error checking account:', err);
      setAccountExists(false);
    }
  };

  // 📝 Handle Signup or OTP
  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanNo = serviceNumber.trim();

    if (!/^\d{5,6}$/.test(cleanNo)) {
      setError('Service Number must be 5–6 digits');
      setLoading(false);
      return;
    }

    if (!accountExists && (!password || password.length < 8)) {
      setError('Password must be at least 8 characters');
      setLoading(false);
      return;
    }

    try {
      if (!accountExists) {
        const signupRes = await axios.post('/api/investigators/signup', {
          serviceNo: cleanNo, // ✅ Fixed: use `serviceNo` to match backend
          password,
        });

        if (signupRes.status === 201) {
          console.log('New investigator created:', cleanNo);
        }
      }

      const otpRes = await axios.post('/api/investigators/send-otp', {
        serviceNo: cleanNo, // ✅ Fixed: use `serviceNo` to match backend
      });

      if (otpRes.data.success) {
        const route = accountExists ? '/investigator-otp-verify' : '/investigator-otp';
        console.log('Navigating to:', route, 'with serviceNumber:', cleanNo);
        navigate(route, { state: { serviceNo: cleanNo } });
      } else {
        setError('OTP sending failed. Try again later.');
      }
    } catch (err) {
      console.error('Signup error:', err);
      const msg = err.response?.data?.error || 'Signup or OTP verification failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="investigator-auth">
      <img src={logo} alt="Logo" className="auth-logo" />
      <h2>{accountExists ? 'Welcome Back' : 'Investigator Signup'}</h2>

      <form onSubmit={handleSignup}>
        <input
          type="text"
          placeholder="Service Number"
          value={serviceNumber}
          onChange={(e) => setServiceNumber(e.target.value)}
          onBlur={checkAccount}
          required
        />

        {!accountExists && (
          <input
            type="password"
            placeholder="Create Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading
            ? accountExists
              ? 'Sending OTP...'
              : 'Signing Up...'
            : accountExists
            ? 'Verify OTP to Login'
            : 'Sign Up'}
        </button>
      </form>
    </div>
  );
};

export default InvestigatorSignup;
