// models/Team.js
const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
    teamId: {
        type: String,
        required: true,
        unique: true,
        match: [/^\d{2}\/\d{6}$/, 'Team ID must be in the format NN/DDMMYY'],
    },
    teamName: {
        type: String,
        required: true,
        trim: true,
        minlength: [3, 'Team name must be at least 3 characters long'],
        maxlength: [50, 'Team name cannot exceed 50 characters'],
    },
    teamIC: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Investigator',
        required: true,
    },
    members: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Investigator',
        required: true,
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
});

// Ensure teamName is unique
teamSchema.index({ teamName: 1 }, { unique: true });

// Custom validation for number of members
teamSchema.path('members').validate(function (value) {
    return value.length >= 2 && value.length <= 5;
}, 'Team must have between 2 and 5 members');

module.exports = mongoose.model('Team', teamSchema);
