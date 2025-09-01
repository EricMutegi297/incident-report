import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import mongoose from 'mongoose';

// Styled Components aligned with CoDashboard/InvestigatorDashboard
const Frame = styled.div`
  width: 1490px;
  max-width: 1580px;
  margin: 2rem auto;
  padding: 1.5rem;
  border: 5px solid #2c3e50;
  border-radius: 12px;
  background-color: #ecf0f1;
  box-shadow: 0 6px 20px rgba(44, 62, 80, 0.25);
  min-height: 400px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  @media (max-width: 1600px) {
    width: 90vw;
    max-width: 100%;
  }
`;

const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  width: 100%;
`;

const Title = styled.h1`
  font-size: 2rem;
  color: #2c3e50;
  font-weight: 600;
`;

const Nav = styled.nav`
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  flex-wrap: wrap;
`;

const NavButton = styled.button`
  padding: 10px 20px;
  background-color: ${(props) => (props.active ? '#2c3e50' : '#2980b9')};
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 1rem;
  &:hover:not([aria-pressed='true']) {
    background-color: #3498db;
  }
`;

const LogoutButton = styled.button`
  background-color: #e74c3c;
  color: #fff;
  padding: 10px 16px;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 1rem;
  &:hover {
    background-color: #c0392b;
  }
`;

const Main = styled.main`
  flex: 1;
  padding: 2rem;
  background-color: #fff;
  border-radius: 12px;
  width: 100%;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background-color: #fff;
  table-layout: auto;
  min-width: 900px;
`;

const Th = styled.th`
  border: 1px solid #ddd;
  padding: 12px;
  background-color: #f5f5f5;
  text-align: left;
  font-weight: 600;
  color: #2c3e50;
  vertical-align: top;
  overflow-wrap: break-word;
  max-width: 200px;
`;

const Td = styled.td`
  border: 1px solid #ddd;
  padding: 12px;
  color: #34495e;
  vertical-align: top;
  overflow-wrap: break-word;
  max-width: 200px;
`;

const Loading = styled.div`
  text-align: center;
  padding: 2rem;
  color: #7f8c8d;
`;

const Error = styled.div`
  color: #e74c3c;
  padding: 1rem;
  text-align: center;
  background-color: #ffebee;
  border-radius: 5px;
  margin-bottom: 1rem;
`;

const Empty = styled.div`
  text-align: center;
  padding: 2rem;
  color: #7f8c8d;
  font-style: italic;
`;

const ActionButton = styled.button`
  background-color: ${(props) => (props.bgColor || '#2980b9')};
  color: #fff;
  border: none;
  border-radius: 5px;
  padding: 8px 16px;
  cursor: pointer;
  font-size: 0.85rem;
  margin: 0 5px;
  &:hover {
    background-color: ${(props) => (props.bgColor === '#e74c3c' ? '#c0392b' : '#3498db')};
  }
  &:disabled {
    background-color: #95a5a6;
    cursor: not-allowed;
  }
`;

const Link = styled.a`
  color: #2ecc71;
  text-decoration: underline;
  font-size: 0.9rem;
  display: block;
  &:hover {
    color: #27ae60;
  }
`;

const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 1rem;
`;

const ModalContent = styled.div`
  background-color: #fafafa;
  border-radius: 12px;
  padding: 1.5rem;
  max-width: 480px;
  width: 100%;
  box-shadow: 0 6px 15px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
`;

const ModalTitle = styled.h3`
  margin-bottom: 1rem;
  color: #333;
  font-weight: 700;
  font-size: 1.1rem;
`;

const Label = styled.label`
  margin-bottom: 0.25rem;
  color: #555;
  font-size: 0.9rem;
`;

const Textarea = styled.textarea`
  padding: 10px;
  border-radius: 8px;
  border: 1.5px solid #bbb;
  font-size: 0.9rem;
  resize: vertical;
  margin-bottom: 0.5rem;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
`;

const WordCount = styled.div`
  text-align: right;
  font-size: 0.85rem;
  color: #666;
  margin-bottom: 1rem;
  font-variant-numeric: tabular-nums;
`;

const ModalButtonContainer = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 12px;
`;

const ModalButton = styled.button`
  padding: 8px 18px;
  border-radius: 8px;
  border: ${(props) => (props.cancel ? '1.5px solid #999' : 'none')};
  background-color: ${(props) => (props.cancel ? 'transparent' : props.disabled ? '#aaa' : '#e74c3c')};
  color: ${(props) => (props.cancel ? '#555' : '#fff')};
  cursor: ${(props) => (props.disabled ? 'not-allowed' : 'pointer')};
  font-weight: 600;
  box-shadow: ${(props) => (props.disabled || props.cancel ? 'none' : '0 3px 8px rgba(211,63,63,0.6)')};
  transition: background-color 0.3s ease;
  &:hover:not(:disabled) {
    background-color: ${(props) => (props.cancel ? '#eee' : '#c0392b')};
  }
`;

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

  const statusColors = {
    Active: '#2ecc71',
    Pending: '#f39c12',
    'Awaiting Approval': '#f1c40f',
    Closed: '#34495e',
    Approved: '#2980b9',
  };

  const handleLogout = () => {
    localStorage.removeItem('legalToken');
    localStorage.removeItem('legalUserId');
    toast.info('Logged out successfully');
    navigate('/legal-login');
  };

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

      const response = await fetch(`/api/cases?status=${statusParam}`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        localStorage.removeItem('legalToken');
        localStorage.removeItem('legalUserId');
        toast.error('Session expired. Please log in again.');
        navigate('/legal-login');
        return;
      }

      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (jsonErr) {
        throw new Error('Invalid JSON response from server');
      }

      if (!response.ok) {
        throw new Error(data.message || `Fetch error: ${response.statusText}`);
      }

      const filtered = data.filter(
        (c) => c.status === statusFilter && mongoose.Types.ObjectId.isValid(c._id)
      );
      setCases(filtered);
    } catch (err) {
      setError(err.message);
      toast.error(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [token, navigate, activeCase]);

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
      const response = await fetch(`/api/cases/${caseId}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let responseData;
      try {
        responseData = JSON.parse(responseText);
      } catch (jsonErr) {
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
      const response = await fetch(`/api/cases/${caseId}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let responseData;
      try {
        responseData = JSON.parse(responseText);
      } catch (jsonErr) {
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
      toast.error(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  return (
    <Frame>
      <TopBar>
        <Title>Legal Dashboard</Title>
        <LogoutButton onClick={handleLogout} aria-label="Log out">
          Logout
        </LogoutButton>
      </TopBar>
      <Nav>
        {['Pending', 'Awaiting Approval', 'Active', 'Closed', 'Approved'].map((status) => (
          <NavButton
            key={status}
            onClick={() => setActiveCase(status)}
            active={activeCase === status}
            aria-pressed={activeCase === status}
            aria-label={`View ${status} cases`}
          >
            {status}
          </NavButton>
        ))}
      </Nav>
      <Main>
        {loading ? (
          <Loading>Loading cases...</Loading>
        ) : error ? (
          <Error role="alert">{error}</Error>
        ) : cases.length === 0 ? (
          <Empty>No cases available.</Empty>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table aria-label="Cases table">
              <thead>
                <tr>
                  <Th style={{ maxWidth: '80px' }}>Case ID</Th>
                  <Th style={{ maxWidth: '120px' }}>Offence</Th>
                  <Th style={{ maxWidth: '110px' }}>Status</Th>
                  <Th style={{ maxWidth: '140px' }}>Description</Th>
                  <Th style={{ maxWidth: '110px' }}>Tasking Date</Th>
                  <Th style={{ maxWidth: '130px' }}>Investigation Team</Th>
                  <Th style={{ maxWidth: '130px' }}>Attachments</Th>
                  <Th style={{ maxWidth: '130px' }}>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {[...cases]
                  .sort((a, b) => new Date(b.taskingDate) - new Date(a.taskingDate))
                  .map((c) => (
                    <tr key={c._id}>
                      <Td title={c.caseId}>{c.caseId}</Td>
                      <Td title={c.offence}>{c.offence}</Td>
                      <Td style={{ fontWeight: '600', color: statusColors[activeCase] }}>
                        {c.status}
                      </Td>
                      <Td title={c.description || 'No description'}>
                        {c.description || <em style={{ color: '#7f8c8d' }}>No description</em>}
                      </Td>
                      <Td>
                        {new Date(c.taskingDate).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Td>
                      <Td title={c.investigationTeam?.teamName || 'Not assigned'}>
                        {c.investigationTeam?.teamName || (
                          <em style={{ color: '#7f8c8d' }}>Not assigned</em>
                        )}
                      </Td>
                      <Td>
                        {activeCase === 'Awaiting Approval' ? (
                          c.attachments && c.attachments.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              {c.attachments.map((attachment, i) => (
                                <Link
                                  key={attachment._id || i}
                                  href={
                                    attachment.fileUrl ||
                                    `${process.env.REACT_APP_BASE_URL || 'http://localhost:5000'}${
                                      attachment.filePath
                                    }`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={attachment.fileName}
                                >
                                  {attachment.fileName}
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <em style={{ color: '#7f8c8d' }}>No attachments</em>
                          )
                        ) : (
                          <em style={{ color: '#7f8c8d' }}>-</em>
                        )}
                      </Td>
                      <Td>
                        {c.status === 'Pending Legal Approval' && (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <ActionButton
                              bgColor="#2ecc71"
                              onClick={() => handleApprove(c._id)}
                              aria-label={`Approve case ${c.caseId}`}
                            >
                              Approve
                            </ActionButton>
                            <ActionButton
                              bgColor="#e74c3c"
                              onClick={() => {
                                setSelectedCaseId(c._id);
                                setShowDisapproveModal(true);
                              }}
                              aria-label={`Disapprove case ${c.caseId}`}
                            >
                              Disapprove
                            </ActionButton>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
              </tbody>
            </Table>
          </div>
        )}
      </Main>
      {showDisapproveModal && (
        <ModalOverlay
          role="dialog"
          aria-modal="true"
          aria-labelledby="disapprove-title"
          onClick={() => {
            setShowDisapproveModal(false);
            setDisapproveReason('');
            setSelectedCaseId(null);
          }}
        >
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalTitle id="disapprove-title">Disapprove Case</ModalTitle>
            <Label htmlFor="disapproveReason">Reason to disapprove (max 500 words):</Label>
            <Textarea
              id="disapproveReason"
              rows={6}
              value={disapproveReason}
              onChange={(e) => {
                const words = e.target.value.trim().split(/\s+/);
                if (words.length <= 500) setDisapproveReason(e.target.value);
              }}
              aria-describedby="wordCount"
              autoFocus
            />
            <WordCount>
              {disapproveReason.trim().split(/\s+/).filter(Boolean).length} / 500 words
            </WordCount>
            <ModalButtonContainer>
              <ModalButton
                cancel
                onClick={() => {
                  setShowDisapproveModal(false);
                  setDisapproveReason('');
                  setSelectedCaseId(null);
                }}
              >
                Cancel
              </ModalButton>
              <ModalButton
                onClick={() => handleDisapprove(selectedCaseId)}
                disabled={!disapproveReason.trim()}
                aria-disabled={!disapproveReason.trim()}
              >
                Disapprove
              </ModalButton>
            </ModalButtonContainer>
          </ModalContent>
        </ModalOverlay>
      )}
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </Frame>
  );
};

export default LegalDashboard;