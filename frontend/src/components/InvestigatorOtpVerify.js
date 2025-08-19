// src/pages/InvestigatorOtpVerify.js
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

const InvestigatorOtpVerify = () => {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const serviceNo = location.state?.serviceNo;

  const handleOtpVerify = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('/api/investigators/verify-otp', {
        serviceNo,
        otp,
      });

      if (res.data.success) {
        // ✅ Save token in localStorage
        localStorage.setItem('token', res.data.token);
        navigate('/investigator-dashboard');
      } else {
        setError('Invalid OTP.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to verify OTP');
    }
  };

  return (
    <div className="investigator-auth">
      <h2>Verify Your OTP</h2>
      <form onSubmit={handleOtpVerify}>
        <input
          type="text"
          placeholder="OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">Verify</button>
      </form>
    </div>
  );
};

export default InvestigatorOtpVerify;
