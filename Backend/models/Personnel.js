// models/Personnel.js
const mongoose = require('mongoose');

const personnelSchema = new mongoose.Schema({
  serviceNumber: { type: String, required: true, unique: true },
  rank: { type: String, required: true },
  name: { type: String, required: true },
  mobileNumber: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
    dutyStatus: { 
    type: String, 
    enum: ['On Duty', 'Off Duty'], 
    default: 'Off Duty' 
  },
  dutyDays: [{
    day: { type: String, required: true }, // e.g., "Thursday"
    date: { type: Date, required: true },  // e.g., 2025-08-14T05:00:00Z (08:00 EAT)
    weekStart: { type: Date, required: true } // e.g., 2025-08-14T00:00:00Z
  }]


});

module.exports = mongoose.model('Personnel', personnelSchema);