// src/pages/InvestigatorOtp.js
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

const InvestigatorOtp = () => {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const serviceNo = location.state?.serviceNo;

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('/api/investigators/verify-otp', { serviceNo, otp });
      if (res.data.success) {
        navigate('/investigator-dashboard');
      } else {
        setError('Invalid OTP. Try again.');
      }
    } catch (err) {
      setError('Verification failed. Please retry.');
    }
  };

  return (
    <div className="investigator-auth">
      <h2>Enter OTP</h2>
      <form onSubmit={handleOtpSubmit}>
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

export default InvestigatorOtp;
