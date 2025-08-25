// models/Case.js
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Attachment subdocument schema
const attachmentSchema = new Schema({
  fileName: {
    type: String,
    trim: true,
    maxlength: [100, 'File name cannot exceed 100 characters'],
  },
  fileUrl: {
    type: String,
    trim: true,
  },
  fileType: {
    type: String,
    trim: true,
    enum: {
      values: ['pdf', 'doc', 'docx'],
      message: 'File type must be one of: pdf, doc, docx',
    },
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

// Comment subdocument schema
const commentSchema = new Schema({
  text: {
    type: String,
    trim: true,
    maxlength: [500, 'Comment cannot exceed 500 characters'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Comment author is required'],
  },
  type: {
    type: String,
    enum: {
      values: ['comment', 'update', 'disapproval'],
      message: 'Comment type must be one of: comment, update, disapproval',
    },
    default: 'comment',
  },
});

// Case schema
const caseSchema = new Schema({
  caseId: {
    type: String,
    required: [true, 'Case ID is required'],
    unique: true,
    trim: true,
    match: [/^\d{6}\/\d+$/, 'Case ID must be in format YYMMDD/N (e.g., 250422/2)'],
  },
  serialNumber: {
    type: Number,
    required: [true, 'Serial number is required'],
    unique: true,
    min: [1, 'Serial number must be a positive integer'],
  },
  taskingDate: {
    type: Date,
    required: [true, 'Tasking date is required'],
  },
  serviceNumber: {
    type: String,
    required: [true, 'Service number is required'],
    trim: true,
    match: [/^\d{5,}$/, 'Service number must be numeric and at least 5 digits'],
  },
  isCivilian: {
    type: Boolean,
    default: false,
  },
  rank: {
    type: String,
    trim: true,
    maxlength: [50, 'Rank cannot exceed 50 characters'],
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [50, 'Name cannot exceed 50 characters'],
  },
  unit: {
    type: String,
    required: [true, 'Unit is required'],
    trim: true,
    minlength: [1, 'Unit must be at least 1 character'],
    maxlength: [50, 'Unit cannot exceed 50 characters'],
  },
  offence: {
    type: String,
    required: [true, 'Offence is required'],
    trim: true,
    minlength: [2, 'Offence must be at least 2 characters'],
    maxlength: [100, 'Offence cannot exceed 100 characters'],
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    minlength: [2, 'Description must be at least 2 characters'],
    maxlength: [500, 'Description cannot exceed 500 characters'],
  },
  status: {
    type: String,
    enum: {
      values: [
        'New',
        'Pending',
        'Under Investigation',
        'TeamOnTheWay',
        'Case Closed',
        'Pending Legal Approval',
        'Approved',
        'Served', 
      ],
      message:
        'Invalid status value. Must be one of: New, Pending, Under Investigation, TeamOnTheWay, Case Closed, Pending Legal Approval, Approved, Served',
    },
    default: 'New',
  },
  investigationTeam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
  },
  taskingLetter: {
    type: String,
    trim: true,
  },
  chargesheet: {
    type: String,
    trim: true,
  },
  closedAt: {
    type: Date,
  },
  closedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Investigator',
  },
  servedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Investigator',
  },
  servedAt: {
    type: Date,
  },
  orderDateTime: {
    type: Date,
    default: null,
  },
  rejectionReason: {
    type: String,
    trim: true,
    maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    default: null,
  },
  comments: [commentSchema],
  attachments: [attachmentSchema],
});

// Indexes for optimized queries
caseSchema.index({ caseId: 1 });
caseSchema.index({ serialNumber: 1 });
caseSchema.index({ taskingDate: -1 });
caseSchema.index({ status: 1 });
caseSchema.index({ investigationTeam: 1 });

// Logging middleware
caseSchema.post('find', function (result) {
  console.log('[CaseModel] Fetched cases:', result.length);
  console.log(
    '[CaseModel] Case details:',
    JSON.stringify(
      result.map((c) => ({
        caseId: c.caseId,
        investigationTeam: c.investigationTeam,
        status: c.status,
        rejectionReason: c.rejectionReason,
      })),
      null,
      2
    )
  );
});

caseSchema.post('save', function (doc) {
  console.log('[CaseModel] Case saved:', {
    caseId: doc.caseId,
    investigationTeam: doc.investigationTeam,
    status: doc.status,
    rejectionReason: doc.rejectionReason,
  });
});

caseSchema.post('findOne', function (doc) {
  if (doc) {
    console.log('[CaseModel] Fetched single case:', {
      caseId: doc.caseId,
      investigationTeam: doc.investigationTeam,
      status: doc.status,
      rejectionReason: doc.rejectionReason,
    });
  }
});

module.exports = mongoose.model('Case', caseSchema);