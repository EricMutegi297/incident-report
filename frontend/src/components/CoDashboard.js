import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import io from 'socket.io-client';
import PropTypes from 'prop-types';
import 'react-toastify/dist/ReactToastify.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Styled Components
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
const Input = styled.input`
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  margin-right: 8px;
  font-size: 0.9rem;
`;
const ActionButton = styled.button.withConfig({
  shouldForwardProp: (prop) => !['bgColor'].includes(prop),
})`
  background-color: ${(props) => (props.bgColor || '#2980b9')};
  color: #fff;
  border: none;
  border-radius: 5px;
  padding: 8px 16px;
  cursor: pointer;
  font-size: 0.85rem;
  margin: 0 5px;
  &:hover {
    background-color: ${(props) =>
      props.bgColor === '#e74c3c' ? '#c0392b' : '#3498db'};
  }
  &:disabled {
    background-color: #95a5a6;
    cursor: not-allowed;
  }
`;

// CaseTable Component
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
}) => (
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
          <tr key={c._id}>
            <Td>{c.caseId}</Td>
            <Td>{c.offence}</Td>
            <Td style={{ color: statusColors[activeCase], fontWeight: '600' }}>
              {c.status}
            </Td>
            <Td>
              {c.description || <em style={{ color: '#7f8c8d' }}>N/A</em>}
            </Td>
            <Td>
              {c.taskingDate ? (
                new Date(c.taskingDate).toLocaleString('en-US', {
                  timeZone: 'Africa/Nairobi',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })
              ) : (
                <em style={{ color: '#7f8c8d' }}>N/A</em>
              )}
            </Td>
            <Td>
              {c.investigationTeam?.teamName || (
                <em style={{ color: '#7f8c8d' }}>Not assigned</em>
              )}
            </Td>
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
                        step="60"
                        aria-label="Select order time"
                        required
                      />
                      <ActionButton
                        onClick={onSaveOrder}
                        aria-label={
                          isSubmitting
                            ? 'Saving order date and time'
                            : 'Save order date and time'
                        }
                        disabled={!orderDate || !orderTime || isSubmitting}
                      >
                        {isSubmitting ? 'Saving...' : 'Save'}
                      </ActionButton>
                      <ActionButton
                        onClick={onCancelEdit}
                        bgColor="#e74c3c"
                        aria-label="Cancel order date and time editing"
                      >
                        Cancel
                      </ActionButton>
                    </div>
                  ) : c.orderDateTime ? (
                    <div
                      style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                    >
                      <span style={{ fontWeight: '600', color: '#2c3e50' }}>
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
                        onClick={() => onEditOrder(c._id, c.orderDateTime)}
                        aria-label={`Change order date/time for case ${c.caseId}`}
                      >
                        Change Order Date/Time
                      </ActionButton>
                    </div>
                  ) : (
                    <ActionButton
                      onClick={() => onEditOrder(c._id)}
                      aria-label={`Set order date/time for case ${c.caseId}`}
                      disabled={c.status !== 'Served'}
                    >
                      Set Order Date/Time
                    </ActionButton>
                  )}
                </Td>
                <Td>{c.servedBy?.name || <em style={{ color: '#7f8c8d' }}>N/A</em>}</Td>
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
                    <em style={{ color: '#7f8c8d' }}>N/A</em>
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
                    <em style={{ color: '#7f8c8d' }}>N/A</em>
                  )}
                </Td>
              </>
            )}
          </tr>
        ))}
    </tbody>
  </Table>
);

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
  activeCase: PropTypes.oneOf(['Active', 'Pending', 'Orders Requests', 'Closed'])
    .isRequired,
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
  const [activeCase, setActiveCase] = useState('Closed');
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [editingCaseId, setEditingCaseId] = useState(null);
  const [orderDate, setOrderDate] = useState('');
  const [orderTime, setOrderTime] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const socketRef = useRef(null);
  const navigate = useNavigate();
  const token = localStorage.getItem('coToken');

  const statusColors = {
    Active: '#2ecc71',
    Pending: '#f39c12',
    'Orders Requests': '#2980b9',
    Closed: '#34495e',
  };

  const handleLogout = () => {
    localStorage.removeItem('coToken');
    toast.info('Logged out successfully');
    navigate('/co-login');
  };

  const fetchCases = useCallback(
    async (retries = 3) => {
      if (!token) {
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
          const response = await fetch(
            `${API_BASE_URL}/api/cases?status=${statusParam}`,
            {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
            }
          );
          if (response.status === 401) {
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
          const filtered = data.filter(
            (c) => c.investigationTeam && c.status === statusFilter
          );
          setCases(filtered);
          return;
        } catch (err) {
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

    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    const socket = io(API_BASE_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => console.log('[socket] Connected to Socket.IO server'));

    socket.on('caseUpdated', (data) => {
      if (!data) {
        console.warn('[socket] caseUpdated event data is undefined or null, ignoring');
        return;
      }
      const { caseId, case: updatedCase } = data;
      if (!caseId || !updatedCase) {
        console.warn('[socket] caseUpdated event missing caseId or case data:', data);
        return;
      }
      setCases((prevCases) =>
        prevCases.map((c) => (c._id === caseId ? { ...c, ...updatedCase } : c))
      );
      if (caseId === editingCaseId) {
        setEditingCaseId(null);
        setOrderDate('');
        setOrderTime('');
      }
    });

    socket.on('connect_error', (err) => console.error('[socket] Connection error:', err.message));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [fetchCases, editingCaseId, token]); // Only re-run if these dependencies change

  const openEditOrder = (caseId, existingDateTime) => {
    const selectedCase = cases.find((c) => c._id === caseId);
    if (!selectedCase) {
      toast.error('Case not found.');
      return;
    }
    if (selectedCase.status !== 'Served') {
      toast.error('Order date/time can only be set for cases in Served status.');
      return;
    }
    setEditingCaseId(caseId);

    if (existingDateTime && !isNaN(Date.parse(existingDateTime))) {
      const dt = new Date(existingDateTime);
      const nairobiDate = new Date(dt.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' }));
      setOrderDate(nairobiDate.toISOString().slice(0, 10));
      setOrderTime(nairobiDate.toTimeString().slice(0, 5));
    } else {
      const now = new Date();
      const nairobiNow = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' }));
      setOrderDate(nairobiNow.toISOString().slice(0, 10));
      setOrderTime(nairobiNow.toTimeString().slice(0, 5));
    }
  };

  const closeEditOrder = () => {
    setEditingCaseId(null);
    setOrderDate('');
    setOrderTime('');
  };

  const saveOrderDateTime = async () => {
    if (isSubmitting) {
      console.log('Skipping submission, already in progress');
      return;
    }

    if (!editingCaseId) {
      toast.error('No case selected for order date/time update.');
      return;
    }
    if (!orderDate || !orderTime) {
      toast.warning('Please select both order date and time.');
      return;
    }

    const selectedCase = cases.find((c) => c._id === editingCaseId);
    if (!selectedCase) {
      toast.error('Case not found.');
      return;
    }
    if (selectedCase.status !== 'Served') {
      toast.error('Order date/time can only be set for cases in Served status.');
      return;
    }

    setIsSubmitting(true);

    try {
      const [year, month, day] = orderDate.split('-').map(Number);
      const [hours, minutes] = orderTime.split(':').map(Number);
      const localDate = new Date(year, month - 1, day, hours, minutes);
      if (isNaN(localDate.getTime())) {
        toast.error('Invalid date or time format.');
        setIsSubmitting(false);
        return;
      }
      const orderDateTimeISO = localDate.toISOString();

      if (selectedCase.orderDateTime === orderDateTimeISO) {
        toast.info('No change in order date/time.');
        setEditingCaseId(null);
        setOrderDate('');
        setOrderTime('');
        setIsSubmitting(false);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/cases/${editingCaseId}/set-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ orderDateTime: orderDateTimeISO }),
        }
      );

      const responseData = await response.text();
      const parsedData = responseData ? JSON.parse(responseData) : {};

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem('coToken');
          toast.error('Session expired. Please log in again.');
          navigate('/co-login');
          setIsSubmitting(false);
          return;
        }
        toast.error(parsedData.message || 'Failed to save order date/time.');
        setIsSubmitting(false);
        return;
      }

      toast.success(parsedData.message || 'Order date and time saved successfully.');
      setEditingCaseId(null);
      setOrderDate('');
      setOrderTime('');
      setCases((prevCases) =>
        prevCases.map((c) =>
          c._id === editingCaseId
            ? { ...c, orderDateTime: orderDateTimeISO, servedBy: parsedData.case?.servedBy || c.servedBy }
            : c
        )
      );
    } catch (error) {
      console.error('Error saving order datetime:', error);
      toast.error('An error occurred while saving order datetime.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Frame>
      <TopBar>
        <Title>CO Dashboard</Title>
        <LogoutButton onClick={handleLogout} aria-label="Log out">
          Logout
        </LogoutButton>
      </TopBar>
      <Nav>
        {['Active', 'Pending', 'Orders Requests', 'Closed'].map((status) => (
          <NavButton
            key={status}
            onClick={() => {
              setActiveCase(status);
              // Clean editing state when switching views
              setEditingCaseId(null);
              setOrderDate('');
              setOrderTime('');
            }}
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
    </Frame>
  );
};

export default CoDashboard;
