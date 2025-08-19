const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const cron = require('node-cron');
const bcrypt = require('bcryptjs');
const authMiddleware = require('../middleware/auth');

const Investigator = require('../models/Investigator');
const Team = require('../models/Team');
const { sendOTP, verifyOTP } = require('../controllers/otpController');

// 🔐 Investigator Signup Route
router.post('/signup', async (req, res) => {
  try {
    const serviceNo = req.body.serviceNo || req.body.serviceNumber;
    const { password } = req.body;

    if (!serviceNo || !password) {
      return res.status(400).json({ error: 'Service Number and password are required.' });
    }

    const investigator = await Investigator.findOne({ serviceNumber: serviceNo });
    if (!investigator) {
      return res.status(404).json({ error: 'Investigator with this Service Number not found.' });
    }

    if (investigator.password) {
      return res.status(400).json({ error: 'Account already registered. Please log in.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    investigator.password = hashedPassword;
    await investigator.save();

    res.status(201).json({ message: 'Signup successful. Proceed to verify OTP.' });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Signup failed. Try again later.' });
  }
});

// ✅ OTP routes
router.post('/send-otp', (req, res, next) => {
  req.body.serviceNumber = req.body.serviceNo || req.body.serviceNumber;
  sendOTP(req, res, next);
});

router.post('/verify-otp', (req, res, next) => {
  req.body.serviceNumber = req.body.serviceNo || req.body.serviceNumber;
  verifyOTP(req, res, next);
});

// ✅ Google Sheets Configuration
const spreadsheetId = '14XBYzaloTLXONugCCE_guJg-7lg5MzSzgGyMCHmbXcA';
const range = "'Form responses 2'!B2:F";
const keyFile = './config/keen-emblem-455710-d2-0e9281f65d25.json';

// ✅ Google Auth
const authenticateGoogle = async () => {
  const auth = new google.auth.GoogleAuth({
    keyFile,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  return auth.getClient();
};

// ✅ Fetch Sheet Data
const getSheetData = async () => {
  const auth = await authenticateGoogle();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  return response.data.values || [];
};

// ✅ Sync Investigators
const syncInvestigators = async () => {
  try {
    const rows = await getSheetData();
    if (rows.length === 0) throw new Error('No data found');

    const investigators = rows.map(row => ({
      email: row[0] || 'N/A',
      serviceNumber: row[1] || 'N/A',
      rank: row[2] || 'N/A',
      name: row[3] || 'N/A',
      trade: row[4] || 'N/A',
    }));

    let count = 0;
    for (const data of investigators) {
      if (!data.email || data.email === 'N/A') continue;
      await Investigator.findOneAndUpdate(
        { email: data.email },
        data,
        { upsert: true, new: true }
      );
      count++;
    }

    console.log(`[SYNC] Investigators synced: ${count}`);
    return { success: true, count };
  } catch (error) {
    console.error('[SYNC] Error:', error.message);
    return { success: false, error: error.message };
  }
};

// ✅ Manual sync
router.post('/sync', async (req, res) => {
  const result = await syncInvestigators();
  if (result.success) {
    res.status(200).json({ message: 'Investigators synced', count: result.count });
  } else {
    res.status(500).json({ error: result.error });
  }
});

// ✅ Live sheet view
router.get('/sheet', async (req, res) => {
  try {
    const rows = await getSheetData();
    const formatted = rows.filter(row => row.length >= 5).map(row => ({
      email: row[0],
      serviceNumber: row[1],
      rank: row[2],
      name: row[3],
      trade: row[4],
    }));
    res.status(200).json(formatted);
  } catch (err) {
    console.error('Sheet Fetch Error:', err);
    res.status(500).json({ error: 'Failed to fetch Google Sheet' });
  }
});

// ✅ GET /me - Returns the logged-in investigator info
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const investigator = await Investigator.findById(req.user.id).select('-password');
    if (!investigator) {
      return res.status(404).json({ message: 'Investigator not found' });
    }
    res.status(200).json(investigator);
  } catch (err) {
    console.error('[Investigator] /me error:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ✅ DELETE investigator safely
router.delete('/:id', async (req, res) => {
  try {
    const investigator = await Investigator.findById(req.params.id);
    if (!investigator) return res.status(404).json({ error: 'Not found' });

    const teams = await Team.find({
      $or: [
        { 'teamIC.serviceNumber': investigator.serviceNumber },
        { 'members.serviceNumber': investigator.serviceNumber },
      ],
    });

    if (teams.length > 0) {
      return res.status(400).json({
        error: 'Investigator is part of teams',
        teams: teams.map(t => t.teamId),
      });
    }

    await Investigator.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Deleted successfully' });
  } catch (err) {
    console.error('Delete Error:', err);
    res.status(500).json({ error: 'Delete failed' });
  }
});

// ✅ List all investigators
router.get('/investigators', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const investigators = await Investigator.find({}, { password: 0 });
    console.log('Fetched investigators:', investigators);
    res.status(200).json(investigators);
  } catch (err) {
    console.error('Fetch investigators error:', err);
    res.status(500).json({ error: 'Failed to fetch investigators' });
  }
});

// ✅ Check if service number exists
router.post('/check-exists', async (req, res) => {
  const serviceNo = req.body.serviceNo || req.body.serviceNumber;
  try {
    const user = await Investigator.findOne({ serviceNumber: serviceNo });
    return res.json({ exists: !!user });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
});

// 🔁 Auto sync on server start
(async () => {
  const result = await syncInvestigators();
  if (result.success) {
    console.log(`[INIT SYNC] Synced ${result.count} investigators on startup`);
  } else {
    console.warn(`[INIT SYNC] Failed: ${result.error}`);
  }
})();

// ⏰ Schedule sync every hour
cron.schedule('0 * * * *', async () => {
  console.log('[CRON] Running hourly investigator sync...');
  await syncInvestigators();
});

module.exports = router;
