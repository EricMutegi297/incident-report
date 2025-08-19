import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import '../App.css';

const CaseStatus = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);

  const fetchCases = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/cases', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem('token');
          navigate('/', { state: { openLoginModal: true } });
          return;
        }
        const errorText = await response.text();
        throw new Error(`Failed to fetch cases: ${response.status} ${errorText}`);
      }

      const data = await response.json();

      const queryParams = new URLSearchParams(location.search);
      const filter = queryParams.get('filter');

      let filtered = data;
      if (filter === 'new') {
        filtered = data.filter((c) => c.status === 'New');
      } else if (filter === 'closed') {
        filtered = data.filter((c) => c.status === 'Case Closed');
      } else if (filter === 'assigned') {
        filtered = data.filter((c) => c.status === 'Under Investigation');
      }

      setCases(filtered);
      setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
  }, [location.search]);

  const handleRefresh = () => {
    fetchCases();
  };

  const handleTeamClick = (team) => {
    setSelectedTeam(team);
  };

  const closeModal = () => {
    setSelectedTeam(null);
  };

  const downloadFile = async (filePath, fileName) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000${filePath}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to download file');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <div className="case-status-page">
      <h1>Case Status</h1>
      <button className="refresh-button" onClick={handleRefresh}>Refresh</button>

      {cases.length === 0 ? (
        <p>No cases found.</p>
      ) : (
        <table className="case-table">
          <thead>
            <tr>
              <th>Case ID</th>
              <th>Tasking Date</th>
              <th>Service Number</th>
              <th>Rank</th>
              <th>Name</th>
              <th>Unit</th>
              <th>Offence</th>
              <th>Description</th>
              <th>Status</th>
              <th>Investigation Team</th>
              <th>Tasking Letter</th>
              <th>Chargesheet</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => {
              const team = c.investigationTeam;
              return (
                <tr key={c._id}>
                  <td>{c.caseId}</td>
                  <td>{new Date(c.taskingDate).toLocaleDateString()}</td>
                  <td>{c.serviceNumber}</td>
                  <td>{c.rank || '-'}</td>
                  <td>{c.name}</td>
                  <td>{c.unit}</td>
                  <td>{c.offence}</td>
                  <td>{c.description}</td>
                  <td>{c.status}</td>
                  <td>
                    {team ? (
                      <button onClick={() => handleTeamClick(team)} className="team-button">
                        {team.teamName}
                      </button>
                    ) : (
                      'Unassigned'
                    )}
                  </td>
                  <td>
                    {c.taskingLetter ? (
                      <button onClick={() => downloadFile(c.taskingLetter, `TaskingLetter_${c.caseId}.pdf`)}>
                        Download
                      </button>
                    ) : '-'}
                  </td>
                  <td>
                    {c.chargesheet ? (
                      <button onClick={() => downloadFile(c.chargesheet, `Chargesheet_${c.caseId}.pdf`)}>
                        Download
                      </button>
                    ) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {selectedTeam && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{selectedTeam.teamName} - Team Members</h2>
            {selectedTeam.members?.length > 0 ? (
              <ul>
                {selectedTeam.members.map((member, index) => (
                  <li key={index}>{member}</li>
                ))}
              </ul>
            ) : (
              <p>No members found.</p>
            )}
            <button onClick={closeModal}>Close</button>
          </div>
        </div>
      )}

      <style>
        {`
        .modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex; align-items: center; justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: white;
          padding: 20px;
          border-radius: 8px;
          width: 400px;
          max-height: 80vh;
          overflow-y: auto;
        }
        .team-button {
          background: none;
          border: none;
          color: blue;
          text-decoration: underline;
          cursor: pointer;
          font-size: 1em;
        }
        `}
      </style>
    </div>
  );
};

export default CaseStatus;
