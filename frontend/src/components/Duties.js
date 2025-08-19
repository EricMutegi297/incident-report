import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { format, addDays } from 'date-fns';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

const DutyRoster = () => {
  const [personnel, setPersonnel] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [currentDuties, setCurrentDuties] = useState([]);
  const [allDuties, setAllDuties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize assignments with today
  useEffect(() => {
    setAssignments([
      {
        nairobiDate: format(new Date(), 'yyyy-MM-dd'),
        assignments: [
          { rank: 'Sgt', serviceNumber: '', shift: 'DutyRoom' },
          { rank: 'Cpl', serviceNumber: '', shift: 'DutyRoom' },
          { rank: 'Spte', serviceNumber: '', shift: 'DutyRoom' },
        ],
      },
    ]);
  }, []);

  // Fetch personnel, current duties, and all duties on mount
  useEffect(() => {
    setIsLoading(true);
    axios
      .get('/api/personnel', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      .then(res => {
        setPersonnel(res.data);
        setIsLoading(false);
      })
      .catch(err => {
        setError(err.response?.data?.error || 'Failed to load personnel');
        setIsLoading(false);
      });

    fetchCurrentDuty();
    fetchAllDuties();
  }, []);

  // Fetch currently on duty personnel
  const fetchCurrentDuty = () => {
    axios
      .get('/api/duties/current', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      .then(res => {
        setCurrentDuties(res.data);
        setError(null);
      })
      .catch(err => {
        const errorMsg =
          err.response?.status === 404
            ? 'Current duties endpoint not found. Ensure backend is running at http://localhost:5000/api/duties/current.'
            : err.response?.data?.error || 'Failed to load current duties';
        setError(errorMsg);
        console.error('Error fetching current duties:', err.message, err.response?.status);
      });
  };

  // Fetch all assigned duties
  const fetchAllDuties = () => {
    axios
      .get('/api/duties/all', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      .then(res => {
        setAllDuties(res.data);
        setError(null);
      })
      .catch(err => {
        const errorMsg =
          err.response?.status === 404
            ? 'All duties endpoint not found. Ensure backend is running at http://localhost:5000/api/duties/all.'
            : err.response?.data?.error || 'Failed to load all duties';
        setError(errorMsg);
        console.error('Error fetching all duties:', err.message, err.response?.status);
      });
  };

  const handleDateChange = (index, date) => {
    const updated = [...assignments];
    updated[index].nairobiDate = format(date, 'yyyy-MM-dd');
    setAssignments(updated);
  };

  const handlePersonnelChange = (dayIndex, rank, serviceNumber) => {
    const updated = [...assignments];
    const assignmentIndex = updated[dayIndex].assignments.findIndex(a => a.rank === rank);
    updated[dayIndex].assignments[assignmentIndex].serviceNumber = serviceNumber;
    setAssignments(updated);
  };

  const addDay = () => {
    setAssignments([
      ...assignments,
      {
        nairobiDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
        assignments: [
          { rank: 'Sgt', serviceNumber: '', shift: 'DutyRoom' },
          { rank: 'Cpl', serviceNumber: '', shift: 'DutyRoom' },
          { rank: 'Spte', serviceNumber: '', shift: 'DutyRoom' },
        ],
      },
    ]);
  };

  const removeDay = (index) => {
    if (assignments.length === 1) {
      alert('At least one day is required.');
      return;
    }
    setAssignments(assignments.filter((_, i) => i !== index));
  };

  const assignDuties = () => {
    for (const day of assignments) {
      const assignedRanks = day.assignments.filter(a => a.serviceNumber).map(a => a.rank);
      const requiredRanks = ['Sgt', 'Cpl', 'Spte'];
      if (assignedRanks.length !== 3 || requiredRanks.some(r => !assignedRanks.includes(r))) {
        alert(`Please select one Sgt, one Cpl, and one Spte for ${day.nairobiDate}`);
        return;
      }
    }

    const payload = {
      assignments: assignments.flatMap(day =>
        day.assignments
          .filter(a => a.serviceNumber)
          .map(a => ({
            nairobiDate: day.nairobiDate,
            serviceNumber: a.serviceNumber,
            shift: a.shift,
          }))
      ),
      overwrite: true,
    };

    axios
      .post('/api/duties/assign-week', payload, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      .then(res => {
        alert(res.data.message || `Assigned ${res.data.insertedCount} day(s).`);
        fetchCurrentDuty();
        fetchAllDuties();
      })
      .catch(err => {
        const errorMsg = err.response?.data?.error || 'Error assigning duties';
        setError(errorMsg);
        alert(errorMsg);
      });
  };

  const getPersonnelByRank = (rank) => personnel.filter(p => p.rank === rank);

  return (
    <div style={{ padding: 20, maxWidth: 900 }}>
      {error && <div style={{ color: 'red', marginBottom: 10 }}>{error}</div>}
      <h2>Duty Room — Assignment (08:00 → 08:00 EAT)</h2>
      <button
        onClick={addDay}
        style={{
          marginBottom: 10,
          padding: '8px 16px',
          border: 'none',
          borderRadius: 4,
          background: '#10b981',
          color: 'white',
        }}
      >
        Add Day
      </button>
      <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: '100%', marginTop: 12 }}>
        <thead>
          <tr style={{ background: '#f3f4f6' }}>
            <th style={{ textAlign: 'left' }}>Date</th>
            <th style={{ textAlign: 'left' }}>Sgt</th>
            <th style={{ textAlign: 'left' }}>Cpl</th>
            <th style={{ textAlign: 'left' }}>Spte</th>
            <th style={{ textAlign: 'left' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {assignments.map((day, i) => (
            <tr key={i}>
              <td>
                <DatePicker
                  selected={new Date(day.nairobiDate)}
                  onChange={date => handleDateChange(i, date)}
                  dateFormat="yyyy-MM-dd"
                  style={{ padding: 8 }}
                />
              </td>
              {['Sgt', 'Cpl', 'Spte'].map(rank => (
                <td key={rank}>
                  <select
                    value={day.assignments.find(a => a.rank === rank)?.serviceNumber || ''}
                    onChange={e => handlePersonnelChange(i, rank, e.target.value)}
                    style={{ width: '100%', padding: 8 }}
                    disabled={isLoading || getPersonnelByRank(rank).length === 0}
                  >
                    <option value="">
                      {isLoading ? 'Loading...' : getPersonnelByRank(rank).length === 0 ? `No ${rank} available` : `-- Select ${rank} --`}
                    </option>
                    {getPersonnelByRank(rank).map(p => (
                      <option key={p._id} value={p.serviceNumber}>
                        {p.rank} {p.name} ({p.serviceNumber})
                      </option>
                    ))}
                  </select>
                </td>
              ))}
              <td>
                <button
                  onClick={() => removeDay(i)}
                  style={{ padding: '6px 12px', background: '#ef4444', color: 'white', border: 'none', borderRadius: 4 }}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button
        onClick={assignDuties}
        style={{
          marginTop: 14,
          padding: '10px 18px',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer',
          background: '#2563eb',
          color: 'white',
          fontWeight: 600,
        }}
      >
        Assign Duties
      </button>

      <h3 style={{ marginTop: 28 }}>Currently On Duty (08:00 → 08:00 EAT window)</h3>
      <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: 500 }}>
        <thead>
          <tr style={{ background: '#f3f4f6' }}>
            <th style={{ textAlign: 'left' }}>Shift</th>
            <th style={{ textAlign: 'left' }}>Personnel</th>
            <th style={{ textAlign: 'left' }}>Shift Start (UTC)</th>
          </tr>
        </thead>
        <tbody>
          {currentDuties.length > 0 ? (
            currentDuties.map(d => (
              <tr key={d._id}>
                <td>{d.shift}</td>
                <td>{d.personnel?.rank} {d.personnel?.name} ({d.personnel?.serviceNumber})</td>
                <td>{new Date(d.shiftStart).toISOString().replace('T', ' ').replace('Z', ' UTC')}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="3">No one assigned for the current window yet.</td>
            </tr>
          )}
        </tbody>
      </table>

      <h3 style={{ marginTop: 28 }}>All Assigned Duties</h3>
      <table border="1" cellPadding="8" style={{ borderCollapse: 'collapse', width: 500 }}>
        <thead>
          <tr style={{ background: '#f3f4f6' }}>
            <th style={{ textAlign: 'left' }}>Shift</th>
            <th style={{ textAlign: 'left' }}>Personnel</th>
            <th style={{ textAlign: 'left' }}>Shift Start (UTC)</th>
            <th style={{ textAlign: 'left' }}>Date (EAT)</th>
          </tr>
        </thead>
        <tbody>
          {allDuties.length > 0 ? (
            allDuties.map(d => (
              <tr key={d._id}>
                <td>{d.shift}</td>
                <td>{d.personnel?.rank} {d.personnel?.name} ({d.personnel?.serviceNumber})</td>
                <td>{new Date(d.shiftStart).toISOString().replace('T', ' ').replace('Z', ' UTC')}</td>
                <td>{format(new Date(d.shiftStart).getTime() + 3 * 3600000, 'yyyy-MM-dd')}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="4">No duties assigned yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default DutyRoster;