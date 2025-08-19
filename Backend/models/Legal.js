const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const legalSchema = new mongoose.Schema({
  serviceNumber: {
    type: String,
    required: true,
    unique: true,
  },
  role: {
    type: String,
    required: true,
    enum: ['lawyer', 'paralegal', 'legal_officer', 'admin'],
  },
  fullName: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    match: [/.+\@.+\..+/, 'Please enter a valid email address'],
  },
  phoneNumber: {
    type: String,
    required: true,
    match: [/^\d{10}$/, 'Please enter a valid 10-digit phone number'],
  },
  password: {
    type: String,
    required: true,
    minlength: 7,
  },
});

// Prevent serviceNumber overlap with Co model
legalSchema.pre('save', async function (next) {
  try {
    const Co = mongoose.model('Co');
    const existsInCo = await Co.findOne({ serviceNumber: this.serviceNumber });
    if (existsInCo) {
      return next(new Error('Service number already registered in CO collection'));
    }
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Compare password method
legalSchema.methods.comparePassword = function (inputPassword) {
  return bcrypt.compare(inputPassword, this.password);
};

legalSchema.index({ serviceNumber: 1 }, { unique: true });

module.exports = mongoose.model('Legal', legalSchema);