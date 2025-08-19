import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import mongoose from 'mongoose';

const LegalDashboard = () => {
  const [activeCase, setActiveCase] = useState('Awaiting Approval');
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showDisapproveModal, setShowDisapproveModal] = useState(false);
  const [disapproveReason, setDisapproveReason] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const navigate = useNavigate();
  const token = localStorage.getItem('legalToken');

  const handleLogout = () => {
    localStorage.removeItem('legalToken');
    localStorage.removeItem('legalUserId');
    toast.info('Logged out successfully');
    navigate('/legal-login');
  };

  // Memoize fetchCases to prevent unnecessary re-renders and fix useEffect dependency warning
  const fetchCases = useCallback(async () => {
    if (!token) {
      navigate('/legal-login');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let statusParam = '';
      let statusFilter = '';

      if (activeCase === 'Active') {
        statusParam = 'under-investigation';
        statusFilter = 'Under Investigation';
      } else if (activeCase === 'Pending') {
        statusParam = 'pending';
        statusFilter = 'Pending';
      } else if (activeCase === 'Awaiting Approval') {
        statusParam = 'pending legal approval';
        statusFilter = 'Pending Legal Approval';
      } else if (activeCase === 'Closed') {
        statusParam = 'closed';
        statusFilter = 'Case Closed';
      } else if (activeCase === 'Approved') {
        statusParam = 'approved';
        statusFilter = 'Approved';
      }

      console.log('Fetching cases with params:', { statusParam, statusFilter });
      const response = await fetch(`/api/cases?status=${statusParam}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      console.log('Fetch cases response status:', response.status);
      if (response.status === 401) {
        localStorage.removeItem('legalToken');
        localStorage.removeItem('legalUserId');
        toast.error('Session expired. Please log in again.');
        navigate('/legal-login');
        return;
      }

      const responseText = await response.text();
      console.log('Fetch cases raw response:', responseText);
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (jsonErr) {
        console.error('Failed to parse fetch cases response:', jsonErr.message, responseText);
        throw new Error('Invalid JSON response from server');
      }

      if (!response.ok) {
        throw new Error(data.message || `Fetch error: ${response.statusText}`);
      }

      const filtered = data.filter(
        (c) => c.status === statusFilter && mongoose.Types.ObjectId.isValid(c._id)
      );
      console.log('Filtered cases:', filtered);
      setCases(filtered);
    } catch (err) {
      console.error('Fetch cases error:', err.message, err.stack);
      setError(err.message);
      toast.error(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [token, navigate, activeCase]); // Dependencies for fetchCases

  const handleApprove = async (caseId) => {
    if (!token) {
      toast.error('Session expired. Please log in again.');
      navigate('/legal-login');
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(caseId)) {
      toast.error('Invalid case ID');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        status: 'Approved',
        remark: 'Approved by legal team',
        investigatorId: localStorage.getItem('legalUserId'),
      };
      console.log('Sending approval request:', {
        caseId,
        payload,
        endpoint: `/api/cases/${caseId}/updateCaseStatus`,
      });
      const response = await fetch(`/api/cases/${caseId}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      console.log('Approval response status:', response.status);
      const responseText = await response.text();
      console.log('Approval raw response:', responseText);
      let responseData;
      try {
        responseData = JSON.parse(responseText);
      } catch (jsonErr) {
        console.error('Failed to parse approval response:', jsonErr.message, responseText);
        throw new Error('Invalid JSON response from server');
      }

      if (response.status === 401) {
        localStorage.removeItem('legalToken');
        localStorage.removeItem('legalUserId');
        toast.error('Session expired. Please log in again.');
        navigate('/legal-login');
        return;
      }

      if (!response.ok) {
        throw new Error(responseData.message || 'Failed to approve case');
      }

      toast.success('Case approved successfully');
      await fetchCases();
    } catch (err) {
      console.error('Approval error:', err.message, err.stack);
      toast.error(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDisapprove = async (caseId) => {
    if (!token) {
      toast.error('Session expired. Please log in again.');
      navigate('/legal-login');
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(caseId)) {
      toast.error('Invalid case ID');
      return;
    }

    if (!disapproveReason.trim()) {
      toast.error('Please enter a valid disapproval reason.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        status: 'Under Investigation',
        rejectionReason: disapproveReason.trim(),
        investigatorId: localStorage.getItem('legalUserId'),
      };
      console.log('Sending disapproval request:', {
        caseId,
        payload,
        endpoint: `/api/cases/${caseId}/updateCaseStatus`,
      });
      const response = await fetch(`/api/cases/${caseId}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      console.log('Disapproval response status:', response.status);
      const responseText = await response.text();
      console.log('Disapproval raw response:', responseText);
      let responseData;
      try {
        responseData = JSON.parse(responseText);
      } catch (jsonErr) {
        console.error('Failed to parse disapproval response:', jsonErr.message, responseText);
        throw new Error('Invalid JSON response from server');
      }

      if (response.status === 401) {
        localStorage.removeItem('legalToken');
        localStorage.removeItem('legalUserId');
        toast.error('Session expired. Please log in again.');
        navigate('/legal-login');
        return;
      }

      if (!response.ok) {
        throw new Error(responseData.message || 'Failed to disapprove case');
      }

      toast.success('Case disapproved and status reset to Under Investigation');
      setShowDisapproveModal(false);
      setDisapproveReason('');
      setSelectedCaseId(null);
      await fetchCases();
    } catch (err) {
      console.error('Disapproval error:', err.message, err.stack);
      toast.error(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // useEffect now depends on memoized fetchCases
  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const statusColors = {
    Active: '#3a7d44',
    Pending: '#d9822b',
    'Awaiting Approval': '#a67222',
    Closed: '#375a7d',
    Approved: '#2a9d8f',
  };

  const thStyle = {
    padding: '6px 8px',
    fontWeight: '700',
    backgroundColor: '#e6f0f3',
    color: '#333',
    textAlign: 'left',
    fontSize: '0.75rem',
    borderBottom: '2px solid #ccc',
    userSelect: 'none',
    whiteSpace: 'nowrap',
    maxWidth: '100px',
  };

  const tdStyle = {
    padding: '4px 8px',
    fontSize: '0.72rem',
    color: '#444',
    borderBottom: '1px solid #ddd',
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
    maxWidth: '110px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };

  const buttonBase = {
    padding: '4px 10px',
    borderRadius: '6px',
    fontWeight: '600',
    fontSize: '0.72rem',
    cursor: 'pointer',
    color: '#fff',
    border: 'none',
    userSelect: 'none',
    boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
    transition: 'background-color 0.2s ease',
    minWidth: 60,
  };

  const approveButtonStyle = {
    ...buttonBase,
    backgroundColor: '#3a7d44',
  };

  const disapproveButtonStyle = {
    ...buttonBase,
    backgroundColor: '#d33f3f',
    marginLeft: 6,
  };

  const sidebarButtonStyle = (isActive, color) => ({
    padding: '10px 0',
    border: 'none',
    borderRadius: '8px',
    fontWeight: '700',
    fontSize: '0.9rem',
    cursor: 'pointer',
    color: isActive ? '#fff' : '#555',
    backgroundColor: isActive ? color : 'transparent',
    boxShadow: isActive ? `0 3px 8px ${color}bb` : 'none',
    transition: 'background-color 0.3s ease',
    userSelect: 'none',
  });

  const linkStyle = {
    color: '#3a7d44',
    textDecoration: 'underline',
    fontSize: '0.7rem',
    whiteSpace: 'nowrap',
  };

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        backgroundColor: '#f8fafc',
        color: '#333',
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: 220,
          backgroundColor: '#dde7ea',
          padding: '20px 15px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxShadow: '2px 0 8px rgba(0,0,0,0.1)',
          userSelect: 'none',
        }}
      >
        <div>
          <h2
            style={{
              fontWeight: '700',
              fontSize: '1.3rem',
              marginBottom: 28,
              letterSpacing: '0.1em',
              color: '#2a4d69',
              userSelect: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            Legal Dashboard
          </h2>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {['Pending', 'Awaiting Approval', 'Active', 'Closed', 'Approved'].map((status) => {
              const isActive = activeCase === status;
              return (
                <button
                  key={status}
                  onClick={() => setActiveCase(status)}
                  aria-pressed={isActive}
                  style={sidebarButtonStyle(isActive, statusColors[status])}
                  aria-label={`Filter ${status} cases`}
                >
                  {status}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          style={{
            backgroundColor: '#d33f3f',
            border: 'none',
            borderRadius: 12,
            padding: '10px 0',
            fontWeight: '700',
            fontSize: '1rem',
            cursor: 'pointer',
            color: '#fff',
            boxShadow: '0 5px 12px #d33f3fbb',
            userSelect: 'none',
          }}
          aria-label="Logout button"
        >
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          padding: '20px 25px',
          overflowY: 'auto',
          backgroundColor: '#ffffff',
          boxShadow: 'inset 0 0 12px rgba(0,0,0,0.04)',
          borderRadius: '0 16px 16px 0',
          fontSize: '0.8rem',
        }}
      >
        {loading ? (
          <p style={{ fontSize: '1rem', textAlign: 'center' }}>Loading cases...</p>
        ) : error ? (
          <p
            style={{
              color: '#d33f3f',
              textAlign: 'center',
              fontSize: '0.9rem',
              fontWeight: '600',
            }}
          >
            {error}
          </p>
        ) : cases.length === 0 ? (
          <p
            style={{
              fontSize: '0.9rem',
              textAlign: 'center',
              color: '#999',
              fontStyle: 'italic',
            }}
          >
            No cases found.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                minWidth: 900,
                tableLayout: 'fixed',
              }}
              aria-label="Cases table"
            >
              <thead>
                <tr>
                  <th style={{ ...thStyle, maxWidth: 80 }}>Case ID</th>
                  <th style={{ ...thStyle, maxWidth: 120 }}>Offence</th>
                  <th style={{ ...thStyle, maxWidth: 110 }}>Status</th>
                  <th style={{ ...thStyle, maxWidth: 140 }}>Description</th>
                  <th style={{ ...thStyle, maxWidth: 110 }}>Tasking Date</th>
                  <th style={{ ...thStyle, maxWidth: 130 }}>Investigation Team</th>
                  <th style={{ ...thStyle, maxWidth: 130 }}>Attachments</th>
                  <th style={{ ...thStyle, maxWidth: 130 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...cases]
                  .sort((a, b) => new Date(b.taskingDate) - new Date(a.taskingDate))
                  .map((c) => (
                    <tr key={c._id} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={tdStyle} title={c.caseId}>
                        {c.caseId}
                      </td>
                      <td style={tdStyle} title={c.offence}>
                        {c.offence}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: '700',
                          color: statusColors[activeCase],
                          textTransform: 'capitalize',
                        }}
                      >
                        {c.status}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={c.description || 'No description'}
                      >
                        {c.description || 'No description'}
                      </td>
                      <td style={tdStyle}>
                        {new Date(c.taskingDate).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={c.investigationTeam?.teamName || 'Not assigned'}
                      >
                        {c.investigationTeam?.teamName || 'Not assigned'}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {activeCase === 'Awaiting Approval' ? (
                          c.attachments && c.attachments.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {c.attachments.map((attachment, i) => (
                                <a
                                  key={attachment._id || i}
                                  href={
                                    attachment.fileUrl ||
                                    `${process.env.REACT_APP_BASE_URL || 'http://localhost:5000'}${attachment.filePath}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={linkStyle}
                                  title={attachment.fileName}
                                >
                                  {attachment.fileName}
                                </a>
                              ))}
                            </div>
                          ) : (
                            <em style={{ color: '#999' }}>No attachments</em>
                          )
                        ) : (
                          <em style={{ color: '#999' }}>-</em>
                        )}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {c.status === 'Pending Legal Approval' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              onClick={() => handleApprove(c._id)}
                              style={approveButtonStyle}
                              aria-label={`Approve case ${c.caseId}`}
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setSelectedCaseId(c._id);
                                setShowDisapproveModal(true);
                              }}
                              style={disapproveButtonStyle}
                              aria-label={`Disapprove case ${c.caseId}`}
                            >
                              Disapprove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Disapprove Modal */}
      {showDisapproveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="disapprove-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: 16,
          }}
          onClick={() => {
            setShowDisapproveModal(false);
            setDisapproveReason('');
            setSelectedCaseId(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fafafa',
              borderRadius: 12,
              padding: 24,
              maxWidth: 480,
              width: '100%',
              boxShadow: '0 6px 15px rgba(0,0,0,0.12)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3
              id="disapprove-title"
              style={{ marginBottom: 16, color: '#333', fontWeight: '700', fontSize: '1.1rem' }}
            >
              Disapprove Case
            </h3>
            <label htmlFor="disapproveReason" style={{ marginBottom: 4, color: '#555' }}>
              Reason to disapprove (max 500 words):
            </label>
            <textarea
              id="disapproveReason"
              rows={6}
              value={disapproveReason}
              onChange={(e) => {
                const words = e.target.value.trim().split(/\s+/);
                if (words.length <= 500) setDisapproveReason(e.target.value);
              }}
              style={{
                padding: 10,
                borderRadius: 8,
                border: '1.5px solid #bbb',
                fontSize: '0.9rem',
                resize: 'vertical',
                marginBottom: 8,
                fontFamily: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
              }}
              aria-describedby="wordCount"
              autoFocus
            />
            <div
              id="wordCount"
              style={{
                textAlign: 'right',
                fontSize: '0.85rem',
                color: '#666',
                marginBottom: 16,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {disapproveReason.trim().split(/\s+/).filter(Boolean).length} / 500 words
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button
                type="button"
                onClick={() => {
                  setShowDisapproveModal(false);
                  setDisapproveReason('');
                  setSelectedCaseId(null);
                }}
                style={{
                  padding: '8px 18px',
                  borderRadius: 8,
                  border: '1.5px solid #999',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontWeight: '600',
                  color: '#555',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDisapprove(selectedCaseId)}
                disabled={!disapproveReason.trim()}
                style={{
                  padding: '8px 18px',
                  borderRadius: 8,
                  border: 'none',
                  backgroundColor: disapproveReason.trim() ? '#d33f3f' : '#aaa',
                  color: '#fff',
                  cursor: disapproveReason.trim() ? 'pointer' : 'not-allowed',
                  fontWeight: '600',
                  boxShadow: disapproveReason.trim()
                    ? '0 3px 8px rgba(211,63,63,0.6)'
                    : 'none',
                  transition: 'background-color 0.3s ease',
                }}
                aria-disabled={!disapproveReason.trim()}
              >
                Disapprove
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </div>
  );
};

export default LegalDashboard;