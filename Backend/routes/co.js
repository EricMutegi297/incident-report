const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Co = require('../models/Co');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'secret_key';

// CO Signup
router.post('/signup', async (req, res) => {
  try {
    const { serviceNumber, rank, name, email, mobile, password } = req.body;

    // Check for duplicates in Co collection
    const coExists = await Co.findOne({ $or: [{ serviceNumber }, { email }] });
    if (coExists) {
      console.warn('[CO Signup] Service number or email already registered:', serviceNumber);
      return res.status(400).json({ message: 'Service number or email already registered' });
    }

    // Check for duplicates in User collection (legal role)
    const userExists = await User.findOne({ $or: [{ serviceNo: serviceNumber }, { email }], role: 'legal' });
    if (userExists) {
      console.warn('[CO Signup] Service number or email already registered for a Legal user:', serviceNumber);
      return res.status(400).json({ message: 'Service number or email already registered for a Legal user' });
    }

    const newCo = new Co({ serviceNumber, rank, name, email, mobile, password });
    await newCo.save();

    console.log('[CO Signup] Success:', { serviceNumber, rank });

    res.status(201).json({ message: 'Signup successful' });
  } catch (err) {
    console.error('[CO Signup Error]', { error: err.message, serviceNumber: req.body.serviceNumber });
    res.status(500).json({ message: 'Server error during signup', error: err.message });
  }
});

// CO Login
router.post('/login', async (req, res) => {
  try {
    const { serviceNumber, password } = req.body;

    const co = await Co.findOne({ serviceNumber });
    if (!co) {
      console.warn('[CO Login] Service number not found:', serviceNumber);
      return res.status(404).json({ message: 'Service number not found' });
    }

    const isMatch = await co.comparePassword(password);
    if (!isMatch) {
      console.warn('[CO Login] Invalid password attempt:', serviceNumber);
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = jwt.sign(
      { id: co._id, role: 'co', serviceNumber: co.serviceNumber },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    console.log('[CO Login] Success:', { serviceNumber, role: 'co' });

    res.json({
      message: 'Login successful',
      token,
      co: {
        serviceNumber: co.serviceNumber,
        name: co.name,
        rank: co.rank,
      },
    });
  } catch (err) {
    console.error('[CO Login Error]', { error: err.message, serviceNumber: req.body.serviceNumber });
    res.status(500).json({ message: 'Server error during login', error: err.message });
  }
});

module.exports = router;