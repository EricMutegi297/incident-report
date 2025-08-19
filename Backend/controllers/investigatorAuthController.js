const Investigator = require('../models/Investigator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const otpStore = {}; // Temporary OTP store. Use Redis or DB in production.
const sendOTP = require('../utils/sendOTP'); // You must implement Twilio or mock it.

exports.signupInvestigator = async (req, res) => {
  const { serviceNo, password } = req.body;

  try {
    const investigator = await Investigator.findOne({ serviceNumber: serviceNo });

    if (!investigator) {
      return res.status(404).json({ success: false, message: 'Service number not registered' });
    }

    if (investigator.password) {
      return res.status(400).json({ success: false, message: 'Account already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    investigator.password = hashedPassword;
    await investigator.save();

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[serviceNo] = otp;

    // Send OTP (Implement with Twilio)
    await sendOTP(investigator.email || 'investigator@example.com', otp); // Replace with real email/SMS sending

    res.json({ success: true, message: 'Signup successful, OTP sent' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.verifyOTP = async (req, res) => {
  const { serviceNo, otp } = req.body;

  if (otpStore[serviceNo] && otpStore[serviceNo] === otp) {
    delete otpStore[serviceNo]; // Invalidate OTP
    return res.json({ success: true, message: 'OTP verified successfully' });
  }

  return res.status(400).json({ success: false, message: 'Invalid OTP' });
};

exports.loginInvestigator = async (req, res) => {
  const { serviceNo, password } = req.body;

  try {
    const investigator = await Investigator.findOne({ serviceNumber: serviceNo });

    if (!investigator || !investigator.password) {
      return res.status(404).json({ success: false, message: 'No account found' });
    }

    const isMatch = await bcrypt.compare(password, investigator.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Incorrect password' });
    }

    const token = jwt.sign(
      { id: investigator._id, serviceNo: investigator.serviceNumber },
      'secret-key', // Use ENV
      { expiresIn: '1d' }
    );

    res.json({ success: true, token });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
