// backend/models/Log.js
const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  type: { type: String, required: true }, // e.g., LOGIN, ERROR, ACCESS
  message: { type: String, required: true },
  user: { type: String }, // optional: serviceNumber or userId
  ip: { type: String },
  time: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Log', logSchema);
