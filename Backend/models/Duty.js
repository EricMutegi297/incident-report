const mongoose = require('mongoose');

const dutySchema = new mongoose.Schema({
  shiftStart: { type: Date, required: true }, // UTC start date (08:00 EAT)
  personnel: { type: mongoose.Schema.Types.ObjectId, ref: 'Personnel', required: true },
  shift: { type: String, default: 'DutyRoom' },
  post: { type: String, default: 'DutyRoom' },
  shiftTime: { type: String, default: '08:00 - 08:00' },
});

// Enforce unique assignment per personnel, shift, and day
dutySchema.index({ shiftStart: 1, shift: 1, personnel: 1 }, { unique: true });

module.exports = mongoose.model('Duty', dutySchema);
