import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import socket from "../socket";
import logo from "./images/logo.png";
import "../App.css";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const CasesList = () => {
  const navigate = useNavigate();
  const [cases, setCases] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assignModal, setAssignModal] = useState({ open: false, caseId: null });
  const [selectedTeam, setSelectedTeam] = useState("");
  const [taskingLetter, setTaskingLetter] = useState(null);
  const [socketConnected, setSocketConnected] = useState(socket.connected);
  const [attachmentModal, setAttachmentModal] = useState({
    open: false,
    fileUrl: null,
    fileType: null,
    fileName: null,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [offenceFilter, setOffenceFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");

  const fetchCases = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:5000/api/cases", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("token");
          navigate("/", { state: { openLoginModal: true } });
          return;
        }
        throw new Error("Failed to fetch cases");
      }

      const data = await response.json();
      console.log("[10:03 PM EAT, 2025-08-07] Fetched cases:", data);
      setCases(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const fetchTeams = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:5000/api/teams", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Failed to fetch teams");

      const data = await response.json();
      setTeams(data);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchCases(), fetchTeams()]);
      setLoading(false);
    };

    loadData();

    const handleConnect = () => {
      console.log("[10:03 PM EAT, 2025-08-07] Socket.IO connected:", socket.id);
      setSocketConnected(true);
      setError((prev) => (prev?.includes("Socket.IO") ? null : prev));
    };

    const handleConnectError = (error) => {
      console.error("[10:03 PM EAT, 2025-08-07] Socket.IO connection error:", error.message);
      setSocketConnected(false);
      setError("Real-time updates unavailable. Functionality may be limited.");
    };

    const handleDisconnect = (reason) => {
      console.log("[10:03 PM EAT, 2025-08-07] Socket.IO disconnected:", reason);
      setSocketConnected(false);
    };

    const handleCaseUpdated = () => {
      console.log("[10:03 PM EAT, 2025-08-07] Received caseUpdated event");
      fetchCases();
    };

    socket.on("connect", handleConnect);
    socket.on("connect_error", handleConnectError);
    socket.on("disconnect", handleDisconnect);
    socket.on("caseUpdated", handleCaseUpdated);
    socket.emit("ping");

    return () => {
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
      socket.off("disconnect", handleDisconnect);
      socket.off("caseUpdated", handleCaseUpdated);
    };
  }, [navigate]);

  const openAssignModal = (caseId) => {
    setAssignModal({ open: true, caseId });
    setSelectedTeam("");
    setTaskingLetter(null);
    setError(null);
  };

  const closeAssignModal = () => {
    setAssignModal({ open: false, caseId: null });
    setSelectedTeam("");
    setTaskingLetter(null);
    setError(null);
  };

  const openAttachmentModal = (fileUrl, fileType, fileName) => {
    console.log("[10:03 PM EAT, 2025-08-07] Opening attachment:", { fileUrl, fileType, fileName });
    setAttachmentModal({ open: true, fileUrl, fileType, fileName });
  };

  const closeAttachmentModal = () => {
    setAttachmentModal({ open: false, fileUrl: null, fileType: null, fileName: null });
  };

  const handleTaskingFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.type !== "application/pdf") {
        setError("Only PDF files are allowed.");
        setTaskingLetter(null);
      } else if (file.size > MAX_FILE_SIZE) {
        setError("File size exceeds 2MB limit.");
        setTaskingLetter(null);
      } else {
        setError(null);
        setTaskingLetter(file);
      }
    }
  };

  const handleAssignTeam = async (e) => {
    e.preventDefault();

    if (!selectedTeam || !taskingLetter) {
      setError("Select a team and attach a valid tasking letter.");
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("investigationTeam", selectedTeam);
      formData.append("status", "Under Investigation");
      formData.append("taskingLetter", taskingLetter);

      const response = await fetch(
        `http://localhost:5000/api/cases/${assignModal.caseId}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      if (!response.ok) throw new Error("Failed to assign team");

      await fetchCases();
      closeAssignModal();
      alert("Team assigned successfully!");
      if (socketConnected) {
        socket.emit("caseUpdated");
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const downloadTaskingLetter = async (caseId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/cases/${caseId}/tasking-letter`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch tasking letter");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TaskingLetter_${caseId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error && !assignModal.open)
    return <div className="error">Error: {error}</div>;

  return (
    <div className="cases-list-page">
      <header className="form-header">
        <img src={logo} alt="Logo" className="logo" />
        <h1>All Reported Incidents</h1>
      </header>

      <div
        className="filters"
        style={{ display: "flex", gap: "1rem", margin: "1rem 0", flexWrap: "wrap" }}
      >
        <label>
          Status:
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All</option>
            <option value="New">New</option>
            <option value="Under Investigation">Under Investigation</option>
            <option value="Closed">Closed</option>
          </select>
        </label>

        <label>
          Offence:
          <input
            type="text"
            value={offenceFilter}
            onChange={(e) => setOffenceFilter(e.target.value)}
            placeholder="Search offence..."
          />
        </label>

        <label>
          Unit:
          <input
            type="text"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            placeholder="Search unit..."
          />
        </label>

        <label>
          Start Date:
          <input
            type="date"
            value={startDateFilter}
            onChange={(e) => setStartDateFilter(e.target.value)}
            placeholder="Select start date..."
          />
        </label>

        <label>
          End Date:
          <input
            type="date"
            value={endDateFilter}
            onChange={(e) => setEndDateFilter(e.target.value)}
            placeholder="Select end date..."
          />
        </label>

        <button
          onClick={() => window.print()}
          style={{
            padding: "0.5rem 1rem",
            background: "#007bff",
            color: "white",
            border: "none",
            borderRadius: "4px",
          }}
        >
          Print Table
        </button>
      </div>

      <main>
        {cases.length === 0 ? (
          <p>No cases found.</p>
        ) : (
          <table className="cases-table">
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
                <th>Assigned Team</th>
                <th>Status</th>
                <th>Tasking Letter</th>
                <th>Attachments</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {cases
                .filter(
                  (c) =>
                    (statusFilter === "" || c.status === statusFilter) &&
                    (offenceFilter === "" ||
                      c.offence.toLowerCase().includes(offenceFilter.toLowerCase())) &&
                    (unitFilter === "" ||
                      c.unit.toLowerCase().includes(unitFilter.toLowerCase())) &&
                    (startDateFilter === "" ||
                      new Date(c.taskingDate) >= new Date(startDateFilter)) &&
                    (endDateFilter === "" ||
                      new Date(c.taskingDate) <= new Date(endDateFilter))
                )
                .map((c) => (
                  <tr key={c._id}>
                    <td>{c.caseId}</td>
                    <td>
                      {new Date(c.taskingDate).toLocaleDateString("en-US", {
                        timeZone: "Africa/Nairobi",
                      })}
                    </td>
                    <td>{c.serviceNumber}</td>
                    <td>{c.rank || "N/A"}</td>
                    <td>{c.name}</td>
                    <td>{c.unit}</td>
                    <td>{c.offence}</td>
                    <td>{c.description}</td>
                    <td>{c.investigationTeam?.teamName || "Not Assigned"}</td>
                    <td>{c.status}</td>
                    <td>
                      {c.taskingLetter ? (
                        <button onClick={() => downloadTaskingLetter(c._id)}>
                          Download
                        </button>
                      ) : (
                        "N/A"
                      )}
                    </td>
                    <td>
                      {c.attachments && c.attachments.length > 0 ? (
                        <ul>
                          {c.attachments.map((attachment, index) => (
                            <li key={index}>
                              <button
                                onClick={() =>
                                  openAttachmentModal(
                                    attachment.fileUrl,
                                    attachment.fileType,
                                    attachment.fileName
                                  )
                                }
                              >
                                View {attachment.fileName} ({attachment.fileType})
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "No attachments"
                      )}
                    </td>
                    <td>
                      <button
                        className="assign-button"
                        onClick={() => openAssignModal(c._id)}
                        disabled={c.status !== "New"}
                      >
                        Assign
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </main>

      {assignModal.open && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="close-button" onClick={closeAssignModal}>
              ×
            </button>
            <div className="modal-header">
              <img src={logo} alt="Logo" className="modal-logo" />
              <h3>Assign Team to Case</h3>
            </div>
            <form onSubmit={handleAssignTeam} encType="multipart/form-data">
              <div className="form-group">
                <label>Select Team</label>
                <select
                  value={selectedTeam}
                  onChange={(e) => setSelectedTeam(e.target.value)}
                  required
                >
                  <option value="">-- Select a Team --</option>
                  {teams.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.teamName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Upload Tasking Letter (PDF only, max 2MB)</label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleTaskingFileChange}
                />
                {taskingLetter && (
                  <div>
                    <p>Attached: {taskingLetter.name}</p>
                    <button
                      type="button"
                      onClick={() => setTaskingLetter(null)}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {error && <p className="error-message">{error}</p>}
              <button type="submit" className="submit-button">
                Assign Team
              </button>
            </form>
          </div>
        </div>
      )}

      {attachmentModal.open && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ width: "80%", maxWidth: "800px" }}>
            <button className="close-button" onClick={closeAttachmentModal}>
              ×
            </button>
            <div className="modal-header">
              <h3>Viewing {attachmentModal.fileName}</h3>
            </div>
            <div
              className="attachment-viewer"
              style={{ height: "500px", overflow: "auto" }}
            >
              {attachmentModal.fileType === "pdf" ? (
                <iframe
                  src={attachmentModal.fileUrl}
                  title={attachmentModal.fileName}
                  style={{ width: "100%", height: "100%", border: "none" }}
                />
              ) : ["jpg", "jpeg", "png"].includes(attachmentModal.fileType) ? (
                <img
                  src={attachmentModal.fileUrl}
                  alt={attachmentModal.fileName}
                  style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                />
              ) : (
                <p>
                  File type ({attachmentModal.fileType}) not supported for inline viewing.{" "}
                  <a
                    href={attachmentModal.fileUrl}
                    download={attachmentModal.fileName}
                  >
                    Download {attachmentModal.fileName}
                  </a>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CasesList;