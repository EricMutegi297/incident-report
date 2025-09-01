// eslint-disable-next-line no-unused-vars
import { useEffect, useState, useCallback } from 'react';
// eslint-disable-next-line no-unused-vars
import { useNavigate } from 'react-router-dom';
// eslint-disable-next-line no-unused-vars
import styled from 'styled-components';
// eslint-disable-next-line no-unused-vars
import { format } from 'date-fns';
// eslint-disable-next-line no-unused-vars
import PropTypes from 'prop-types';
// eslint-disable-next-line no-unused-vars
import { toast } from 'react-toastify';

// eslint-disable-next-line no-unused-vars
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Styled Components
// eslint-disable-next-line no-unused-vars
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
`;

// eslint-disable-next-line no-unused-vars
const Container = styled.div`
  padding: 2rem;
  width: 1350px;
  max-width: 1400px;
  margin: 0 auto;
  flex-grow: 1;
`;

// eslint-disable-next-line no-unused-vars
const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
`;

// eslint-disable-next-line no-unused-vars
const Header = styled.h1`
  font-size: 2rem;
  margin-bottom: 0.5rem;
  color: #2c3e50;
`;

// eslint-disable-next-line no-unused-vars
const SubHeader = styled.p`
  font-size: 1rem;
  color: #7f8c8d;
`;

// eslint-disable-next-line no-unused-vars
const LogoutButton = styled.button`
  background-color: #e74c3c;
  color: #fff;
  padding: 10px 16px;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 1rem;
`;

// eslint-disable-next-line no-unused-vars
const Tabs = styled.div`
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
`;

// eslint-disable-next-line no-unused-vars
const TabButton = styled.button`
  padding: 10px 20px;
  background-color: ${(props) => (props.active ? '#2c3e50' : '#2980b9')};
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 1rem;
`;

// eslint-disable-next-line no-unused-vars
const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background-color: #fff;
  table-layout: auto;
`;

// eslint-disable-next-line no-unused-vars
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

// eslint-disable-next-line no-unused-vars
const Td = styled.td`
  border: 1px solid #ddd;
  padding: 12px;
  color: #34495e;
  vertical-align: top;
  overflow-wrap: break-word;
  max-width: 200px;
`;

// eslint-disable-next-line no-unused-vars
const Loading = styled.div`
  text-align: center;
  padding: 2rem;
  color: #7f8c8d;
`;

// eslint-disable-next-line no-unused-vars
const Error = styled.div`
  color: #e74c3c;
  padding: 1rem;
  text-align: center;
  background-color: #ffebee;
  border-radius: 5px;
  margin-bottom: 1rem;
`;

// eslint-disable-next-line no-unused-vars
const Empty = styled.div`
  text-align: center;
  padding: 2rem;
  color: #7f8c8d;
  font-style: italic;
`;

// eslint-disable-next-line no-unused-vars
const Textarea = styled.textarea`
  width: 100%;
  padding: 8px;
  margin-bottom: 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  resize: vertical;
  min-height: 80px;
`;

// eslint-disable-next-line no-unused-vars
const CommentList = styled.div`
  max-height: 300px;
  overflow-y: auto;
  margin-bottom: 1rem;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  width: 100%;
`;

// eslint-disable-next-line no-unused-vars
const CommentItem = styled.div`
  padding: 8px;
  border-bottom: 1px solid #eee;
  font-size: 0.9rem;
  background-color: ${(props) => (props.isInvalid ? '#ffebee' : 'inherit')};
`;

// eslint-disable-next-line no-unused-vars
const AttachmentList = styled.ul`
  list-style-type: disc;
  padding-left: 18px;
  margin: 0;
`;

// eslint-disable-next-line no-unused-vars
const AttachmentItem = styled.li`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
`;

// eslint-disable-next-line no-unused-vars
const ViewButton = styled.button`
  margin-left: 10px;
  background-color: #2ecc71;
  color: #fff;
  border: none;
  border-radius: 3px;
  cursor: pointer;
  font-size: 0.75rem;
  padding: 2px 6px;
`;

// eslint-disable-next-line no-unused-vars
const RemoveButton = styled.button`
  margin-left: 10px;
  background-color: #e74c3c;
  color: #fff;
  border: none;
  border-radius: 3px;
  cursor: pointer;
  font-size: 0.75rem;
  padding: 2px 6px;
`;

// eslint-disable-next-line no-unused-vars
const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
`;

// eslint-disable-next-line no-unused-vars
const ModalContent = styled.div`
  background-color: #fff;
  padding: 2rem;
  border-radius: 8px;
  width: ${(props) => (props.type === 'team' ? '500px' : props.type === 'attachment' ? 'min(80vw, 1000px)' : '400px')};
  max-width: 90vw;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
`;

// eslint-disable-next-line no-unused-vars
const ActionButton = styled.button`
  padding: 10px 16px;
  background-color: ${(props) => (props.active ? '#2c3e50' : '#2980b9')};
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  margin: 0 5px;
`;

// eslint-disable-next-line no-unused-vars
const DateInput = styled.input`
  width: 100%;
  padding: 8px;
  margin-bottom: 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
`;

// ViewTabs Component
const ViewTabs = ({ view, setView, count }) => {
  const tabs = [
    { id: 'assigned', label: 'Assigned Cases' },
    { id: 'history', label: 'History' },
    { id: 'all', label: 'All Cases' },
    { id: 'approved', label: 'Approved Cases' },
    { id: 'pendingOrders', label: 'Pending Orders' },
  ];

  return (
    <Tabs>
      {tabs.map((tab) => (
        <TabButton
          key={tab.id}
          onClick={() => setView(tab.id)}
          active={view === tab.id}
          aria-label={`${tab.label} tab with ${view === tab.id ? count : '-'} cases`}
        >
          {tab.label} ({view === tab.id ? count : '-'})
        </TabButton>
      ))}
    </Tabs>
  );
};

ViewTabs.propTypes = {
  view: PropTypes.oneOf(['assigned', 'history', 'all', 'approved', 'pendingOrders']).isRequired,
  setView: PropTypes.func.isRequired,
  count: PropTypes.number.isRequired,
};

// CaseTable Component
const CaseTable = ({
  cases,
  view,
  onTeamClick,
  onUpdateClick,
  onCommentsClick,
  onUploadAttachments,
  onRemoveAttachment,
  onViewAttachment,
  onServeClick,
  onSetOrderDate,
  onCloseCase,
  uploadingCaseId,
  investigator,
}) => {
  const isAssignedInvestigator = (c, investigator) => {
    if (!investigator || investigator.role === 'Co' || investigator.role === 'legal') return false;
    return (
      c.investigationTeam?.teamIC?._id === investigator._id ||
      c.investigationTeam?.members?.some((m) => m._id === investigator._id)
    );
  };

  const isOrderDateTimeReached = (orderDateTime) => {
    if (!orderDateTime) return false;
    return new Date() >= new Date(orderDateTime);
  };

  const isCO = (c) =>
    investigator &&
    (investigator.role === 'legal' || c.investigationTeam?.teamIC?._id === investigator._id);

  return (
    <Table>
      <thead>
        <tr>
          <Th>Case ID</Th>
          <Th>Offence</Th>
          <Th>Status</Th>
          <Th>Description</Th>
          <Th>Tasking Date</Th>
          <Th>Closed By</Th>
          <Th>Closed At</Th>
          <Th>Served By</Th>
          <Th>Served At</Th>
          {view === 'pendingOrders' && <Th>Order Date</Th>}
          <Th>Attachments</Th>
          {view !== 'all' && <Th>Actions</Th>}
        </tr>
      </thead>
      <tbody>
        {cases.map((c) => {
          const isAuthorized =
            investigator &&
            (investigator.role === 'legal' ||
              c.investigationTeam?.teamIC?._id === investigator._id ||
              c.investigationTeam?.members?.some((m) => m._id === investigator._id));

          return (
            <tr key={c._id}>
              <Td>{c.caseId}</Td>
              <Td>{c.offence}</Td>
              <Td>{c.status}</Td>
              <Td>{c.description || 'N/A'}</Td>
              <Td>{c.taskingDate ? format(new Date(c.taskingDate), 'MM/dd/yyyy') : 'N/A'}</Td>
              <Td>{c.closedBy?.name || 'N/A'}</Td>
              <Td>{c.closedAt ? format(new Date(c.closedAt), 'MM/dd/yyyy HH:mm') : 'N/A'}</Td>
              <Td>{c.servedBy?.name || 'N/A'}</Td>
              <Td>{c.servedAt ? format(new Date(c.servedAt), 'MM/dd/yyyy HH:mm') : 'N/A'}</Td>
              {view === 'pendingOrders' && (
                <Td>{c.orderDateTime ? format(new Date(c.orderDateTime), 'MM/dd/yyyy HH:mm') : 'N/A'}</Td>
              )}
              <Td>
                {c.attachments?.length > 0 ? (
                  <AttachmentList>
                    {c.attachments.map((att, i) => (
                      <AttachmentItem key={i}>
                        <span>{att.fileName || 'Attachment'}</span>
                        {att.fileUrl && (
                          <ViewButton
                            onClick={() => onViewAttachment(c._id, att)}
                            disabled={uploadingCaseId === c._id}
                            aria-label={`View attachment ${att.fileName}`}
                          >
                            View
                          </ViewButton>
                        )}
                        <RemoveButton
                          onClick={() => onRemoveAttachment(c._id, att._id)}
                          disabled={uploadingCaseId === c._id || !att._id}
                          aria-label={`Remove attachment ${att.fileName}`}
                        >
                          &times;
                        </RemoveButton>
                      </AttachmentItem>
                    ))}
                  </AttachmentList>
                ) : (
                  <em>None</em>
                )}
                <input
                  type="file"
                  multiple
                  style={{ marginTop: '6px' }}
                  onChange={(e) => {
                    if (e.target.files.length > 0) {
                      onUploadAttachments(c._id, Array.from(e.target.files));
                      e.target.value = '';
                    }
                  }}
                  disabled={uploadingCaseId === c._id}
                  aria-label="Upload attachments"
                />
                {uploadingCaseId === c._id && (
                  <div style={{ fontSize: '0.75rem', color: '#2980b9' }}>Uploading...</div>
                )}
              </Td>
              {view !== 'all' && (
                <Td>
                  {isAuthorized ? (
                    <>
                      <ActionButton
                        onClick={() => onUpdateClick(c)}
                        style={{ fontSize: '0.85rem', marginBottom: '6px', width: '100%' }}
                        aria-label={`Update status for case ${c.caseId}`}
                      >
                        Update Status
                      </ActionButton>
                      {c.status === 'Approved' && (
                        <ActionButton
                          onClick={() => onServeClick(c)}
                          style={{ fontSize: '0.85rem', marginBottom: '6px', width: '100%', backgroundColor: '#27ae60' }}
                          aria-label={`Mark case ${c.caseId} as Served`}
                        >
                          Mark as Served
                        </ActionButton>
                      )}
                      {view === 'pendingOrders' && isCO(c) && (
                        <ActionButton
                          onClick={() => onSetOrderDate(c)}
                          style={{ fontSize: '0.85rem', marginBottom: '6px', width: '100%', backgroundColor: '#f39c12' }}
                          aria-label={`Set order date for case ${c.caseId}`}
                        >
                          Set Order Date
                        </ActionButton>
                      )}
                      {view === 'pendingOrders' && isAssignedInvestigator(c, investigator) && (
                        <ActionButton
                          onClick={() => onCloseCase(c)}
                          style={{
                            fontSize: '0.85rem',
                            marginBottom: '6px',
                            width: '100%',
                            backgroundColor: isOrderDateTimeReached(c.orderDateTime) ? '#e74c3c' : '#95a5a6',
                          }}
                          disabled={!isOrderDateTimeReached(c.orderDateTime)}
                          aria-label={`Close case ${c.caseId}`}
                        >
                          Close Case
                        </ActionButton>
                      )}
                    </>
                  ) : (
                    <em>Not authorized</em>
                  )}
                  <ActionButton
                    onClick={() => onCommentsClick(c)}
                    style={{ fontSize: '0.85rem', width: '100%' }}
                    aria-label={`View comments for case ${c.caseId}`}
                  >
                    Comments
                  </ActionButton>
                </Td>
              )}
            </tr>
          );
        })}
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
      closedBy: PropTypes.shape({ name: PropTypes.string }),
      closedAt: PropTypes.string,
      servedBy: PropTypes.shape({ name: PropTypes.string }),
      servedAt: PropTypes.string,
      orderDateTime: PropTypes.string,
      attachments: PropTypes.arrayOf(
        PropTypes.shape({
          _id: PropTypes.string,
          fileName: PropTypes.string,
          fileUrl: PropTypes.string,
          fileType: PropTypes.string,
        })
      ),
      investigationTeam: PropTypes.shape({
        _id: PropTypes.string,
        teamName: PropTypes.string,
        teamIC: PropTypes.shape({
          _id: PropTypes.string,
          name: PropTypes.string,
        }),
        members: PropTypes.arrayOf(
          PropTypes.shape({
            _id: PropTypes.string,
            name: PropTypes.string,
          })
        ),
      }),
    })
  ).isRequired,
  view: PropTypes.oneOf(['assigned', 'history', 'all', 'approved', 'pendingOrders']).isRequired,
  onTeamClick: PropTypes.func.isRequired,
  onUpdateClick: PropTypes.func.isRequired,
  onCommentsClick: PropTypes.func.isRequired,
  onUploadAttachments: PropTypes.func.isRequired,
  onRemoveAttachment: PropTypes.func.isRequired,
  onViewAttachment: PropTypes.func.isRequired,
  onServeClick: PropTypes.func.isRequired,
  onSetOrderDate: PropTypes.func.isRequired,
  onCloseCase: PropTypes.func.isRequired,
  uploadingCaseId: PropTypes.string,
  investigator: PropTypes.shape({
    _id: PropTypes.string,
    name: PropTypes.string,
    role: PropTypes.string,
  }),
};

// eslint-disable-next-line no-undef
const InvestigatorDashboard = () => {
  const [view, setView] = useState('assigned');
  const [cases, setCases] = useState([]);
  const [investigator, setInvestigator] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const [modal, setModal] = useState({ type: null, data: null });
  // eslint-disable-next-line no-unused-vars
  const [status, setStatus] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [remark, setRemark] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [newComment, setNewComment] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [orderDateTime, setOrderDateTime] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [modeOfTrial, setModeOfTrial] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [documentType, setDocumentType] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [documentFile, setDocumentFile] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const [validStatuses, setValidStatuses] = useState([]);
  const [loading, setLoading] = useState({ investigator: true, cases: true, statuses: true });
  const [error, setError] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const [uploadingCaseId, setUploadingCaseId] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  // eslint-disable-next-line no-unused-vars
  const validFileTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  // eslint-disable-next-line no-unused-vars
  const maxFileSize = 5 * 1024 * 1024; // 5MB

  const logout = () => {
    localStorage.removeItem('token');
    navigate('/');
  };

  const fetchInvestigator = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No authentication token found. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/investigators/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setError('Session expired. Redirecting to login...');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch investigator data');
      const data = await res.json();
      setInvestigator({ _id: data._id, name: data.name, role: data.role });
    } catch (err) {
      setError('Failed to fetch investigator: ' + err.message);
    } finally {
      setLoading((prev) => ({ ...prev, investigator: false }));
    }
  }, [navigate]);

  const fetchValidStatuses = useCallback(async () => {
    try {
      setLoading((prev) => ({ ...prev, statuses: true }));
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No authentication token found. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/cases/statuses`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setError('Session expired. Redirecting to login...');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch valid statuses');
      const data = await res.json();
      setValidStatuses(data.statuses);
    } catch (err) {
      setError('Failed to fetch valid statuses: ' + err.message);
      setValidStatuses(['Pending', 'Under Investigation', 'Pending Legal Approval', 'Served', 'Case Closed']);
    } finally {
      setLoading((prev) => ({ ...prev, statuses: false }));
    }
  }, [navigate]);

  const fetchCases = useCallback(async () => {
    try {
      setLoading((prev) => ({ ...prev, cases: true }));
      const token = localStorage.getItem('token');
      if (!token) {
        setError('No authentication token found. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      const endpoint =
        view === 'pendingOrders'
          ? `${API_BASE_URL}/api/cases/investigator?view=pendingOrders&status=Served`
          : `${API_BASE_URL}/api/cases/investigator?view=${view}`;
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setError('Session expired. Redirecting to login...');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch cases');
      const data = await res.json();
      const filteredData =
        view === 'pendingOrders'
          ? data.filter((c) => c.orderDateTime && !isNaN(new Date(c.orderDateTime).getTime()) && c.status === 'Served')
          : data;
      setCases(filteredData);
    } catch (err) {
      setError('Failed to fetch cases: ' + err.message);
      toast.error('Failed to fetch cases: ' + err.message);
    } finally {
      setLoading((prev) => ({ ...prev, cases: false }));
    }
  }, [view, navigate]);

  const handleUploadAttachments = async (caseId, files) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      const invalidFiles = Array.from(files).filter(
        (file) => !validFileTypes.includes(file.type) || file.size > maxFileSize
      );
      if (invalidFiles.length > 0) {
        setError('Invalid file type or size exceeds 5MB.');
        toast.error('Invalid file type or size exceeds 5MB.');
        return;
      }
      setUploadingCaseId(caseId);
      const formData = new FormData();
      files.forEach((file) => formData.append('attachments', file));
      const res = await fetch(`${API_BASE_URL}/api/cases/${caseId}/attachments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to upload attachments');
        toast.error(data.message || 'Failed to upload attachments');
      } else {
        toast.success('Attachments uploaded successfully.');
        fetchCases();
      }
    } catch (err) {
      setError('Failed to upload attachments: ' + err.message);
      toast.error('Failed to upload attachments: ' + err.message);
    } finally {
      setUploadingCaseId(null);
    }
  };

  const handleRemoveAttachment = async (caseId, attachmentId) => {
    if (!window.confirm('Are you sure you want to remove this attachment?')) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      setUploadingCaseId(caseId);
      const res = await fetch(`${API_BASE_URL}/api/cases/${caseId}/attachments/${attachmentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to remove attachment');
        toast.error(data.message || 'Failed to remove attachment');
      } else {
        toast.success('Attachment removed successfully.');
        fetchCases();
      }
    } catch (err) {
      setError('Failed to remove attachment: ' + err.message);
      toast.error('Failed to remove attachment: ' + err.message);
    } finally {
      setUploadingCaseId(null);
    }
  };

  const handleViewAttachment = async (caseId, attachment) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!attachment.fileUrl) {
        setError('No file URL available for this attachment.');
        toast.error('No file URL available for this attachment.');
        return;
      }
      const res = await fetch(attachment.fileUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch attachment');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      setModal({
        type: 'attachment',
        data: {
          caseId,
          fileName: attachment.fileName,
          fileUrl: url,
          fileType: attachment.fileType || attachment.fileName.split('.').pop().toLowerCase(),
        },
      });
    } catch (err) {
      setError('Failed to view attachment: ' + err.message);
      toast.error('Failed to view attachment: ' + err.message);
    }
  };

  const handleStatusSubmit = async () => {
    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!status) {
        setError('Please select a status.');
        toast.error('Please select a status.');
        return;
      }
      const body = { status };
      if (status === 'Under Investigation' && investigator?.role === 'legal') {
        if (!remark.trim()) {
          setError('Rejection reason is required for disapproval.');
          toast.error('Rejection reason is required for disapproval.');
          return;
        }
        body.rejectionReason = remark.trim();
      } else if (remark.trim()) {
        body.rejectionReason = remark.trim();
      }
      const res = await fetch(`${API_BASE_URL}/api/cases/${modal.data._id}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok) {
        setModal({ type: null, data: null });
        setStatus('');
        setRemark('');
        fetchCases();
        toast.success(
          status === 'Pending Legal Approval'
            ? 'Case submitted for legal review and approval.'
            : `Case ${modal.data.caseId} status updated to ${status} successfully.`
        );
      } else {
        setError(data.message || 'Failed to update case status. You may not be authorized.');
        toast.error(data.message || 'Failed to update case status. You may not be authorized.');
      }
    } catch (err) {
      setError('Failed to update case status: ' + err.message);
      toast.error('Failed to update case status: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleServeClick = async (caseData) => {
    if (!window.confirm(`Are you sure you want to mark case ${caseData.caseId} as Served?`)) return;
    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/cases/${caseData._id}/updateCaseStatus`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'Served' }),
      });
      const data = await res.json();
      if (res.ok) {
        fetchCases();
        toast.success(`Case ${caseData.caseId} marked as Served successfully.`);
      } else {
        setError(data.message || 'Failed to mark case as Served. You may not be authorized.');
        toast.error(data.message || 'Failed to mark case as Served. You may not be authorized.');
      }
    } catch (err) {
      setError('Failed to mark case as Served: ' + err.message);
      toast.error('Failed to mark case as Served: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = async () => {
    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!newComment.trim()) {
        setError('Please enter a comment.');
        toast.error('Please enter a comment.');
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/cases/${modal.data._id}/comments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: newComment.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setNewComment('');
        toast.success('Comment added successfully.');
        fetchCases();
      } else {
        setError(data.message || 'Failed to add comment');
        toast.error(data.message || 'Failed to add comment');
      }
    } catch (err) {
      setError('Network error: ' + err.message);
      toast.error('Network error: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetOrderDate = async () => {
    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!orderDateTime || isNaN(Date.parse(orderDateTime))) {
        setError('Please enter a valid date and time.');
        toast.error('Please enter a valid date and time.');
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/cases/${modal.data._id}/set-order`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orderDateTime }),
      });
      const data = await res.json();
      if (res.ok) {
        setModal({ type: null, data: null });
        setOrderDateTime('');
        fetchCases();
        toast.success(`Order date for case ${modal.data.caseId} updated successfully.`);
      } else {
        setError(data.message || 'Failed to update order date. You may not be authorized.');
        toast.error(data.message || 'Failed to update order date. You may not be authorized.');
      }
    } catch (err) {
      setError('Failed to update order date: ' + err.message);
      toast.error('Failed to update order date: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseCase = async () => {
    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Session expired. Please log in.');
        toast.error('Session expired. Please log in.');
        setTimeout(() => navigate('/'), 2000);
        return;
      }
      if (!modeOfTrial) {
        setError('Please select a Mode of Trial.');
        toast.error('Please select a Mode of Trial.');
        return;
      }
      if (!documentType || documentType === 'Select Document Type') {
        setError('Please select a document type.');
        toast.error('Please select a document type.');
        return;
      }
      if (!documentFile) {
        setError(`Please upload the ${documentType}.`);
        toast.error(`Please upload the ${documentType}.`);
        return;
      }
      if (!validFileTypes.includes(documentFile.type) || documentFile.size > maxFileSize) {
        setError('Invalid file type or size exceeds 5MB.');
        toast.error('Invalid file type or size exceeds 5MB.');
        return;
      }
      const formData = new FormData();
      formData.append('modeOfTrial', modeOfTrial);
      formData.append('status', 'Case Closed');
      formData.append('documentType', documentType);
      formData.append(
        documentType === 'Abstract of Evidence' ? 'abstract' : 'investigativeReport',
        documentFile
      );
      const res = await fetch(`${API_BASE_URL}/api/cases/${modal.data._id}/close`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setModal({ type: null, data: null });
        setModeOfTrial('');
        setDocumentType('');
        setDocumentFile(null);
        fetchCases();
        toast.success(`Case ${modal.data.caseId} closed successfully with ${modeOfTrial} and ${documentType}.`);
      } else {
        setError(data.message || 'Failed to close case. You may not be authorized.');
        toast.error(data.message || 'Failed to close case. You may not be authorized.');
      }
    } catch (err) {
      setError('Failed to close case: ' + err.message);
      toast.error('Failed to close case: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    fetchInvestigator();
    fetchValidStatuses();
  }, [fetchInvestigator, fetchValidStatuses]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const openModal = (type, data) => {
    setModal({ type, data });
    if (type === 'setOrderDate' && data.orderDateTime) {
      setOrderDateTime(format(new Date(data.orderDateTime), "yyyy-MM-dd'T'HH:mm"));
    } else {
      setOrderDateTime('');
    }
    if (type === 'closeCase') {
      setModeOfTrial('');
      setDocumentType('');
      setDocumentFile(null);
    }
  };

  const closeModal = () => {
    if (modal.type === 'attachment' && modal.data?.fileUrl) {
      window.URL.revokeObjectURL(modal.data.fileUrl);
    }
    setModal({ type: null, data: null });
    setStatus('');
    setRemark('');
    setNewComment('');
    setOrderDateTime('');
    setModeOfTrial('');
    setDocumentType('');
    setDocumentFile(null);
    setError(null);
  };

  const renderModal = () => {
    if (!modal.type) return null;

    const getAvailableStatuses = () => {
      if (!investigator) return [];
      if (investigator.role === 'legal' && modal.data?.status === 'Pending Legal Approval') {
        return validStatuses.filter((s) => ['Under Investigation', 'Approved'].includes(s));
      }
      return validStatuses.filter((s) =>
        ['Pending', 'Under Investigation', 'Pending Legal Approval', 'Served'].includes(s)
      );
    };

    return (
      <ModalOverlay role="dialog" aria-labelledby="modal-title">
        <ModalContent type={modal.type}>
          {modal.type === 'team' && (
            <>
              <h2 id="modal-title">{modal.data.teamName}</h2>
              <p><strong>IC:</strong> {modal.data.teamIC?.name || 'N/A'}</p>
              <p><strong>Members:</strong> {(modal.data.members || []).map((m) => m.name).join(', ') || 'None'}</p>
              <ActionButton onClick={closeModal} aria-label="Close team modal">Close</ActionButton>
            </>
          )}
          {modal.type === 'status' && (
            <>
              <h3 id="modal-title">Update Case Status</h3>
              {loading.statuses ? (
                <div>Loading statuses...</div>
              ) : validStatuses.length === 0 ? (
                <div>No statuses available.</div>
              ) : (
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  style={{ marginBottom: '1rem', width: '100%', padding: '8px' }}
                  aria-label="Select case status"
                  disabled={isSubmitting}
                >
                  <option value="">-- Select Status --</option>
                  {getAvailableStatuses().map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="status-remark">
                  {status === 'Under Investigation' && investigator?.role === 'legal'
                    ? 'Rejection Reason (Required):'
                    : 'Comment (Optional):'}
                </label>
                <Textarea
                  id="status-remark"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder={
                    status === 'Under Investigation' && investigator?.role === 'legal'
                      ? 'Enter rejection reason...'
                      : 'Enter any comments or notes...'
                  }
                  aria-label="Enter status comment"
                  disabled={isSubmitting}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <ActionButton onClick={closeModal} disabled={isSubmitting} aria-label="Cancel status update">
                  Cancel
                </ActionButton>
                <ActionButton
                  onClick={handleStatusSubmit}
                  active={!isSubmitting}
                  disabled={isSubmitting}
                  aria-label="Submit status update"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit'}
                </ActionButton>
              </div>
            </>
          )}
          {modal.type === 'comments' && (
            <>
              <h3 id="modal-title">Comments for Case {modal.data.caseId}</h3>
              <CommentList>
                {modal.data.comments?.length > 0 ? (
                  modal.data.comments.map((comment, index) => {
                    const isInvalid = !comment.createdBy || !comment.createdBy.name;
                    if (isInvalid) {
                      console.warn('⚠️ [Frontend] Comment with missing createdBy name:', {
                        caseId: modal.data.caseId,
                        commentIndex: index,
                        commentText: comment.text,
                        createdBy: comment.createdBy ? comment.createdBy._id : 'null',
                      });
                    }
                    return (
                      <CommentItem key={index} isInvalid={isInvalid}>
                        <p><strong>{comment.createdBy?.name || 'Unknown'}</strong>: {comment.text}</p>
                        <p style={{ fontSize: '0.8rem', color: '#7f8c8d' }}>
                          {comment.createdAt ? format(new Date(comment.createdAt), 'MM/dd/yyyy HH:mm') : 'N/A'}
                        </p>
                      </CommentItem>
                    );
                  })
                ) : (
                  <p style={{ fontStyle: 'italic', color: '#7f8c8d' }}>No comments yet.</p>
                )}
              </CommentList>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="new-comment">Add Comment:</label>
                <Textarea
                  id="new-comment"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Enter your comment..."
                  aria-label="Enter new comment"
                  disabled={isSubmitting}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <ActionButton onClick={closeModal} disabled={isSubmitting} aria-label="Close comments modal">
                  Close
                </ActionButton>
                <ActionButton
                  onClick={handleAddComment}
                  active={!isSubmitting}
                  disabled={isSubmitting}
                  aria-label="Add comment"
                >
                  {isSubmitting ? 'Adding...' : 'Add Comment'}
                </ActionButton>
              </div>
            </>
          )}
          {modal.type === 'attachment' && (
            <>
              <h3 id="modal-title">Viewing {modal.data.fileName}</h3>
              {modal.data.fileType === 'pdf' ? (
                <iframe
                  src={modal.data.fileUrl}
                  style={{ width: '100%', height: '500px', border: 'none' }}
                  title={`View ${modal.data.fileName}`}
                />
              ) : ['doc', 'docx'].includes(modal.data.fileType) ? (
                <p>
                  Preview not available for {modal.data.fileType.toUpperCase()} files.{' '}
                  <a href={modal.data.fileUrl} download>Download</a>
                </p>
              ) : (
                <p>
                  Unsupported file type: {modal.data.fileType}.{' '}
                  <a href={modal.data.fileUrl} download>Download</a>
                </p>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
                <ActionButton onClick={closeModal} aria-label="Close attachment viewer">Close</ActionButton>
                <ActionButton as="a" href={modal.data.fileUrl} download active aria-label={`Download ${modal.data.fileName}`}>
                  Download
                </ActionButton>
              </div>
            </>
          )}
          {modal.type === 'setOrderDate' && (
            <>
              <h3 id="modal-title">Set Order Date for Case {modal.data.caseId}</h3>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="order-date">Order Date and Time:</label>
                <DateInput
                  id="order-date"
                  type="datetime-local"
                  value={orderDateTime}
                  onChange={(e) => setOrderDateTime(e.target.value)}
                  aria-label="Set order date and time"
                  disabled={isSubmitting}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <ActionButton onClick={closeModal} disabled={isSubmitting} aria-label="Cancel order date update">
                  Cancel
                </ActionButton>
                <ActionButton
                  onClick={handleSetOrderDate}
                  active={!isSubmitting}
                  disabled={isSubmitting}
                  aria-label="Submit order date update"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit'}
                </ActionButton>
              </div>
            </>
          )}
          {modal.type === 'closeCase' && (
            <>
              <h3 id="modal-title">Close Case {modal.data.caseId}</h3>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="mode-of-trial">Mode of Trial:</label>
                <select
                  id="mode-of-trial"
                  value={modeOfTrial}
                  onChange={(e) => setModeOfTrial(e.target.value)}
                  style={{ marginBottom: '1rem', width: '100%', padding: '8px' }}
                  aria-label="Select mode of trial"
                  disabled={isSubmitting}
                >
                  <option value="">-- Select Mode of Trial --</option>
                  <option value="Court Martial Trial">Court Martial Trial</option>
                  <option value="Co's Trial">Co's Trial</option>
                </select>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="document-type">
                  Document Type (Service No: {modal.data.serviceNumber}, Rank: {modal.data.rank}, Name: {modal.data.name}):
                </label>
                <select
                  id="document-type"
                  value={documentType}
                  onChange={(e) => {
                    setDocumentType(e.target.value);
                    setDocumentFile(null);
                  }}
                  style={{ marginBottom: '1rem', width: '100%', padding: '8px' }}
                  aria-label="Select document type"
                  disabled={isSubmitting}
                >
                  <option value="">-- Select Document Type --</option>
                  <option value="Abstract of Evidence">Abstract of Evidence</option>
                  <option value="Investigative Report">Investigative Report</option>
                </select>
              </div>
              {documentType && documentType !== 'Select Document Type' && (
                <div style={{ marginBottom: '1rem' }}>
                  <label htmlFor="document-file">Upload {documentType}:</label>
                  <input
                    id="document-file"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setDocumentFile(e.target.files[0])}
                    style={{ marginBottom: '1rem', width: '100%' }}
                    aria-label={`Upload ${documentType}`}
                    disabled={isSubmitting}
                  />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <ActionButton onClick={closeModal} disabled={isSubmitting} aria-label="Cancel case closure">
                  Cancel
                </ActionButton>
                <ActionButton
                  onClick={handleCloseCase}
                  active={!isSubmitting}
                  disabled={isSubmitting}
                  aria-label="Close case"
                >
                  {isSubmitting ? 'Closing...' : 'Close Case'}
                </ActionButton>
              </div>
            </>
          )}
        </ModalContent>
      </ModalOverlay>
    );
  };

  return (
    <Frame>
      <Container>
        <TopBar>
          <div>
            <Header>Investigator Dashboard</Header>
            {investigator?.name && <SubHeader>Welcome, {investigator.name}</SubHeader>}
          </div>
          <LogoutButton onClick={logout} aria-label="Log out">Logout</LogoutButton>
        </TopBar>

        <ViewTabs view={view} setView={setView} count={cases.length} />

        {error && (
          <Error role="alert" tabIndex={0}>{error}</Error>
        )}

        {loading.investigator || loading.cases ? (
          <Loading>Loading...</Loading>
        ) : cases.length === 0 ? (
          <Empty>No cases available.</Empty>
        ) : (
          <CaseTable
            cases={cases}
            view={view}
            onTeamClick={(team) => openModal('team', team)}
            onUpdateClick={(c) => openModal('status', c)}
            onCommentsClick={(c) => openModal('comments', c)}
            onUploadAttachments={handleUploadAttachments}
            onRemoveAttachment={handleRemoveAttachment}
            onViewAttachment={handleViewAttachment}
            onServeClick={handleServeClick}
            onSetOrderDate={(c) => openModal('setOrderDate', c)}
            onCloseCase={(c) => openModal('closeCase', c)}
            uploadingCaseId={uploadingCaseId}
            investigator={investigator}
          />
        )}

        {renderModal()}
      </Container>
    </Frame>
  );
};

export default InvestigatorDashboard;