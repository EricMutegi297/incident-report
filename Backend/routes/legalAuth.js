const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Co = require('../models/Co');

const JWT_SECRET = process.env.JWT_SECRET || 'secret_key';

// Legal Signup
router.post('/signup', async (req, res) => {
  try {
    const { serviceNo, rank, name, email, mobile, password, role } = req.body;

    // Validate role
    const assignedRole = role || 'legal';
    if (assignedRole !== 'legal') {
      console.warn('[Legal Signup] Invalid role:', assignedRole, { serviceNo });
      return res.status(400).json({ message: 'Invalid role for Legal signup' });
    }

    // Check for duplicates in User collection (legal role)
    const userExists = await User.findOne({ $or: [{ serviceNo }, { email }], role: 'legal' });
    if (userExists) {
      console.warn('[Legal Signup] Service number or email already registered:', serviceNo);
      return res.status(400).json({ message: 'Service number or email already registered' });
    }

    // Check for duplicates in Co collection
    const coExists = await Co.findOne({ $or: [{ serviceNumber: serviceNo }, { email }] });
    if (coExists) {
      console.warn('[Legal Signup] Service number or email already registered in Co collection:', serviceNo);
      return res.status(400).json({ message: 'Service number or email already registered in Co collection' });
    }

    const newLegal = new User({ serviceNo, rank, name, email, mobile, password, role: 'legal' });
    await newLegal.save();

    console.log('[Legal Signup] Success:', { serviceNo, rank });

    res.status(201).json({ message: 'Signup successful' });
  } catch (err) {
    console.error('[Legal Signup Error]', { error: err.message, serviceNo: req.body.serviceNo });
    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: 'Validation failed', errors });
    }
    res.status(500).json({ message: 'Server error during signup', error: err.message });
  }
});

// Legal Login
router.post('/login', async (req, res) => {
  try {
    const { serviceNo, password, role } = req.body;

    // Validate role
    const assignedRole = role || 'legal';
    if (assignedRole !== 'legal') {
      console.warn('[Legal Login] Invalid role:', assignedRole, { serviceNo });
      return res.status(400).json({ message: 'Invalid role for Legal login' });
    }

    // Find user by serviceNo and role
    const user = await User.findOne({ serviceNo, role: 'legal' });
    if (!user) {
      console.warn('[Legal Login] Service number not found:', serviceNo);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Compare password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.warn('[Legal Login] Invalid password attempt:', serviceNo);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id, role: 'legal', serviceNumber: user.serviceNo },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    console.log('[Legal Login] Success:', { serviceNo, role: 'legal' });

    res.json({
      message: 'Login successful',
      token,
      legal: {
        serviceNumber: user.serviceNo,
        name: user.name,
        rank: user.rank,
      },
    });
  } catch (err) {
    console.error('[Legal Login Error]', { error: err.message, serviceNo: req.body.serviceNo });
    res.status(500).json({ message: 'Server error during login', error: err.message });
  }
});

module.exports = router;