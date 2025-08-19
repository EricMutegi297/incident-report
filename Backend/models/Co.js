const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const coSchema = new mongoose.Schema({
  serviceNumber: {
    type: String,
    required: true,
    unique: true,
  },
  rank: {
    type: String,
    required: true,
    enum: [
      'CADET', '2Lt', 'Lt', 'Capt', 'Maj', 'Lt Col', 'Col', 'Bdr',
      'Maj Gen', 'Gen', 'Rec', 'SPTE', 'Cpl', 'Sgt', 'Ssgt', 'WoI', 'WoII',
    ],
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    match: [/.+\@.+\..+/, 'Please enter a valid email address'],
  },
  mobile: {
    type: String,
    required: true,
    match: [/^\d{10}$/, 'Please enter a valid 10-digit phone number'],
  },
  password: {
    type: String,
    required: true,
    minlength: 7,
  },
}, { timestamps: true });

// Prevent serviceNumber overlap with User collection (legal role)
coSchema.pre('save', async function (next) {
  try {
    const User = mongoose.model('User');
    const existsInUser = await User.findOne({ serviceNo: this.serviceNumber, role: 'legal' });
    if (existsInUser) {
      return next(new Error('Service number already registered for a Legal user'));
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
coSchema.methods.comparePassword = async function (inputPassword) {
  return await bcrypt.compare(inputPassword, this.password);
};

coSchema.index({ serviceNumber: 1 }, { unique: true });

module.exports = mongoose.model('Co', coSchema);