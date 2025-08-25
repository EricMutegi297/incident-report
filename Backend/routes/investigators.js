const express = require('express');
const router = express.Router();
const cron = require('node-cron');
const bcrypt = require('bcryptjs');
const authMiddleware = require('../middleware/auth');
const { getInvestigators } = require('../utils/googleAuth');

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

// ✅ Manual sync
const syncInvestigators = async () => {
  try {
    const investigators = await getInvestigators();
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
    const investigators = await getInvestigators();
    const formatted = investigators.filter(investigator => investigator.email && investigator.email !== 'N/A');
    res.status(200).json(formatted);
  } catch (err) {
    console.error('Sheet Fetch Error:', err);
    res.status(500).json({ error: 'Failed to fetch Google Sheet' });
  }
});

// ✅ GET / - List all investigators (aligned with /api/investigators)
router.get('/', authMiddleware, async (req, res) => {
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