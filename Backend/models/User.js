const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  serviceNo: {
    type: String,
    required: true,
    unique: true,
    match: [/^\d{5,6}$/, 'Service No. must be 5-6 digits'],
  },
  password: {
    type: String,
    required: true,
  },
  rank: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    required: true,
    enum: ['co', 'legal', 'investigator', 'admin'],
    default: 'investigator',
  },
  email: {
    type: String,
    required: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Valid email is required'],
  },
  mobile: {
    type: String,
    required: true,
    match: [/^\+?\d{7,15}$/, 'Valid mobile number is required'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

// Add comparePassword method to schema for login password verification
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
