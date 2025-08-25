import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import io from 'socket.io-client';
import PropTypes from 'prop-types';
import 'react-toastify/dist/ReactToastify.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Styled components remain unchanged
const Container = styled.div`
  display: flex;
  height: 100vh;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: linear-gradient(135deg, #0f2027, #203a43, #2c5364);
  color: #ddd;
`;

const Sidebar = styled.aside`
  width: 240px;
  background: linear-gradient(180deg, #1b2735 0%, #485460 100%);
  padding: 32px 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 2px 0 16px rgba(0, 0, 0, 0.9);
`;

const Title = styled.h2`
  font-weight: 800;
  font-size: 2rem;
  margin-bottom: 48px;
  letter-spacing: 0.15em;
  color: #9b59b6;
  user-select: none;
  text-shadow: 0 0 12px #8e44adcc;
`;

const Nav = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const NavButton = styled.button`
  padding: 15px 0;
  border: none;
  border-radius: 12px;
  font-weight: 600;
  font-size: 1.15rem;
  letter-spacing: 0.07em;
  cursor: pointer;
  color: ${(props) => (props.active ? '#222' : '#eee')};
  background-color: ${(props) => (props.active ? props.color : 'transparent')};
  box-shadow: ${(props) => (props.active ? `0 6px 16px ${props.color}cc` : 'none')};
  transition: all 0.35s ease;
  user-select: none;
  &:hover:not([aria-pressed='true']) {
    background-color: #2f3640;
  }
`;

const LogoutButton = styled.button`
  background-color: #e74c3c;
  border: none;
  border-radius: 14px;
  padding: 16px;
  font-weight: 700;
  font-size: 1.1rem;
  cursor: pointer;
  color: #fff;
  box-shadow: 0 8px 18px #e74c3caa;
  transition: background-color 0.3s ease;
  user-select: none;
  &:hover {
    background-color: #c0392b;
  }
`;

const Main = styled.main`
  flex: 1;
  padding: 50px 60px;
  overflow-y: auto;
  background-color: rgba(20, 32, 44, 0.85);
  box-shadow: inset 0 0 30px #000000aa;
  border-radius: 12px 0 0 12px;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 0 18px #222;
`;

const Th = styled.th`
  padding: 14px 16px;
  text-align: left;
  font-weight: 700;
  font-size: 1.1rem;
  border-bottom: 2px solid #555;
  background-color: rgba(30, 41, 54, 0.85);
  color: #f1f1f1;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const Td = styled.td`
  padding: 12px 16px;
  font-size: 1rem;
  color: #ddd;
  border-bottom: 1px solid #444;
  vertical-align: middle;
`;

const Loading = styled.p`
  font-size: 1.3rem;
  text-align: center;
  color: #ddd;
`;

const Error = styled.p`
  color: #e74c3c;
  text-align: center;
  font-size: 1.2rem;
  font-weight: 600;
  background-color: rgba(231, 76, 60, 0.1);
  padding: 1rem;
  border-radius: 8px;
`;

const Empty = styled.p`
  font-size: 1.3rem;
  text-align: center;
  color: #b0bec5;
`;

const Input = styled.input`
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #666;
  background: #1e2735;
  color: #eee;
  margin-right: 8px;
`;

const ActionButton = styled.button`
  background-color: ${(props) => props.bgColor || '#8e44ad'};
  border: none;
  border-radius: 8px;
  padding: 8px 16px;
  color: #fff;
  cursor: pointer;
  font-weight: 600;
  box-shadow: 0 4px 10px ${(props) => (props.bgColor || '#8e44ad')}bb;
  transition: background-color 0.25s ease;
  &:hover {
    background-color: ${(props) => (props.bgColor ? '#992d22' : '#732d91')};
  }
  &:disabled {
    background-color: #555;
    cursor: not-allowed;
  }
`;

// CaseTable component (unchanged)
const CaseTable = ({
  cases,
  activeCase,
  onEditOrder,
  editingCaseId,
  orderDate,
  setOrderDate,
  orderTime,
  setOrderTime,
  onSaveOrder,
  onCancelEdit,
  statusColors,
  isSubmitting,
}) => {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Case ID</Th>
          <Th>Offence</Th>
          <Th>Status</Th>
          <Th>Description</Th>
          <Th>Tasking Date</Th>
          <Th>Investigation Team</Th>
          {activeCase === 'Orders Requests' && (
            <>
              <Th aria-label="Order Action Column">Order Action</Th>
              <Th aria-label="Served By Column">Served By</Th>
              <Th aria-label="Served At Column">Served At</Th>
              <Th aria-label="Order DateTime Column">Order Date/Time</Th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {[...cases]
          .sort((a, b) => new Date(b.taskingDate) - new Date(a.taskingDate))
          .map((c) => (
            <tr key={c._id} style={{ transition: 'background-color 0.3s ease' }}>
              <Td>{c.caseId}</Td>
              <Td>{c.offence}</Td>
              <Td
                style={{
                  color: statusColors[activeCase],
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}
              >
                {c.status}
              </Td>
              <Td>{c.description || <em style={{ color: '#7f8c8d' }}>No description</em>}</Td>
              <Td>
                {c.taskingDate ? (
                  new Date(c.taskingDate).toLocaleString('en-US', {
                    timeZone: 'Africa/Nairobi',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                ) : (
                  <em style={{ color: '#7f8c8d' }}>Not set</em>
                )}
              </Td>
              <Td>{c.investigationTeam?.teamName || <em style={{ color: '#7f8c8d' }}>Not assigned</em>}</Td>
              {activeCase === 'Orders Requests' && (
                <>
                  <Td style={{ minWidth: '250px' }}>
                    {editingCaseId === c._id ? (
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <Input
                          type="date"
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          aria-label="Select order date"
                          required
                        />
                        <Input
                          type="time"
                          value={orderTime}
                          onChange={(e) => setOrderTime(e.target.value)}
                          aria-label="Select order time"
                          required
                        />
                        <ActionButton
                          onClick={() => {
                            console.log('[CaseTable] Save button clicked', {
                              caseId: c._id,
                              caseDisplayId: c.caseId,
                              orderDate,
                              orderTime,
                            });
                            onSaveOrder();
                          }}
                          aria-label="Save order date and time"
                          disabled={!orderDate || !orderTime || isSubmitting}
                        >
                          Save
                        </ActionButton>
                        <ActionButton
                          onClick={() => {
                            console.log('[CaseTable] Cancel button clicked', {
                              caseId: c._id,
                              caseDisplayId: c.caseId,
                            });
                            onCancelEdit();
                          }}
                          bgColor="#c0392b"
                          aria-label="Cancel order date and time editing"
                        >
                          Cancel
                        </ActionButton>
                      </div>
                    ) : c.orderDateTime ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span
                          style={{
                            fontWeight: '600',
                            color: '#d7bde2',
                            userSelect: 'text',
                          }}
                        >
                          Order Date/Time:{' '}
                          {new Date(c.orderDateTime).toLocaleString('en-US', {
                            timeZone: 'Africa/Nairobi',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <ActionButton
                          onClick={() => {
                            console.log('[CaseTable] Change Order Date/Time clicked', {
                              caseId: c._id,
                              caseDisplayId: c.caseId,
                            });
                            onEditOrder(c._id, c.orderDateTime);
                          }}
                          bgColor="#6c3483"
                          aria-label={`Change order date/time for case ${c.caseId}`}
                        >
                          Change Order Date/Time
                        </ActionButton>
                      </div>
                    ) : (
                      <ActionButton
                        onClick={() => {
                          console.log('[CaseTable] Set Order Date/Time clicked', {
                            caseId: c._id,
                            caseDisplayId: c.caseId,
                          });
                          onEditOrder(c._id);
                        }}
                        aria-label={`Set order date/time for case ${c.caseId}`}
                      >
                        Set Order Date/Time
                      </ActionButton>
                    )}
                  </Td>
                  <Td>{c.servedBy?.name || <em style={{ color: '#7f8c8d' }}>Unknown</em>}</Td>
                  <Td>
                    {c.servedAt ? (
                      new Date(c.servedAt).toLocaleString('en-US', {
                        timeZone: 'Africa/Nairobi',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    ) : (
                      <em style={{ color: '#7f8c8d' }}>Not set</em>
                    )}
                  </Td>
                  <Td>
                    {c.orderDateTime ? (
                      new Date(c.orderDateTime).toLocaleString('en-US', {
                        timeZone: 'Africa/Nairobi',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    ) : (
                      <em style={{ color: '#7f8c8d' }}>Not set</em>
                    )}
                  </Td>
                </>
              )}
            </tr>
          ))}
      </tbody>
    </Table>
  );
};

CaseTable.propTypes = {
  cases: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      caseId: PropTypes.string.isRequired,
      offence: PropTypes.string.isRequired,
      status: PropTypes.string.isRequired,
      description: PropTypes.string,
      taskingDate: PropTypes.string,
      investigationTeam: PropTypes.shape({
        teamName: PropTypes.string,
        teamIC: PropTypes.shape({
          _id: PropTypes.string,
          name: PropTypes.string,
        }),
      }),
      servedBy: PropTypes.shape({
        _id: PropTypes.string,
        name: PropTypes.string,
      }),
      servedAt: PropTypes.string,
      orderDateTime: PropTypes.string,
    })
  ).isRequired,
  activeCase: PropTypes.oneOf(['Active', 'Pending', 'Orders Requests', 'Closed']).isRequired,
  onEditOrder: PropTypes.func.isRequired,
  editingCaseId: PropTypes.string,
  orderDate: PropTypes.string.isRequired,
  setOrderDate: PropTypes.func.isRequired,
  orderTime: PropTypes.string.isRequired,
  setOrderTime: PropTypes.func.isRequired,
  onSaveOrder: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
  statusColors: PropTypes.object.isRequired,
  isSubmitting: PropTypes.bool.isRequired,
};

const CoDashboard = () => {
  const [activeCase, setActiveCase] = useState('Active');
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [editingCaseId, setEditingCaseId] = useState(null);
  const [orderDate, setOrderDate] = useState('');
  const [orderTime, setOrderTime] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem('coToken');

  const statusColors = {
    Active: '#27ae60',
    Pending: '#f39c12',
    'Orders Requests': '#8e44ad',
    Closed: '#2980b9',
  };

  const handleLogout = () => {
    localStorage.removeItem('coToken');
    toast.info('Logged out successfully');
    navigate('/co-login');
  };

  const fetchCases = useCallback(
    async (retries = 3) => {
      if (!token) {
        console.error('[fetchCases] No authentication token found');
        setError('No authentication token found. Please log in.');
        toast.error('No authentication token found. Please log in.');
        navigate('/co-login');
        return;
      }
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          setLoading(true);
          setError(null);
          let statusParam = '';
          let statusFilter = '';
          if (activeCase === 'Active') {
            statusParam = 'under-investigation';
            statusFilter = 'Under Investigation';
          } else if (activeCase === 'Pending') {
            statusParam = 'pending';
            statusFilter = 'Pending';
          } else if (activeCase === 'Orders Requests') {
            statusParam = 'served';
            statusFilter = 'Served';
          } else if (activeCase === 'Closed') {
            statusParam = 'case-closed';
            statusFilter = 'Case Closed';
          }
          console.log(`[fetchCases] Fetching cases for status: ${statusParam}`);
          const response = await fetch(`${API_BASE_URL}/api/cases?status=${statusParam}`, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });
          if (response.status === 401) {
            console.error('[fetchCases] Unauthorized: Session expired');
            localStorage.removeItem('coToken');
            setError('Session expired. Please log in again.');
            toast.error('Session expired. Please log in again.');
            navigate('/co-login');
            return;
          }
          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.message || `Fetch error: ${response.statusText}`);
          }
          const data = await response.json();
          const filtered = data.filter((c) => c.investigationTeam && c.status === statusFilter);
          console.log('[fetchCases] Fetched cases:', filtered.length, {
            cases: filtered.map((c) => ({ caseId: c.caseId, _id: c._id })),
          });
          setCases(filtered);
          return;
        } catch (err) {
          console.error(`[fetchCases] Attempt ${attempt} failed:`, err.message);
          if (attempt === retries) {
            const errorMessage = err.message.includes('buffering timed out')
              ? 'Database timeout. Please try again later.'
              : `Error: ${err.message}`;
            setError(errorMessage);
            toast.error(errorMessage);
            if (err.message.includes('Session expired')) {
              navigate('/co-login');
            }
          } else {
            await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          }
        } finally {
          setLoading(false);
        }
      }
    },
    [activeCase, navigate, token]
  );

  useEffect(() => {
    fetchCases();
    const socket = io(API_BASE_URL);
    socket.on('connect', () => console.log('[socket] Connected to Socket.IO server'));
    socket.on('caseUpdated', () => {
      console.log('[socket] Case updated, refreshing cases');
      fetchCases();
    });
    socket.on('connect_error', (err) => console.error('[socket] Connection error:', err.message));
    return () => socket.disconnect();
  }, [fetchCases]);

  const openEditOrder = (caseId, existingDateTime) => {
    console.log('[openEditOrder] Opening edit for case:', {
      caseId,
      caseDisplayId: cases.find((c) => c._id === caseId)?.caseId,
      existingDateTime,
    });
    setEditingCaseId(caseId);
    if (existingDateTime && !isNaN(Date.parse(existingDateTime))) {
      const dt = new Date(existingDateTime);
      const offset = dt.getTimezoneOffset();
      const adjusted = new Date(dt.getTime() - offset * 60 * 1000);
      setOrderDate(adjusted.toISOString().slice(0, 10));
      setOrderTime(adjusted.toTimeString().slice(0, 5));
    } else {
      const now = new Date();
      const offset = now.getTimezoneOffset();
      const adjusted = new Date(now.getTime() - offset * 60 * 1000);
      setOrderDate(adjusted.toISOString().slice(0, 10));
      setOrderTime(adjusted.toTimeString().slice(0, 5));
    }
  };

  const closeEditOrder = () => {
    console.log('[closeEditOrder] Closing edit mode', { editingCaseId });
    setEditingCaseId(null);
    setOrderDate('');
    setOrderTime('');
  };

  const saveOrderDateTime = async (retries = 3) => {
    if (!editingCaseId) {
      console.error('[saveOrderDateTime] No case ID set for editing');
      toast.error('No case selected for order date/time update.');
      return;
    }
    if (!orderDate || !orderTime) {
      console.warn('[saveOrderDateTime] Missing order date or time:', { orderDate, orderTime });
      toast.warning('Please select both order date and time.');
      return;
    }

    // Fixed conversion of local date and time to ISO
    const [year, month, day] = orderDate.split('-').map(Number);
    const [hours, minutes] = orderTime.split(':').map(Number);
    const localDate = new Date(year, month - 1, day, hours, minutes);
    const orderDateTimeISO = localDate.toISOString();

    if (isNaN(Date.parse(orderDateTimeISO))) {
      console.error('[saveOrderDateTime] Invalid date or time format:', { orderDate, orderTime });
      toast.error('Invalid date or time format.');
      return;
    }
    setIsSubmitting(true);

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const caseDisplayId = cases.find((c) => c._id === editingCaseId)?.caseId || 'Unknown';
        console.log('[saveOrderDateTime] Sending request:', {
          caseId: editingCaseId,
          caseDisplayId,
          orderDateTime: orderDateTimeISO,
          attempt,
        });
        const response = await fetch(`${API_BASE_URL}/api/cases/${editingCaseId}/set-order`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ orderDateTime: orderDateTimeISO }),
        });
        const responseData = await response.json();
        if (response.status === 401) {
          console.error('[saveOrderDateTime] Unauthorized: Session expired');
          localStorage.removeItem('coToken');
          setError('Session expired. Please log in again.');
          toast.error('Session expired. Please log in again.');
          navigate('/co-login');
          return;
        }
        if (response.status === 403) {
          console.error('[saveOrderDateTime] Authorization failed:', {
            status: response.status,
            message: responseData.message,
            caseId: editingCaseId,
            caseDisplayId,
            role: responseData.role || 'Unknown',
          });
          toast.error(responseData.message || 'Only COs can set order date/time.');
          return; // Stop retries on 403
        }
        if (!response.ok) {
          console.error('[saveOrderDateTime] Request failed:', {
            status: response.status,
            message: responseData.message,
            caseId: editingCaseId,
            caseDisplayId,
          });
          throw new Error(responseData.message || `Request failed: ${response.statusText}`);
        }
        console.log('[saveOrderDateTime] Success:', { caseId: editingCaseId, caseDisplayId, response: responseData });
        toast.success(responseData.message || 'Order date and time saved successfully.');
        closeEditOrder();
        fetchCases(); // Refresh cases after success
        return;
      } catch (err) {
        console.error(`[saveOrderDateTime] Attempt ${attempt} failed:`, {
          error: err.message,
          caseId: editingCaseId,
          caseDisplayId: cases.find((c) => c._id === editingCaseId)?.caseId || 'Unknown',
        });
        if (attempt === retries) {
          const errorMessage = err.message.includes('buffering timed out')
            ? 'Database timeout. Please try again later.'
            : `Error: ${err.message}`;
          setError(errorMessage);
          toast.error(errorMessage);
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
        }
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <Container>
      <Sidebar>
        <div>
          <Title>CO Dashboard</Title>
          <Nav>
            {['Active', 'Pending', 'Orders Requests', 'Closed'].map((status) => (
              <NavButton
                key={status}
                onClick={() => setActiveCase(status)}
                active={activeCase === status}
                color={statusColors[status]}
                aria-pressed={activeCase === status}
                aria-label={`View ${status} cases`}
              >
                {status}
              </NavButton>
            ))}
          </Nav>
        </div>
        <LogoutButton onClick={handleLogout} aria-label="Log out">
          Logout
        </LogoutButton>
      </Sidebar>

      <Main>
        {loading ? (
          <Loading>Loading cases...</Loading>
        ) : error ? (
          <Error role="alert">{error}</Error>
        ) : cases.length === 0 ? (
          <Empty>No cases found.</Empty>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <CaseTable
              cases={cases}
              activeCase={activeCase}
              onEditOrder={openEditOrder}
              editingCaseId={editingCaseId}
              orderDate={orderDate}
              setOrderDate={setOrderDate}
              orderTime={orderTime}
              setOrderTime={setOrderTime}
              onSaveOrder={saveOrderDateTime}
              onCancelEdit={closeEditOrder}
              statusColors={statusColors}
              isSubmitting={isSubmitting}
            />
          </div>
        )}
      </Main>

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
    </Container>
  );
};

export default CoDashboard;