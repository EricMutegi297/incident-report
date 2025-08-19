const mongoose = require('mongoose');

const investigatorSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
  },
  serviceNumber: {
    type: String,
    required: true,
    unique: true,
    match: [/^\d{5,6}$/, 'Service Number must be 5–6 digits'],
  },
  rank: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  trade: {
    type: String,
    default: 'N/A',
  },
  password: {
    type: String,
  },
}, { timestamps: true });

// Allow fallback from `serviceNo` to `serviceNumber`
investigatorSchema.pre('validate', function (next) {
  if (this.serviceNo && !this.serviceNumber) {
    this.serviceNumber = this.serviceNo;
  }
  next();
});

// Optional logging for development/debugging
investigatorSchema.pre('save', function (next) {
  console.log("Saving Investigator:", this);
  next();
});

// Static methods
investigatorSchema.statics.findByEmail = function (email) {
  return this.findOne({ email });
};

investigatorSchema.statics.findByServiceNo = function (serviceNo) {
  return this.findOne({ serviceNumber: serviceNo });
};

module.exports = mongoose.model('Investigator', investigatorSchema);
