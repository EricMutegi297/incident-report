require('dotenv').config();
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const Investigator = require('../models/Investigator');

// In-memory OTP store — replace with Redis or DB in production
const otpStore = {};

// 🔐 Send OTP
exports.sendOTP = async (req, res) => {
  const serviceNumber = req.body.serviceNumber || req.body.serviceNo;

  if (!serviceNumber) {
    return res.status(400).json({ success: false, message: 'Service number is required.' });
  }

  try {
    const investigator = await Investigator.findOne({ serviceNumber });
    if (!investigator) {
      return res.status(404).json({ success: false, message: 'Investigator not found.' });
    }

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[serviceNumber] = otp;

    // Setup email transporter
    const transporter = nodemailer.createTransport({
      service: 'Gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD, // Stored in .env
      },
    });

    await transporter.sendMail({
      from: `"SIU System" <${process.env.GMAIL_USER}>`,
      to: investigator.email,
      subject: 'Your OTP for SIU Access',
      text: `Hello ${investigator.name},\n\nYour OTP is ${otp}. It is valid for 5 minutes.\n\n- SIU System`,
    });

    console.log(`[OTP] ✅ Sent OTP ${otp} to ${investigator.email}`);
    return res.status(200).json({ success: true, message: 'OTP sent to registered email.' });

  } catch (err) {
    console.error(`[OTP] ❌ Error sending OTP: ${err.message}`);
    return res.status(500).json({ success: false, message: 'Failed to send OTP.', error: err.message });
  }
};

// ✅ Verify OTP
exports.verifyOTP = async (req, res) => {
  const serviceNumber = req.body.serviceNumber || req.body.serviceNo;
  const { otp } = req.body;

  console.log(`[OTP] Attempting verification for Service Number: ${serviceNumber}, OTP: ${otp}`);

  if (!serviceNumber || !otp) {
    return res.status(400).json({ success: false, message: 'Service number and OTP are required.' });
  }

  try {
    const investigator = await Investigator.findOne({ serviceNumber });

    if (!investigator) {
      return res.status(404).json({ success: false, message: 'Investigator not found.' });
    }

    if (otpStore[serviceNumber] !== otp) {
      return res.status(400).json({ success: false, message: 'Invalid OTP.' });
    }

    delete otpStore[serviceNumber]; // Ensure OTP is one-time use

    const token = jwt.sign(
      { id: investigator._id },
      process.env.JWT_SECRET || 'fallback_secret',
      { expiresIn: '1h' }
    );

    console.log(`[OTP] ✅ OTP verified and token issued for ${serviceNumber}`);
    return res.status(200).json({
      success: true,
      message: 'OTP verified successfully.',
      token,
      name: investigator.name,
      rank: investigator.rank,
    });

  } catch (error) {
    console.error(`[OTP] 🚨 Verification error: ${error.message}`);
    return res.status(500).json({ success: false, message: 'Server error.', error: error.message });
  }
};
