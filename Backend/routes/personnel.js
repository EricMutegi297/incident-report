// routes/personnel.js
const express = require('express');
const router = express.Router();
const Personnel = require('../models/Personnel');
const Duty = require('../models/Duty');
const winston = require('winston');

// Logger configuration
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(info => `[${info.timestamp}] ${info.level.toUpperCase()}: ${info.message}`)
  ),
  transports: [
    new winston.transports.File({ filename: 'duty.log', maxsize: 5242880, maxFiles: 5 }),
    new winston.transports.Console(),
  ],
});

// Helper: Get current duty window start in UTC (08:00 EAT today)
const getCurrentDutyWindowUTC = (date = new Date()) => {
  const MS_HOUR = 3600000;
  const eatOffsetHours = 3;
  const nairobiNow = new Date(date.getTime() + eatOffsetHours * MS_HOUR);

  const y = nairobiNow.getUTCFullYear();
  const m = nairobiNow.getUTCMonth();
  const d = nairobiNow.getUTCDate();

  let dutyStartUTC = new Date(Date.UTC(y, m, d, 5, 0, 0, 0)); // 08:00 EAT = 05:00 UTC
  if (nairobiNow.getUTCHours() < 8) {
    dutyStartUTC = new Date(dutyStartUTC.getTime() - 24 * MS_HOUR);
  }
  logger.info(`Duty start: ${dutyStartUTC.toISOString()} (EAT: ${new Date(dutyStartUTC.getTime() + eatOffsetHours * MS_HOUR).toISOString()})`);
  return dutyStartUTC;
};

// Helper: Get day name in EAT
const getDayName = (date) => {
  const eatDate = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return eatDate.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Nairobi' });
};

// GET /api/personnel/current - Get all personnel currently on duty
router.get('/current', async (req, res) => {
  try {
    logger.info(`Received request for /api/personnel/current at ${new Date().toISOString()}`);

    const dutyStartUTC = getCurrentDutyWindowUTC(new Date());
    const dayName = getDayName(dutyStartUTC);

    logger.info(`Querying duties for shiftStart: ${dutyStartUTC.toISOString()} (${dayName})`);

    const duties = await Duty.find({
      shiftStart: dutyStartUTC,
      shift: 'DutyRoom'
    }).populate('personnel');

    logger.info(`Raw duties found: ${JSON.stringify(duties, null, 2)}`);

    const personnelList = duties
      .filter(duty => duty.personnel)
      .map(duty => ({
        serviceNumber: duty.personnel.serviceNumber,
        name: duty.personnel.name,
        rank: duty.personnel.rank,
        shift: duty.shift,
        post: duty.post,
        shiftTime: duty.shiftTime
      }));

    logger.info(`Found ${personnelList.length} personnel on duty: ${personnelList.map(p => p.serviceNumber).join(', ') || 'none'}`);
    res.json({
      personnel: personnelList,
      date: dutyStartUTC.toISOString(),
      day: dayName,
    });
  } catch (err) {
    logger.error(`Error fetching current personnel: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch current personnel' });
  }
});

// GET /api/personnel/on-duty?serviceNumber=xxx&date=YYYY-MM-DD - Check if a personnel is on duty for a given day
router.get('/on-duty', async (req, res) => {
  try {
    const { serviceNumber, date } = req.query;

    if (!serviceNumber) {
      logger.error('Service number is required for /api/personnel/on-duty');
      return res.status(400).json({ error: 'Service number is required' });
    }

    const checkDate = date ? new Date(date) : new Date();
    if (isNaN(checkDate.getTime())) {
      logger.error(`Invalid date provided: ${date}`);
      return res.status(400).json({ error: 'Invalid date format' });
    }
    const dutyStartUTC = getCurrentDutyWindowUTC(checkDate);
    const dayName = getDayName(dutyStartUTC);

    logger.info(`Checking duty status for ${serviceNumber} on ${dutyStartUTC.toISOString()} (${dayName})`);

    const personnel = await Personnel.findOne({ serviceNumber })
      .select('serviceNumber name rank');

    if (!personnel) {
      logger.error(`Personnel not found: ${serviceNumber}`);
      return res.status(404).json({ error: 'Personnel not found' });
    }

    const duty = await Duty.findOne({
      personnel: personnel._id,
      shiftStart: dutyStartUTC,
      shift: 'DutyRoom'
    });

    logger.info(`Duty status for ${serviceNumber} on ${dutyStartUTC.toISOString()} (${dayName}): ${duty ? 'On Duty' : 'Off Duty'}`);

    res.json({
      serviceNumber: personnel.serviceNumber,
      name: personnel.name,
      rank: personnel.rank,
      dutyStatus: duty ? 'On Duty' : 'Off Duty',
      date: dutyStartUTC.toISOString(),
      day: dayName,
    });
  } catch (err) {
    logger.error(`Error fetching duty status for ${req.query.serviceNumber || 'unknown'}: ${err.message}`);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/personnel/on-duty-list?date=YYYY-MM-DD - Get list of all personnel on duty for a day
router.get('/on-duty-list', async (req, res) => {
  try {
    const { date } = req.query;
    const checkDate = date ? new Date(date) : new Date();
    if (isNaN(checkDate.getTime())) {
      logger.error(`Invalid date provided: ${date}`);
      return res.status(400).json({ error: 'Invalid date format' });
    }
    const dutyStartUTC = getCurrentDutyWindowUTC(checkDate);
    const dayName = getDayName(dutyStartUTC);

    logger.info(`Fetching on-duty list for ${dutyStartUTC.toISOString()} (${dayName})`);

    const duties = await Duty.find({
      shiftStart: dutyStartUTC,
      shift: 'DutyRoom'
    }).populate('personnel');

    logger.info(`Raw duties found for on-duty-list: ${JSON.stringify(duties, null, 2)}`);

    const onDutyList = duties
      .filter(duty => duty.personnel)
      .map(duty => ({
        serviceNumber: duty.personnel.serviceNumber,
        name: duty.personnel.name,
        rank: duty.personnel.rank,
        shift: duty.shift,
        post: duty.post,
        shiftTime: duty.shiftTime
      }));

    logger.info(`Found ${onDutyList.length} personnel on duty: ${onDutyList.map(p => p.serviceNumber).join(', ') || 'none'}`);
    res.json({ onDutyList });
  } catch (err) {
    logger.error(`Error fetching on-duty list: ${err.message}`);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/personnel - fetch all personnel
router.get('/', async (req, res) => {
  try {
    const personnel = await Personnel.find().select('-__v');
    logger.info(`Fetched ${personnel.length} personnel`);
    res.json(personnel);
  } catch (err) {
    logger.error(`Error fetching personnel: ${err.message}`);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/personnel - add new personnel
router.post('/', async (req, res) => {
  try {
    const { serviceNumber, rank, name, mobileNumber, email } = req.body;
    const personnel = new Personnel({ serviceNumber, rank, name, mobileNumber, email });
    await personnel.save();
    logger.info(`Added personnel: ${serviceNumber}`);
    res.status(201).json(personnel);
  } catch (err) {
    logger.error(`Error adding personnel: ${err.message}`);
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/personnel/:id - delete personnel by ID
router.delete('/:id', async (req, res) => {
  try {
    const personnel = await Personnel.findByIdAndDelete(req.params.id);
    if (!personnel) {
      logger.error(`Personnel not found for ID: ${req.params.id}`);
      return res.status(404).json({ error: 'Personnel not found' });
    }
    logger.info(`Deleted personnel: ${personnel.serviceNumber}`);
    res.json({ message: 'Personnel deleted' });
  } catch (err) {
    logger.error(`Error deleting personnel: ${err.message}`);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
