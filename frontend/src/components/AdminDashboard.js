import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'react-toastify';
import socket from '../socket';
import logo from './images/logo.png';
import '../App.css'; // Make sure this path is correct

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB to match backend

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    newIncidents: 0,
    totalIncidents: 0,
    completedIncidents: 0,
    underInvestigation: 0,
    teamOnTheWay: 0,
    pendingIncidents: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isReportDropdownOpen, setIsReportDropdownOpen] = useState(false);
  const [isEstablishmentDropdownOpen, setIsEstablishmentDropdownOpen] = useState(false);
  const [showQrCode, setShowQrCode] = useState(false);
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [showManageInvestigatorsModal, setShowManageInvestigatorsModal] = useState(false);
  const [showSearchFormModal, setShowSearchFormModal] = useState(false);
  const [showSearchResultsModal, setShowSearchResultsModal] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [selectedCase, setSelectedCase] = useState(null);
  const [investigators, setInvestigators] = useState([]);
  const [teams, setTeams] = useState([]);
  const [formData, setFormData] = useState({
    teamName: '',
    teamIC: '',
    members: [],
  });
  const [formErrors, setFormErrors] = useState({});
  const [searchCriteria, setSearchCriteria] = useState({
    type: 'Date',
    startDate: '',
    endDate: '',
    value: '',
  });
  const [cases, setCases] = useState([]);
  const [casesLoading, setCasesLoading] = useState(false);
  const [socketConnected, setSocketConnected] = useState(socket.connected);

  const googleFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSeMOrk3gG8bhBGbhMZrb_shSKh9MCC1HbkkIAeE1OagTqOpew/viewform";

  // --- Data Fetching and Socket Setup ---
  const fetchCasesByCriteria = useCallback(async () => {
    const { type, startDate, endDate, value } = searchCriteria;
    let url = '';
    if (type === 'Date') {
      if (!startDate || !endDate) {
        toast.error('Please select both start and end dates.');
        return;
      }
      if (new Date(startDate) > new Date(endDate)) {
        toast.error('Start date cannot be later than end date.');
        return;
      }
      url = `http://localhost:5000/api/cases/range?start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`;
    } else if (type === 'Offence') {
      if (!value.trim()) {
        toast.error('Please enter an offence to search.');
        return;
      }
      url = `http://localhost:5000/api/cases/search?offence=${encodeURIComponent(value)}`;
    }

    try {
      setCasesLoading(true);
      const token = localStorage.getItem('token');
      if (!token) throw new Error('No authentication token found. Please log in.');

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        let errorMessage = `Failed to fetch cases: ${response.status} ${response.statusText}`;
        if (response.status === 401) {
          localStorage.removeItem('token');
          navigate('/', { state: { openLoginModal: true } });
          errorMessage = 'Session expired. Please log in again.';
        } else {
          const text = await response.text();
          try {
            const errorData = JSON.parse(text);
            errorMessage = errorData.error || errorMessage;
          } catch (e) {
            errorMessage = `Unexpected response: ${text.slice(0, 100)}...`;
          }
        }
        throw new Error(errorMessage);
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        throw new Error(`Expected JSON, received ${contentType || 'unknown content type'}: ${text.slice(0, 100)}...`);
      }

      const data = await response.json();
      setCases(data);
      setShowSearchResultsModal(true);
      toast.success(`Found ${data.length} case(s) for the selected criteria.`);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setCasesLoading(false);
    }
  }, [navigate, searchCriteria]);

  const fetchTeams = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/teams', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch teams');
      const data = await response.json();
      setTeams(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAssignTeam = async (caseId, teamId, taskingLetterFile = null) => {
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('investigationTeam', teamId);
      formData.append('status', 'Under Investigation');
      if (taskingLetterFile) {
        if (taskingLetterFile.size > MAX_FILE_SIZE) {
          throw new Error('Tasking letter file size exceeds 5MB limit.');
        }
        if (taskingLetterFile.type !== 'application/pdf') {
          throw new Error('Tasking letter must be a PDF file.');
        }
        formData.append('taskingLetter', taskingLetterFile);
      }

      const response = await fetch(`http://localhost:5000/api/cases/${caseId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Failed to assign team: ${errorData.message || await response.text()}`);
      }

      const updatedCase = await response.json();
      setCases((prev) =>
        prev.map((c) =>
          c._id === caseId
            ? {
                ...c,
                investigationTeam: updatedCase.case.investigationTeam,
                status: updatedCase.case.status,
                taskingLetter: updatedCase.case.taskingLetter,
              }
            : c
        )
      );
      toast.success('Team assigned successfully');
      if (socketConnected) {
        socket.emit('caseUpdated');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/cases/stats', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          if (response.status === 401) {
            localStorage.removeItem('token');
            navigate('/', { state: { openLoginModal: true } });
            return;
          }
          throw new Error('Failed to fetch statistics');
        }
        const data = await response.json();
        setStats(data);
      } catch (err) {
        setError(err.message);
        toast.error(err.message);
      }
    };

    const fetchInvestigators = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/investigators', {
          headers: { Authorization: `Bearer ${token}` },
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
      } catch (err) {
        setError(err.message);
        toast.error(err.message);
      }
    };

    const initializeData = async () => {
      setLoading(true);
      await Promise.all([fetchStats(), fetchInvestigators(), fetchTeams()]);
      setLoading(false);
    };

    initializeData();

    // Socket events
    const handleConnect = () => {
      setSocketConnected(true);
      setError((prev) => (prev?.includes('Socket.IO') ? null : prev));
      toast.success('Real-time updates enabled');
    };

    const handleConnectError = (error) => {
      setSocketConnected(false);
      setError('Real-time updates unavailable.');
      toast.error('Real-time updates failed');
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
      toast.warn('Real-time updates disconnected');
    };

    const handleCaseUpdated = () => {
      fetchStats();
      if (showSearchResultsModal) fetchCasesByCriteria();
      toast.info('Case data updated');
    };

    socket.on('connect', handleConnect);
    socket.on('connect_error', handleConnectError);
    socket.on('disconnect', handleDisconnect);
    socket.on('caseUpdated', handleCaseUpdated);
    socket.emit('ping');

    return () => {
      socket.off('connect', handleConnect);
      socket.off('connect_error', handleConnectError);
      socket.off('disconnect', handleDisconnect);
      socket.off('caseUpdated', handleCaseUpdated);
    };
  }, [navigate, showSearchResultsModal, fetchCasesByCriteria]);

  // --- Handlers and Helpers ---
  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/', { state: { openLoginModal: true } });
    toast.info('Logged out successfully');
  };

  const navigateTo = (path) => {
    navigate(path);
    setIsDropdownOpen(false);
    setIsReportDropdownOpen(false);
    setIsEstablishmentDropdownOpen(false);
  };

  const toggleDropdown = () => setIsDropdownOpen((prev) => !prev);
  const toggleReportDropdown = () => setIsReportDropdownOpen((prev) => !prev);
  const toggleEstablishmentDropdown = () => setIsEstablishmentDropdownOpen((prev) => !prev);

  const openQrCodeModal = () => {
    setShowQrCode(true);
    setIsDropdownOpen(false);
  };
  const closeQrCodeModal = () => setShowQrCode(false);

  const openCreateTeamModal = () => {
    setShowCreateTeamModal(true);
    setIsDropdownOpen(false);
  };
  const closeCreateTeamModal = () => {
    setShowCreateTeamModal(false);
    setFormData({ teamName: '', teamIC: '', members: [] });
    setFormErrors({});
  };

  const openManageInvestigatorsModal = () => {
    setShowManageInvestigatorsModal(true);
    setIsDropdownOpen(false);
  };
  const closeManageInvestigatorsModal = () => setShowManageInvestigatorsModal(false);

  const openCommentsModal = (caseItem) => {
    setSelectedCase(caseItem);
    setShowCommentsModal(true);
  };
  const closeCommentsModal = () => {
    setShowCommentsModal(false);
    setSelectedCase(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleMembersChange = (e) => {
    const selectedOptions = Array.from(e.target.selectedOptions).map((option) => option.value);
    if (selectedOptions.length > 5) {
      setFormErrors((prev) => ({ ...prev, members: 'Maximum 5 members allowed.' }));
      toast.error('Maximum 5 members allowed.');
      return;
    }
    setFormData((prev) => ({ ...prev, members: selectedOptions }));
    setFormErrors((prev) => ({ ...prev, members: '' }));
  };

  const handleRemoveMember = (serviceNumber) => {
    setFormData((prev) => ({
      ...prev,
      members: prev.members.filter((member) => member !== serviceNumber),
    }));
    setFormErrors((prev) => ({ ...prev, members: '' }));
    toast.info('Member removed from team');
  };

  const handleDeleteInvestigator = async (id) => {
    if (!window.confirm(`Are you sure you want to delete investigator with ID ${id}?`)) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/investigators/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to delete investigator');
      setInvestigators((prev) => prev.filter((inv) => inv._id !== id));
      toast.success('Investigator deleted successfully');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.teamName.trim()) errors.teamName = 'Team Name is required.';
    if (!formData.teamIC) errors.teamIC = 'Please select a Team IC.';
    if (formData.members.length < 2) errors.members = 'Select at least two members.';
    if (formData.members.length > 5) errors.members = 'Maximum 5 members allowed.';
    if (formData.members.includes(formData.teamIC)) errors.members = 'Team IC cannot be a member.';
    return errors;
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      toast.error('Please fix form errors.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData),
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to create team');
      closeCreateTeamModal();
      fetchTeams();
      toast.success('Team created successfully');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const handleSearchChange = (e) => {
    const { name, value } = e.target;
    setSearchCriteria((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'type' ? { startDate: '', endDate: '', value: '' } : {}),
    }));
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    await fetchCasesByCriteria();
    setShowSearchFormModal(false);
  };

  const handlePrint = () => {
    const title = searchCriteria.type === 'Date'
      ? `Case Reports (Date Range: ${new Date(searchCriteria.startDate).toLocaleDateString()} - ${new Date(searchCriteria.endDate).toLocaleDateString()})`
      : `Case Reports (Offence: ${searchCriteria.value})`;
    const printContent = `
      <html>
        <head><title>Case Reports</title><style>body { font-family: Arial; } table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #ddd; padding: 8px; } th { background: #f2f2f2; }</style></head>
        <body><h1>${title}</h1><table><thead><tr><th>Case ID</th><th>Tasking Date</th><th>Service Number</th><th>Name</th><th>Unit</th><th>Offence</th><th>Status</th><th>Team</th></tr></thead><tbody>${cases.map((caseItem) => `<tr><td>${caseItem.caseId || 'N/A'}</td><td>${caseItem.taskingDate ? new Date(caseItem.taskingDate).toLocaleDateString() : 'N/A'}</td><td>${caseItem.serviceNumber || 'N/A'}</td><td>${caseItem.name || 'N/A'}</td><td>${caseItem.unit || 'N/A'}</td><td>${caseItem.offence || 'N/A'}</td><td>${caseItem.status || 'N/A'}</td><td>${caseItem.investigationTeam?.teamName || 'N/A'}</td></tr>`).join('')}</tbody></table></body></html>`;
    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
    toast.info('Printing case reports');
  };

  const closeSearchResultsModal = () => {
    setShowSearchResultsModal(false);
    setCases([]);
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  const selectedIC = investigators.find((inv) => inv.serviceNumber === formData.teamIC);

  // --- Render ---
  return (
    <div className="dashboard-root"> {/* Changed to dashboard-root for overall layout */}
      {/* Header at the very top, full width as per your 'X' mark */}
      <header className="admin-header">
        <img src={logo} alt="Logo" className="header-logo" />
        <h1 className="header-title">Admin Dashboard</h1>
        <button className="admin-logout" onClick={handleLogout}>Logout</button>
      </header>

      {/* Main layout: sidebar + content area */}
      <div className="dashboard-body">
        {/* Sidebar */}
        <aside className="sidebar">
          <h2>OIRS | ADMIN</h2>
          <ul>
            <li className="active">Admin Dashboard</li>
            <li className="dropdown">
              <div onClick={toggleDropdown} className="clickable">
                Investigation Teams <span className="dropdown-arrow">{isDropdownOpen ? '▲' : '▼'}</span>
              </div>
              {isDropdownOpen && (
                <ul className="dropdown-menu">
                  <li onClick={() => navigateTo('/investigators')}>View Investigators</li>
                  <li onClick={openQrCodeModal}>Add via QR Code</li>
                  <li onClick={openCreateTeamModal}>Create Team</li>
                  <li onClick={() => navigateTo('/teams')}>Teams</li>
                  <li onClick={openManageInvestigatorsModal}>Manage Investigators</li>
                </ul>
              )}
            </li>
            <li className="dropdown">
              <div onClick={toggleEstablishmentDropdown} className="clickable">
                Establishment <span className="dropdown-arrow">{isEstablishmentDropdownOpen ? '▲' : '▼'}</span>
              </div>
              {isEstablishmentDropdownOpen && (
                <ul className="dropdown-menu">
                  <li onClick={() => navigateTo('/personnel')}>Personnel</li>
                  <li onClick={() => navigateTo('/duties')}>Duties</li>
                </ul>
              )}
            </li>
            <li className="dropdown">
              <div onClick={toggleReportDropdown} className="clickable">
                Reports <span className="dropdown-arrow">{isReportDropdownOpen ? '▲' : '▼'}</span>
              </div>
              {isReportDropdownOpen && (
                <ul className="dropdown-menu">
                  <li onClick={() => setShowSearchFormModal(true)}>Search by Date or Offence</li>
                  <li onClick={() => navigateTo('/reports/graphs')}>Graphs</li>
                </ul>
              )}
            </li>
            <li>Manage Website</li>
          </ul>
        </aside>

        {/* Main Content Area */}
        <main className="main-content">
          {/* Stats Grid */}
          <section className="stats-grid">
            <div className="stat-card new-incidents clickable" onClick={() => navigateTo('/case-status?filter=new')}>
              <h3>NEW INCIDENT REQUESTS</h3>
              <p>{stats.newIncidents}</p>
            </div>
            <div className="stat-card total-incidents clickable" onClick={() => navigateTo('/cases')}>
              <h3>TOTAL INCIDENTS REPORTED</h3>
              <p>{stats.totalIncidents}</p>
            </div>
            <div className="stat-card completed-incidents clickable" onClick={() => navigateTo('/case-status?filter=closed')}>
              <h3>INVESTIGATIONS COMPLETED</h3>
              <p>{stats.completedIncidents}</p>
            </div>
            <div className="stat-card under-investigation clickable" onClick={() => navigateTo('/case-status?filter=under-investigation')}>
              <h3>INVESTIGATION IN PROGRESS</h3>
              <p>{stats.underInvestigation}</p>
            </div>
            <div className="stat-card pending-Legal-Approval clickable" onClick={() => navigateTo('/case-status?filter=pendingLegalApproval')}>
              <h3>PENDING LEGAL APPROVAL</h3>
              <p>{stats.pendingLegalApproval}</p>
            </div>
            <div className="stat-card pending-incidents clickable" onClick={() => navigateTo('/case-status?filter=pending')}>
              <h3>PENDING INCIDENTS</h3>
              <p>{stats.pendingIncidents}</p>
            </div>
            <div className="stat-card served clickable" onClick={() => navigateTo('/case-status?filter=served')}>
              <h3>SERVED</h3>
              <p>{stats.served}</p>
            </div>
            <div className="stat-card Approved clickable" onClick={() => navigateTo('/case-status?filter=approved')}>
              <h3> Approved</h3>
              <p>{stats.approved}</p>
              </div>
          </section>

          {/* Modals - These will overlay the entire page when active */}
          {showSearchFormModal && (
            <div className="modal-overlay">
              <div className="modal-content">
                <button className="close-button" onClick={() => setShowSearchFormModal(false)}>×</button>
                <h2>Search Cases by Date or Offence</h2>
                <form onSubmit={handleSearchSubmit}>
                  <div className="form-group">
                    <label>Search By:</label>
                    <select name="type" value={searchCriteria.type} onChange={handleSearchChange}>
                      <option value="Date">Date Range</option>
                      <option value="Offence">Offence</option>
                    </select>
                  </div>
                  {searchCriteria.type === 'Date' ? (
                    <>
                      <div className="form-group">
                        <label>Start Date:</label>
                        <input type="date" name="startDate" value={searchCriteria.startDate} onChange={handleSearchChange} required max={new Date().toISOString().split('T')[0]} />
                      </div>
                      <div className="form-group">
                        <label>End Date:</label>
                        <input type="date" name="endDate" value={searchCriteria.endDate} onChange={handleSearchChange} required max={new Date().toISOString().split('T')[0]} />
                      </div>
                    </>
                  ) : (
                    <div className="form-group">
                      <label>Enter Offence:</label>
                      <input type="text" name="value" value={searchCriteria.value} onChange={handleSearchChange} required placeholder="Enter offence..." />
                    </div>
                  )}
                  <button type="submit" className="submit-button" disabled={casesLoading}>
                    {casesLoading ? 'Searching...' : 'Search'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {showSearchResultsModal && (
            <div className="modal-overlay">
              <div className="modal-content large-modal"> {/* Added large-modal class for styling */}
                <button className="close-button" onClick={closeSearchResultsModal}>×</button>
                <h2>
                  Cases (Search by {searchCriteria.type}: {searchCriteria.type === 'Date' ? `${new Date(searchCriteria.startDate).toLocaleDateString()} - ${new Date(searchCriteria.endDate).toLocaleDateString()}` : searchCriteria.value})
                </h2>
                {casesLoading ? (
                  <div className="loading">Loading cases...</div>
                ) : cases.length === 0 ? (
                  <p>No cases found for the selected criteria.</p>
                ) : (
                  <div className="cases-table-container">
                    <table className="cases-table">
                      <thead>
                        <tr>
                          {['Case ID', 'Tasking Date', 'Service Number', 'Name', 'Unit', 'Offence', 'Status', 'Team', 'Actions'].map((header) => (
                            <th key={header}>{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cases.map((caseItem) => (
                          <tr key={caseItem._id}>
                            <td>{caseItem.caseId || 'N/A'}</td>
                            <td>{caseItem.taskingDate ? new Date(caseItem.taskingDate).toLocaleDateString() : 'N/A'}</td>
                            <td>{caseItem.serviceNumber || 'N/A'}</td>
                            <td>{caseItem.name || 'N/A'}</td>
                            <td>{caseItem.unit || 'N/A'}</td>
                            <td>{caseItem.offence || 'N/A'}</td>
                            <td>{caseItem.status || 'N/A'}</td>
                            <td>{caseItem.investigationTeam?.teamName || 'N/A'}</td>
                            <td>
                              <select
                                value={caseItem.investigationTeam?._id || ''}
                                onChange={(e) => handleAssignTeam(caseItem._id, e.target.value)}
                                className="select-team"
                              >
                                <option value="">Select Team</option>
                                {teams.map((team) => (
                                  <option key={team._id} value={team._id}>{team.teamName}</option>
                                ))}
                              </select>
                              <button onClick={() => openCommentsModal(caseItem)} className="action-button">View Comments</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <button className="print-button" onClick={handlePrint}>Print</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {showCommentsModal && selectedCase && (
            <div className="modal-overlay">
              <div className="modal-content">
                <button className="close-button" onClick={closeCommentsModal}>×</button>
                <h2>Comments for Case {selectedCase.caseId}</h2>
                <div>
                  {selectedCase.comments?.length > 0 ? (
                    selectedCase.comments.map((comment, index) => (
                      <div key={index} className="comment-item">
                        <p><strong>Comment:</strong> {comment.remark || 'N/A'}</p>
                        <p><strong>By:</strong> {comment.createdBy?.name || 'Unknown'}</p>
                        <p><strong>Date:</strong> {comment.createdAt ? new Date(comment.createdAt).toLocaleString() : 'N/A'}</p>
                      </div>
                    ))
                  ) : (
                    <p>No comments available for this case.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {showQrCode && (
            <div className="modal-overlay">
              <div className="modal-content">
                <button className="close-button" onClick={closeQrCodeModal}>×</button>
                <div className="modal-header">
                  <img src={logo} alt="Logo" className="modal-logo" />
                  <h3>Add Investigator via QR Code</h3>
                </div>
                <p>Scan the QR code to fill out investigator details.</p>
                <div className="qr-code-container">
                  <QRCodeCanvas value={googleFormUrl} size={200} bgColor="#ffffff" fgColor="#000000" level="H" includeMargin={true} />
                </div>
                <p className="qr-instructions">Ensure your device is signed into a Google account.</p>
              </div>
            </div>
          )}

          {showCreateTeamModal && (
            <div className="modal-overlay create-team-modal">
              <div className="modal-content">
                <button className="close-button" onClick={closeCreateTeamModal}>×</button>
                <div className="modal-header">
                  <img src={logo} alt="Logo" className="modal-logo" />
                  <h3>Create Team</h3>
                </div>
                <form onSubmit={handleCreateTeam}>
                  <div className="form-group">
                    <label>Team Name</label>
                    <input type="text" name="teamName" value={formData.teamName} onChange={handleInputChange} required />
                    {formErrors.teamName && <span className="error-text">{formErrors.teamName}</span>}
                  </div>
                  <div className="form-group">
                    <label>Team IC</label>
                    <select name="teamIC" value={formData.teamIC} onChange={handleInputChange} required>
                      <option value="">Select Team IC</option>
                      {investigators.map((inv) => (
                        <option key={inv._id} value={inv.serviceNumber}>{inv.name} ({inv.serviceNumber})</option>
                      ))}
                    </select>
                    {formErrors.teamIC && <span className="error-text">{formErrors.teamIC}</span>}
                  </div>
                  {selectedIC && (
                    <>
                      <div className="form-group">
                        <label>Email</label>
                        <input type="text" value={selectedIC.email || 'N/A'} disabled />
                      </div>
                      <div className="form-group">
                        <label>Service Number</label>
                        <input type="text" value={selectedIC.serviceNumber || 'N/A'} disabled />
                      </div>
                      <div className="form-group">
                        <label>Rank</label>
                        <input type="text" value={selectedIC.rank || 'N/A'} disabled />
                      </div>
                      <div className="form-group">
                        <label>Name</label>
                        <input type="text" value={selectedIC.name || 'N/A'} disabled />
                      </div>
                      <div className="form-group">
                        <label>Trade</label>
                        <input type="text" value={selectedIC.trade || 'N/A'} disabled />
                      </div>
                    </>
                  )}
                  <div className="form-group">
                    <label>Members (Select 2-5, hold Ctrl/Cmd for multiple)</label>
                    <select multiple value={formData.members} onChange={handleMembersChange} required size="5">
                      {investigators.filter((inv) => inv.serviceNumber !== formData.teamIC).map((inv) => (
                        <option key={inv._id} value={inv.serviceNumber}>{inv.name} ({inv.serviceNumber})</option>
                      ))}
                    </select>
                    {formErrors.members && <span className="error-text">{formErrors.members}</span>}
                  </div>
                  {formData.members.length > 0 && (
                    <div className="selected-members">
                      <h4>Selected Members ({formData.members.length}/5):</h4>
                      {formData.members.map((serviceNumber) => {
                        const member = investigators.find((inv) => inv.serviceNumber === serviceNumber);
                        return (
                          <div key={serviceNumber} className="member-details">
                            <p><strong>Name:</strong> {member?.name || 'N/A'}</p>
                            <p><strong>Email:</strong> {member?.email || 'N/A'}</p>
                            <p><strong>Service Number:</strong> {member?.serviceNumber || 'N/A'}</p>
                            <p><strong>Rank:</strong> {member?.rank || 'N/A'}</p>
                            <p><strong>Trade:</strong> {member?.trade || 'N/A'}</p>
                            <button type="button" className="remove-member-button" onClick={() => handleRemoveMember(serviceNumber)}>Remove</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <button type="submit" className="submit-button">Create Team</button>
                </form>
              </div>
            </div>
          )}

          {showManageInvestigatorsModal && (
            <div className="modal-overlay manage-investigators-modal">
              <div className="modal-content">
                <button className="close-button" onClick={closeManageInvestigatorsModal}>×</button>
                <div className="modal-header">
                  <img src={logo} alt="Logo" className="modal-logo" />
                  <h3>Manage Investigators</h3>
                </div>
                {investigators.length === 0 ? (
                  <p>No investigators found.</p>
                ) : (
                  <div className="investigators-list">
                    {investigators.map((inv) => (
                      <div key={inv._id} className="investigator-item">
                        <div className="investigator-details">
                          <p><strong>Name:</strong> {inv.name || 'N/A'}</p>
                          <p><strong>Email:</strong> {inv.email || 'N/A'}</p>
                          <p><strong>Service Number:</strong> {inv.serviceNumber || 'N/A'}</p>
                          <p><strong>Rank:</strong> {inv.rank || 'N/A'}</p>
                          <p><strong>Trade:</strong> {inv.trade || 'N/A'}</p>
                        </div>
                        <button className="delete-investigator-button" onClick={() => handleDeleteInvestigator(inv._id)}>Delete</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
