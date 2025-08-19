// InvestigatorsPage.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import '../App.css';

const InvestigatorsPage = () => {
    const navigate = useNavigate();
    const [investigators, setInvestigators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchInvestigators = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/investigators', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });
            if (!response.ok) {
                if (response.status === 401) {
                    localStorage.removeItem('token');
                    navigate('/', { state: { openLoginModal: true } });
                    return;
                }
                throw new Error('Failed to fetch investigators');
            }
            const data = await response.json();
            setInvestigators(data);
            setError(null);
            setLoading(false);
        } catch (err) {
            setError(err.message);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInvestigators();
    }, []);

    const handleBack = () => {
        navigate('/dashboard');
    };

    if (loading) return <div className="loading">Loading...</div>;
    if (error) return <div className="error">Error: {error}</div>;

    return (
        <div className="investigators-page">
            <div className="header">
                <h1>Investigators List</h1>
                <button className="back-button" onClick={handleBack}>
                    Back to Dashboard
                </button>
            </div>
            {investigators.length === 0 ? (
                <p>No investigators found.</p>
            ) : (
                <table className="investigator-table">
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>Service Number</th>
                            <th>Rank</th>
                            <th>Name</th>
                            <th>Trade</th>
                        </tr>
                    </thead>
                    <tbody>
                        {investigators.map((investigator, index) => (
                            <tr key={index}>
                                <td>{investigator.email}</td>
                                <td>{investigator.serviceNumber}</td>
                                <td>{investigator.rank}</td>
                                <td>{investigator.name}</td>
                                <td>{investigator.trade}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default InvestigatorsPage;