import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './images/logo.png';

const Teams = () => {
  const navigate = useNavigate();

  const [investigators, setInvestigators] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [editTeam, setEditTeam] = useState(null);

  useEffect(() => {
    fetchInvestigators();
    fetchTeams();
  }, []);

  const fetchInvestigators = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/investigators', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setInvestigators(await res.json());
    } catch (err) {
      console.error('Failed to fetch investigators', err);
    }
  };

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/teams', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch teams');
      const data = await res.json();
      setTeams(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (team) => {
    setEditTeam({
      ...team,
      newIC: team.teamIC?._id || '',
      newMembers: team.members?.map(m => m._id) || [],
    });
  };

  const closeEdit = () => setEditTeam(null);

  const handleEditChange = (e) => {
    const { name, value, type, selectedOptions } = e.target;
    if (type === 'select-multiple') {
      setEditTeam(prev => ({
        ...prev,
        [name]: Array.from(selectedOptions, o => o.value)
      }));
    } else {
      setEditTeam(prev => ({ ...prev, [name]: value }));
    }
  };

  const saveEdit = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/teams/${editTeam._id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          teamName: editTeam.teamName,
          teamIC: editTeam.newIC,
          members: editTeam.newMembers
        }),
      });
      if (res.ok) {
        alert('Team updated!');
        closeEdit();
        fetchTeams();
      } else {
        alert('Update failed.');
      }
    } catch (err) {
      console.error(err);
      alert('Error occurred while updating.');
    }
  };

  const deleteTeam = async (id) => {
    if (!window.confirm('Confirm delete?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/teams/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        alert('Deleted!');
        fetchTeams();
      } else {
        alert('Delete failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div style={{ padding: 20 }}>Loading...</div>;
  if (error) return <div style={{ padding: 20, color: 'red' }}>{error}</div>;

  return (
    <div style={{ fontFamily: 'Arial' }}>
      <div style={{ textAlign: 'center', padding: 20 }}>
        <img src={logo} alt="Logo" style={{ height: 60 }} />
      </div>

      <table style={{ width: '90%', margin: 'auto', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={cellStyle}>Name</th>
            <th style={cellStyle}>Team ID</th>
            <th style={cellStyle}>IC</th>
            <th style={cellStyle}>Members</th>
            <th style={cellStyle}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {teams.map(team => (
            <tr key={team._id}>
              <td style={cellStyle}>{team.teamName}</td>
              <td style={cellStyle}>{team.teamId}</td>
              <td style={cellStyle}>{team.teamIC?.name || 'N/A'}</td>
              <td style={cellStyle}>{team.members?.length || 0}</td>
              <td style={cellStyle}>
                <button style={buttonStyle} onClick={() => setSelectedTeam(team)}>View</button>
                <button style={buttonStyle} onClick={() => openEdit(team)}>Edit</button>
                <button style={{ ...buttonStyle, backgroundColor: 'crimson' }} onClick={() => deleteTeam(team._id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* View Modal */}
      {selectedTeam && (
        <div style={modalOverlay}>
          <div style={modalBox}>
            <h3>{selectedTeam.teamName} Members</h3>
            {selectedTeam.members?.map(m => (
              <p key={m._id}>{m.name} ({m.serviceNumber})</p>
            ))}
            <button style={buttonStyle} onClick={() => setSelectedTeam(null)}>Close</button>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editTeam && (
        <div style={modalOverlay}>
          <div style={modalBox}>
            <h3>Edit Team</h3>
            <input
              name="teamName"
              value={editTeam.teamName || ''}
              onChange={handleEditChange}
              placeholder="Team Name"
              style={inputStyle}
            />
            <select
              name="newIC"
              value={editTeam.newIC}
              onChange={handleEditChange}
              style={inputStyle}
            >
              <option value="">Select IC</option>
              {investigators.map(inv => (
                <option key={inv._id} value={inv._id}>
                  {inv.name} ({inv.serviceNumber})
                </option>
              ))}
            </select>

            <select
              name="newMembers"
              multiple
              value={editTeam.newMembers}
              onChange={handleEditChange}
              style={inputStyle}
            >
              {investigators
                .filter(inv => inv._id !== editTeam.newIC)
                .map(inv => (
                  <option key={inv._id} value={inv._id}>
                    {inv.name} ({inv.serviceNumber})
                  </option>
                ))}
            </select>

            <div style={{ marginTop: 10 }}>
              <button style={buttonStyle} onClick={saveEdit}>Save</button>
              <button style={{ ...buttonStyle, backgroundColor: 'gray' }} onClick={closeEdit}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Styles
const cellStyle = { padding: 8, border: '1px solid #ccc' };
const buttonStyle = {
  padding: '4px 8px',
  margin: '0 4px',
  color: '#fff',
  background: '#2980b9',
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer'
};
const inputStyle = {
  width: '100%',
  padding: 6,
  marginTop: 8,
  border: '1px solid #ccc',
  borderRadius: 4
};
const modalOverlay = {
  position: 'fixed',
  top: 0, left: 0,
  background: 'rgba(0,0,0,0.5)',
  width: '100vw',
  height: '100vh',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 1000
};
const modalBox = {
  background: '#fff',
  padding: 20,
  borderRadius: 6,
  width: 400
};

export default Teams;
