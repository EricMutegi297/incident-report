import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import './InvestigatorAuth.css'
import logo from './images/logo.png';

const InvestigatorAuth = () => {
  const [serviceNumber, setServiceNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ serviceNumber: '', otp: '', general: '' });

  const navigate = useNavigate();

  const validateServiceNumber = (value) => {
    if (!/^\d{5,6}$/.test(value)) {
      setErrors((prev) => ({ ...prev, serviceNumber: 'Service Number must be 5–6 digits' }));
      return false;
    }
    setErrors((prev) => ({ ...prev, serviceNumber: '' }));
    return true;
  };

  const handleSendOTP = async (e) => {
    e.preventDefault();
    if (!validateServiceNumber(serviceNumber)) return;

    setLoading(true);
    try {
      console.log(`🚀 Sending OTP to Service Number: ${serviceNumber}`);
      const response = await axios.post('/api/investigators/send-otp', { serviceNumber });
      console.log('✅ OTP sent successfully:', response.data);
      setOtpSent(true);
      setErrors({ serviceNumber: '', otp: '', general: '' });
    } catch (err) {
      console.error('❌ Error sending OTP:', err.response?.data || err.message);
      setErrors((prev) => ({
        ...prev,
        general: err.response?.data?.message || 'Failed to send OTP. Please try again.',
      }));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();

    if (!otp) {
      setErrors((prev) => ({ ...prev, otp: 'OTP is required' }));
      return;
    }

    setLoading(true);
    try {
      console.log(`🔐 Verifying OTP: ${otp} for Service Number: ${serviceNumber}`);
      const response = await axios.post('/api/investigators/verify-otp', { serviceNumber, otp });
      console.log('✅ OTP Verified:', response.data);
      navigate('/investigator-dashboard', { state: { serviceNumber } });
    } catch (err) {
      console.error('❌ OTP Verification Failed:', err.response?.data || err.message);
      setErrors((prev) => ({
        ...prev,
        otp: err.response?.data?.message || 'Invalid or expired OTP',
      }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="investigator-auth">
      <h2>Investigator Access</h2>
      <form onSubmit={otpSent ? handleVerifyOTP : handleSendOTP}>
        <label htmlFor="serviceNumber">Service Number*</label>
        <input
          type="text"
          id="serviceNumber"
          value={serviceNumber}
          onChange={(e) => setServiceNumber(e.target.value)}
          placeholder="Enter 5–6 digit Service Number"
          required
          disabled={otpSent}
        />
        {errors.serviceNumber && <p className="error">{errors.serviceNumber}</p>}

        {otpSent && (
          <>
            <label htmlFor="otp">Enter OTP*</label>
            <input
              type="text"
              id="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit OTP"
              required
            />
            {errors.otp && <p className="error">{errors.otp}</p>}
          </>
        )}

        {errors.general && <p className="error">{errors.general}</p>}

        <button type="submit" disabled={loading}>
          {loading ? 'Processing...' : otpSent ? 'Verify OTP' : 'Send OTP'}
        </button>
      </form>
    </div>
  );
};

export default InvestigatorAuth;
