import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './images/logo.png';
import axios from 'axios';
import './InvestigatorAuth.css';

const InvestigatorLogin = () => {
  const [serviceNo, setServiceNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('/api/investigators/login', { serviceNo, password });
      if (response.data.success) {
        navigate('/investigator-dashboard', { state: { serviceNo } });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="investigator-auth">
      <img src={logo} alt="Logo" className="auth-logo" />
      <h2>Investigator Login</h2>
      <form onSubmit={handleLogin}>
        <input
          type="text"
          placeholder="Service Number"
          value={serviceNo}
          onChange={(e) => setServiceNo(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">Log In</button>
      </form>
    </div>
  );
};

export default InvestigatorLogin;
