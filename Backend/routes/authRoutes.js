// routes/authRoutes.js
require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const allowedAdmins = require('../config/allowedAdmins');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || '843b06ffc9e0bbc586ff78d9ae117db449e05855b31d047c1dfae2471e744cfd';

// REGISTER
router.post('/register', async (req, res) => {
  const { serviceNo, password } = req.body;
  console.log(`[Auth] Register attempt for: ${serviceNo}`);
  try {
    const admin = allowedAdmins.find(admin => admin.serviceNo === serviceNo);
    if (!admin) {
      console.log(`[Auth] Unauthorized registration attempt by ${serviceNo}`);
      return res.status(403).json({ message: 'Service number not authorized for admin registration' });
    }
    let user = await User.findOne({ serviceNo });
    if (user) {
      console.log(`[Auth] Registration failed: user already exists - ${serviceNo}`);
      return res.status(400).json({ message: 'User already exists' });
    }
    user = new User({
      serviceNo,
      password,
      rank: admin.rank,
      name: admin.name,
    });
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    await user.save();
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '1y' });
    console.log(`[Auth] Registration successful for: ${serviceNo}`);
    res.status(201).json({ message: 'User registered successfully', token });
  } catch (error) {
    console.error('[Auth] Register error:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const { serviceNo, password, longLived } = req.body;
  console.log(`[Auth] Login attempt for: ${serviceNo}`);
  try {
    const user = await User.findOne({ serviceNo });
    if (!user) {
      console.log(`[Auth] Login failed - user not found: ${serviceNo}`);
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log(`[Auth] Login failed - invalid password for: ${serviceNo}`);
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const expiresIn = longLived ? '1y' : '1h';
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn });
    console.log(`[Auth] Login successful: ${serviceNo}`);
    res.status(200).json({
      token,
      rank: user.rank,
      name: user.name,
    });
  } catch (error) {
    console.error('[Auth] Login error:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// GET /me
router.get('/me', authMiddleware, async (req, res) => {
  console.log(`[Auth] Fetching user info for ID: ${req.user.id}`);
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      console.log(`[Auth] User not found for ID: ${req.user.id}`);
      return res.status(404).json({ message: 'User not found' });
    }
    console.log(`[Auth] User fetched: ${user.serviceNo}`);
    res.json(user);
  } catch (error) {
    console.error('[Auth] /me error:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;