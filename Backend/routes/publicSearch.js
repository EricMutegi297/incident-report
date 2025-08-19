// routes/publicSearch.js
const express = require('express');
const router = express.Router();
const Case = require('../models/Case');
const Personnel = require('../models/Personnel');

// ✅ Validate personnel (POST)
router.post('/validate-personnel', async (req, res) => {
  const { serviceNumber } = req.body;

  if (!serviceNumber || !/^\d{5,6}$/.test(serviceNumber)) {
    return res.status(400).json({ message: 'Invalid or missing service number' });
  }

  try {
    const personnel = await Personnel.findOne({ serviceNumber });
    if (!personnel) {
      return res.status(404).json({ message: 'Personnel not found' });
    }

    res.status(200).json({ message: 'Validated', personnel });
  } catch (err) {
    console.error('Validation error:', err);
    res.status(500).json({ message: 'Server error during validation' });
  }
});

// ✅ Validate personnel (GET)
router.get('/validate-personnel/:serviceNumber', async (req, res) => {
  const { serviceNumber } = req.params;

  if (!serviceNumber || !/^\d{5,6}$/.test(serviceNumber)) {
    console.log(`Invalid service number: ${serviceNumber}`);
    return res.status(400).json({ message: `Invalid service number: ${serviceNumber}` });
  }

  try {
    const personnel = await Personnel.findOne({ serviceNumber });
    if (!personnel) {
      console.log(`Personnel not found for serviceNumber: ${serviceNumber}`);
      return res.status(404).json({ message: `Personnel not found for service number: ${serviceNumber}` });
    }

    res.status(200).json({
      message: 'Validated',
      personnel: {
        serviceNumber: personnel.serviceNumber,
        name: personnel.name,
        rank: personnel.rank,
        mobileNumber: personnel.mobileNumber,
        email: personnel.email,
      },
    });
  } catch (err) {
    console.error('Validation error:', err);
    res.status(500).json({ message: 'Server error during validation' });
  }
});

// ✅ Public case search
router.get('/search', async (req, res) => {
  const { type, value } = req.query;

  const allowedFields = ['offence', 'caseId', 'unit', 'name'];
  if (!allowedFields.includes(type)) {
    return res.status(400).json({ message: 'Invalid search field' });
  }

  try {
    const query = {};
    query[type] = new RegExp(value, 'i'); // Case-insensitive

    const results = await Case.find(query)
      .populate('investigationTeam', 'teamName')
      .select('caseId unit offence description investigationTeam status comments');

    res.status(200).json(results);
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ message: 'Server error during search' });
  }
});

module.exports = router;