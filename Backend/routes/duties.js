const express = require('express');
const router = express.Router();
const Duty = require('../models/Duty');
const Personnel = require('../models/Personnel');
const authMiddleware = require('../middleware/auth');

// Helper: Build 08:00 EAT shift start in UTC from 'YYYY-MM-DD' string
function buildShiftStartUTCFromNairobiDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  // Nairobi is UTC+3, so 08:00 EAT = 05:00 UTC
  return new Date(Date.UTC(year, month - 1, day, 5, 0, 0, 0));
}

// Get current duty window UTC: from 08:00 EAT today to 08:00 EAT next day
function getCurrentDutyWindowUTC(nowUtc = new Date()) {
  const MS_HOUR = 3600000;
  const eatOffsetHours = 3;
  // Convert current UTC time to Nairobi time
  const nairobiNow = new Date(nowUtc.getTime() + eatOffsetHours * MS_HOUR);
  
  const y = nairobiNow.getUTCFullYear();
  const m = nairobiNow.getUTCMonth();
  const d = nairobiNow.getUTCDate();

  let dutyStartUTC = new Date(Date.UTC(y, m, d, 5, 0, 0, 0)); // Today 05:00 UTC = 08:00 EAT

  // If current Nairobi hour is before 08:00, adjust duty start to previous day
  if (nairobiNow.getUTCHours() < 8) {
    dutyStartUTC = new Date(dutyStartUTC.getTime() - 24 * MS_HOUR);
  }
  const dutyEndUTC = new Date(dutyStartUTC.getTime() + 24 * MS_HOUR);

  return { dutyStartUTC, dutyEndUTC };
}

// GET /personnel - fetch all personnel (optionally filtered by serviceNumber)
router.get('/personnel', async (req, res) => {
  try {
    const { serviceNumber } = req.query;
    const query = serviceNumber ? { serviceNumber } : {};
    const personnel = await Personnel.find(query).sort({ name: 1 });
    res.json(personnel);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /assign-week - assign weekly duties; protected, only authorized admin allowed
router.post('/assign-week', authMiddleware, async (req, res) => {
  if (req.user.id !== '6848685a70683a0782f6ec85') {
    return res.status(403).json({ error: 'Only the authorized admin can assign duties' });
  }

  try {
    const { assignments, overwrite = false } = req.body;
    if (!Array.isArray(assignments) || assignments.length === 0) {
      return res.status(400).json({ error: 'No assignments provided' });
    }

    // Group assignments by Nairobi date
    const assignmentsByDate = assignments.reduce((acc, item) => {
      const { nairobiDate, serviceNumber, shift = 'DutyRoom' } = item || {};
      if (!nairobiDate || !serviceNumber) return acc;
      acc[nairobiDate] = acc[nairobiDate] || [];
      acc[nairobiDate].push({ serviceNumber, shift });
      return acc;
    }, {});

    // Validation per date
    for (const [date, dailyAssignments] of Object.entries(assignmentsByDate)) {
      if (dailyAssignments.length !== 3) {
        return res.status(400).json({ error: `Exactly 3 personnel (Sgt, Cpl, Spte) required for ${date}` });
      }

      const serviceNumbers = dailyAssignments.map(a => a.serviceNumber);
      const personnel = await Personnel.find({ serviceNumber: { $in: serviceNumbers } }).select('rank serviceNumber');
      if (personnel.length !== 3) {
        return res.status(400).json({ error: `Invalid service numbers for ${date}` });
      }

      const ranks = personnel.map(p => p.rank);
      const requiredRanks = ['Sgt', 'Cpl', 'Spte'];
      const missingRanks = requiredRanks.filter(r => !ranks.includes(r));
      const extraRanks = ranks.filter(r => !requiredRanks.includes(r) || ranks.filter(x => x === r).length > 1);

      if (missingRanks.length > 0 || extraRanks.length > 0) {
        return res.status(400).json({
          error: `Invalid ranks for ${date}: Missing ${missingRanks.join(', ') || 'none'}, Extra ${extraRanks.join(', ') || 'none'}`,
        });
      }
    }

    const docsToInsert = [];

    for (const [date, dailyAssignments] of Object.entries(assignmentsByDate)) {
      const shiftStart = buildShiftStartUTCFromNairobiDate(date);

      if (overwrite) {
        await Duty.deleteMany({ shiftStart, shift: 'DutyRoom' });
      }

      for (const item of dailyAssignments) {
        const { serviceNumber, shift = 'DutyRoom' } = item;
        const personnel = await Personnel.findOne({ serviceNumber });
        if (!personnel) {
          return res.status(400).json({ error: `Personnel with serviceNumber ${serviceNumber} not found` });
        }

        // Avoid duplicate duty for the same person & shift start
        const exists = await Duty.findOne({ shiftStart, shift, personnel: personnel._id });
        if (exists) continue;

        docsToInsert.push({
          shiftStart,
          personnel: personnel._id,
          shift,
          post: 'DutyRoom',
          shiftTime: '08:00 - 08:00',
        });
      }
    }

    let inserted = [];
    if (docsToInsert.length > 0) {
      try {
        inserted = await Duty.insertMany(docsToInsert, { ordered: false });
      } catch (insertErr) {
        return res.status(500).json({ error: `Failed to insert duties: ${insertErr.message}` });
      }
    }

    res.json({ message: 'Duties processed', insertedCount: inserted.length });
  } catch (err) {
    res.status(500).json({ error: `Failed to assign duties: ${err.message}` });
  }
});

// GET /current - get duties for current duty window (i.e. "On duty" personnel)
router.get('/current', async (req, res) => {
  try {
    const { dutyStartUTC, dutyEndUTC } = getCurrentDutyWindowUTC(new Date());

    const duties = await Duty.find({
      shiftStart: { $gte: dutyStartUTC, $lt: dutyEndUTC },
    }).populate('personnel');

    res.json(duties);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch current duty' });
  }
});

// GET /all - fetch all duty assignments sorted by shift start date
router.get('/all', async (req, res) => {
  try {
    const duties = await Duty.find({}).populate('personnel').sort({ shiftStart: 1 });
    res.json(duties);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch all duties' });
  }
});

module.exports = router;
