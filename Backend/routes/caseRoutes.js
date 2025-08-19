// caseRoutes.js (updated)
const express = require('express');
const router = express.Router();
const Case = require('../models/Case');
const Team = require('../models/Team');
const Investigator = require('../models/Investigator');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const nodemailer = require('nodemailer');

// Middleware to ensure JSON response
router.use((req, res, next) => {
  res.setHeader('Content-Type', 'application/json');
  next();
});

// Validate environment variables
if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
  console.error('❌ [Transporter] Missing GMAIL_USER or GMAIL_APP_PASSWORD');
}
if (!process.env.BASE_URL) {
  console.warn('⚠️ [Config] BASE_URL not set, defaulting to http://localhost:5000');
}

// Email Transporter Setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// Verify transporter
transporter.verify((error, success) => {
  if (error) {
    console.error('❌ [Transporter] SMTP configuration error:', {
      error: error.message,
      gmailUser: process.env.GMAIL_USER || 'Not set',
    });
  } else {
    console.log('✅ [Transporter] SMTP configuration verified');
  }
});

// Error Handler
const sendError = (res, message, error, status = 500) => {
  console.error(`❌ ${message}:`, {
    error: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString(),
  });
  res.status(status).json({ message, error: error.message });
};

// Multer Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'Uploads/attachments';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Only PDF, DOC, DOCX files allowed under 5MB'));
    }
    if (file.originalname.toLowerCase().includes('chargesheet')) {
      return cb(new Error('Chargesheet uploads are not allowed'));
    }
    cb(null, true);
  },
});

// Valid Statuses
const validStatuses = [
  'New',
  'Pending',
  'Under Investigation',
  'TeamOnTheWay',
  'Case Closed',
  'Pending Legal Approval',
  'Approved',
  'Served',
];

// Update Case Status
router.put('/:id/updateCaseStatus', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [UpdateCaseStatus] Request:', {
      params: req.params,
      body: req.body,
      userId: req.user.id,
      userRole: req.user.role,
      timestamp: new Date().toISOString(),
    });

    const io = req.app.get('io');
    if (!io) {
      return sendError(res, 'Socket.IO not initialized', new Error('Socket.IO instance not found'), 500);
    }

    const { id } = req.params;
    const { status, rejectionReason } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid case ID:', id);
      return res.status(400).json({ message: 'Valid case ID is required' });
    }

    const normalizedStatus = validStatuses.find(
      (s) => s.toLowerCase() === status?.toLowerCase()?.trim()
    );
    if (!normalizedStatus) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid status:', status);
      return res.status(400).json({
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const caseDoc = await Case.findById(id);
    if (!caseDoc) {
      console.warn('⚠️ [UpdateCaseStatus] Case not found:', id);
      return res.status(404).json({ message: 'Case not found' });
    }

    let isAuthorized = false;
    if (userRole === 'legal' && caseDoc.status === 'Pending Legal Approval') {
      isAuthorized = true;
    } else if (caseDoc.investigationTeam) {
      const team = await Team.findById(caseDoc.investigationTeam);
      if (!team) {
        console.warn('⚠️ [UpdateCaseStatus] Team not found:', caseDoc.investigationTeam);
        return res.status(404).json({ message: 'Investigation team not found' });
      }
      isAuthorized =
        team.teamIC?.toString() === userId ||
        team.members.some((memberId) => memberId.toString() === userId);
    }

    if (!isAuthorized) {
      console.warn('⚠️ [UpdateCaseStatus] Unauthorized user:', {
        userId,
        userRole,
        caseId: caseDoc.caseId,
      });
      return res.status(403).json({ message: 'User not authorized to update this case' });
    }

    const allowedStatuses = ['Pending', 'Under Investigation', 'Pending Legal Approval', 'Served'];
    if (userRole !== 'legal' && !allowedStatuses.includes(normalizedStatus)) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid status for non-legal user:', {
        userRole,
        status,
      });
      return res.status(403).json({
        message: `Investigators can only update status to: ${allowedStatuses.join(', ')}`,
      });
    }

    if (userRole !== 'legal' && normalizedStatus === 'Served' && caseDoc.status !== 'Approved') {
      console.warn('⚠️ [UpdateCaseStatus] Cannot mark as Served unless Approved:', {
        userRole,
        currentStatus: caseDoc.status,
        caseId: caseDoc.caseId,
      });
      return res.status(403).json({
        message: 'Case must be in Approved status to be marked as Served',
      });
    }

    if (
      userRole !== 'legal' &&
      caseDoc.status === 'Pending Legal Approval' &&
      normalizedStatus !== 'Pending Legal Approval'
    ) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid status change from Pending Legal Approval:', {
        userRole,
        currentStatus: caseDoc.status,
        newStatus: normalizedStatus,
      });
      return res.status(403).json({
        message: 'Cannot change status from Pending Legal Approval unless it remains Pending Legal Approval',
      });
    }

    if (
      userRole === 'legal' &&
      normalizedStatus === 'Under Investigation' &&
      (!rejectionReason || !rejectionReason.trim())
    ) {
      console.warn('⚠️ [UpdateCaseStatus] Rejection reason missing:', {
        caseId: caseDoc.caseId,
      });
      return res.status(400).json({ message: 'Rejection reason is required for disapproval' });
    }

    if (rejectionReason && rejectionReason.trim().length > 500) {
      console.warn('⚠️ [UpdateCaseStatus] Rejection reason too long:', {
        caseId: caseDoc.caseId,
        length: rejectionReason.length,
      });
      return res.status(400).json({ message: 'Rejection reason cannot exceed 500 characters' });
    }

    const update = { status: normalizedStatus };
    if (normalizedStatus === 'Under Investigation' && rejectionReason) {
      update.rejectionReason = rejectionReason.trim();
    } else {
      update.rejectionReason = null;
    }

    if (normalizedStatus === 'Approved' || normalizedStatus === 'Case Closed') {
      update.closedAt = new Date();
      update.closedBy = userId;
    }

    if (normalizedStatus === 'Served') {
      update.servedBy = userId;
      update.servedAt = new Date();
      if (!caseDoc.orderDateTime) {
        update.orderDateTime = new Date();
      }
    }

    if (rejectionReason && rejectionReason.trim()) {
      caseDoc.comments = caseDoc.comments || [];
      caseDoc.comments.push({
        text: rejectionReason.trim(),
        createdBy: userId,
        createdAt: new Date(),
        type: normalizedStatus === 'Under Investigation' ? 'disapproval' : 'update',
      });
    }

    if (
      userRole === 'legal' &&
      (normalizedStatus === 'Under Investigation' || normalizedStatus === 'Approved') &&
      caseDoc.investigationTeam
    ) {
      const team = await Team.findById(caseDoc.investigationTeam).populate('teamIC members', 'email');
      const recipients = [
        team.teamIC?.email,
        ...(team.members?.map((m) => m.email) || []),
      ].filter((email) => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      if (recipients.length > 0 && process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        try {
          const subject =
            normalizedStatus === 'Approved'
              ? `Case ${caseDoc.caseId} Approved`
              : `Case ${caseDoc.caseId} Disapproved`;
          const html =
            normalizedStatus === 'Approved'
              ? `
                <p>Dear Team ${team.teamName},</p>
                <p>Case ${caseDoc.caseId} has been approved by the legal team. Proceed and serve and book orders.</p>
                <p>Please review the case details and proceed accordingly.</p>
              `
              : `
                <p>Dear Team ${team.teamName},</p>
                <p>Case ${caseDoc.caseId} has been disapproved by the legal team and reset to Under Investigation.</p>
                <p><strong>Rejection Reason:</strong> ${rejectionReason || 'No reason provided'}</p>
                <p>Please review and take necessary actions.</p>
              `;
          await transporter.sendMail({
            from: `"Incident System" <${process.env.GMAIL_USER}>`,
            to: recipients,
            subject,
            html,
          });
          console.log('📧 [UpdateCaseStatus] Email sent:', {
            status: normalizedStatus,
            recipients,
            rejectionReason: normalizedStatus === 'Under Investigation' ? rejectionReason : null,
          });
        } catch (emailErr) {
          console.error('❌ [UpdateCaseStatus] Email failed:', {
            error: emailErr.message,
            recipients,
          });
        }
      } else {
        console.warn('⚠️ [UpdateCaseStatus] No email sent:', {
          recipients: recipients.length,
          smtpConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
        });
      }
    }

    Object.assign(caseDoc, update);
    const updated = await caseDoc.save();

    try {
      await Investigator.findOneAndUpdate(
        { _id: userId },
        { $push: { actions: { caseId: id, action: `update-status-${normalizedStatus}`, timestamp: new Date() } } },
        { new: true }
      );
    } catch (err) {
      console.warn('⚠️ [UpdateCaseStatus] Failed to log action:', err.message);
    }

    await updated.populate([
      { path: 'investigationTeam', select: 'teamName' },
      { path: 'closedBy', select: 'name' },
      { path: 'servedBy', select: 'name' },
      { path: 'comments.createdBy', select: 'name' },
    ]);

    console.log('✅ [UpdateCaseStatus] Case updated:', {
      caseId: updated.caseId,
      status: updated.status,
      rejectionReason: updated.rejectionReason,
      servedBy: updated.servedBy?.name || null,
      servedAt: updated.servedAt || null,
      orderDateTime: updated.orderDateTime || null,
      updatedBy: userId,
      role: userRole,
      timestamp: new Date().toISOString(),
    });

    io.emit('caseUpdated');
    res.status(200).json({ message: 'Status updated', case: updated });
  } catch (err) {
    if (err.name === 'ValidationError') {
      console.warn('⚠️ [UpdateCaseStatus] Validation error:', {
        errors: Object.values(err.errors).map((e) => e.message),
        caseId: req.params.id,
      });
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    sendError(res, 'Failed to update case status', err);
  }
});

// Investigator Assigned / History
router.get('/investigator', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [GetInvestigatorCases] Request:', {
      userId: req.user.id,
      view: req.query.view || 'assigned',
      status: req.query.status,
      timestamp: new Date().toISOString(),
    });

    const userId = req.user.id;
    const view = req.query.view || 'assigned';
    const requestedStatus = req.query.status;

    let query = Case.find()
      .populate({
        path: 'investigationTeam',
        select: 'teamName teamIC members',
        populate: [
          { path: 'teamIC', select: 'name' },
          { path: 'members', select: 'name' },
        ],
      })
      .populate('closedBy', 'name')
      .populate('servedBy', 'name')
      .populate('comments.createdBy', 'name')
      .select(
        'caseId offence status taskingDate investigationTeam closedAt closedBy servedBy servedAt comments attachments description unit serviceNumber name orderDateTime isCivilian rank'
      )
      .sort({ createdAt: -1 });

    if (view === 'assigned') {
      query = query.where('status').ne('Case Closed');
    } else if (view === 'history') {
      query = query.where('status').equals('Case Closed');
    } else if (view === 'approved') {
      query = query.where('status').equals('Approved');
    } else if (view === 'pendingOrders') {
      query = query.where('status').equals('Served').where('orderDateTime').ne(null);
    }

    const allCases = await query;
    const filtered = allCases.filter((c) => {
      const team = c.investigationTeam;
      return (
        team &&
        (team.teamIC?._id?.toString() === userId ||
          team.members?.some((m) => m._id?.toString() === userId))
      );
    });

    console.log('✅ [GetInvestigatorCases] Fetched:', {
      view,
      totalCases: allCases.length,
      filteredCases: filtered.length,
      timestamp: new Date().toISOString(),
    });

    res.status(200).json(view === 'all' ? allCases : filtered);
  } catch (err) {
    sendError(res, 'Failed to fetch investigator cases', err);
  }
});

// Add Comment to Case
router.post('/:id/comments', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [AddComment] Request:', {
      id: req.params.id,
      text: req.body.text,
      investigatorId: req.user.id,
      timestamp: new Date().toISOString(),
    });

    const { id } = req.params;
    const { text } = req.body;
    const investigatorId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn('⚠️ [AddComment] Invalid case ID:', id);
      return res.status(400).json({ message: 'Invalid case ID' });
    }

    if (!text || !text.trim()) {
      console.warn('⚠️ [AddComment] Comment text missing');
      return res.status(400).json({ message: 'Comment text is required' });
    }

    if (text.trim().length > 500) {
      console.warn('⚠️ [AddComment] Comment too long:', text.length);
      return res.status(400).json({ message: 'Comment cannot exceed 500 characters' });
    }

    const caseDoc = await Case.findById(id);
    if (!caseDoc) {
      console.warn('⚠️ [AddComment] Case not found:', id);
      return res.status(404).json({ message: 'Case not found' });
    }

    if (!caseDoc.investigationTeam) {
      console.warn('⚠️ [AddComment] Case not assigned to any team:', id);
      return res.status(403).json({ message: 'Case not assigned to any team' });
    }

    const team = await Team.findById(caseDoc.investigationTeam);
    if (
      !team.members.some((m) => m.toString() === investigatorId) &&
      team.teamIC?.toString() !== investigatorId
    ) {
      console.warn('⚠️ [AddComment] Unauthorized investigator:', investigatorId);
      return res.status(403).json({ message: 'Not authorized to add comments to this case' });
    }

    caseDoc.comments = caseDoc.comments || [];
    const comment = {
      text: text.trim(),
      createdBy: investigatorId,
      createdAt: new Date(),
      type: 'comment',
    };
    caseDoc.comments.push(comment);

    await caseDoc.save({ validateBeforeSave: false });
    await caseDoc.populate('comments.createdBy', 'name');
    const addedComment = caseDoc.comments[caseDoc.comments.length - 1];

    console.log('✅ [AddComment] Comment added:', {
      caseId: caseDoc.caseId,
      text: comment.text,
      type: comment.type,
      createdBy: addedComment.createdBy?.name || 'Unknown',
      createdAt: comment.createdAt,
      timestamp: new Date().toISOString(),
    });

    req.app.get('io').emit('caseUpdated');
    res.json({ message: 'Comment added successfully', comment: addedComment });
  } catch (err) {
    if (err.name === 'ValidationError') {
      console.warn('⚠️ [AddComment] Validation error:', {
        errors: Object.values(err.errors).map((e) => e.message),
        requestBody: req.body,
      });
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    sendError(res, 'Failed to add comment', err);
  }
});

// All Cases with Status Filter
router.get('/', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [GetAllCases] Request:', {
      status: req.query.status,
      timestamp: new Date().toISOString(),
    });
    const { status } = req.query;

    let query = Case.find({ caseId: { $exists: true } })
      .sort({ createdAt: -1 })
      .populate({
        path: 'investigationTeam',
        select: 'teamName teamIC members',
        populate: [
          { path: 'teamIC', select: 'name rank serviceNumber' },
          { path: 'members', select: 'name rank serviceNumber' },
        ],
      })
      .populate('closedBy', 'name')
      .populate('servedBy', 'name')
      .populate('comments.createdBy', 'name')
      .select(
        'caseId offence status taskingDate investigationTeam closedAt closedBy servedBy servedAt comments attachments description unit serviceNumber name orderDateTime isCivilian rank'
      );

    if (status) {
      const statusMap = {
        new: 'New',
        closed: 'Case Closed',
        pending: 'Pending',
        'under-investigation': 'Under Investigation',
        teamontheway: 'TeamOnTheWay',
        'pending legal approval': 'Pending Legal Approval',
        approved: 'Approved',
        served: 'Served',
      };
      const normalized = statusMap[status.toLowerCase().trim()];
      if (normalized) {
        query = query.where('status').eq(normalized);
        console.log('🔍 [GetAllCases] Filtering by status:', normalized);
      }
    }

    const cases = await query;
    console.log('✅ [GetAllCases] Fetched:', cases.length, {
      timestamp: new Date().toISOString(),
    });
    res.json(cases);
  } catch (err) {
    sendError(res, 'Fetch cases error', err);
  }
});

// Case Statistics
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [GetCaseStats] Request:', { timestamp: new Date().toISOString() });
    const stats = {
      newIncidents: await Case.countDocuments({ status: 'New' }),
      totalIncidents: await Case.countDocuments(),
      completedIncidents: await Case.countDocuments({ status: 'Case Closed' }),
      underInvestigation: await Case.countDocuments({ status: 'Under Investigation' }),
      teamOnTheWay: await Case.countDocuments({ status: 'TeamOnTheWay' }),
      pendingIncidents: await Case.countDocuments({ status: 'Pending' }),
      pendingLegalApproval: await Case.countDocuments({ status: 'Pending Legal Approval' }),
      approved: await Case.countDocuments({ status: 'Approved' }),
      served: await Case.countDocuments({ status: 'Served' }),
    };
    console.log('✅ [GetCaseStats] Stats:', stats, { timestamp: new Date().toISOString() });
    res.json(stats);
  } catch (err) {
    sendError(res, 'Stats error', err);
  }
});

// Date Range Case Search
router.get('/range', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [GetDateRangeCases] Request:', {
      start: req.query.start,
      end: req.query.end,
      timestamp: new Date().toISOString(),
    });
    const { start, end } = req.query;
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (isNaN(startDate) || isNaN(endDate)) {
      console.warn('⚠️ [GetDateRangeCases] Invalid date format');
      return res.status(400).json({ error: 'Invalid date format' });
    }

    const cases = await Case.find({
      taskingDate: { $gte: startDate, $lte: endDate },
    })
      .populate('investigationTeam', 'teamName')
      .populate('closedBy', 'name')
      .populate('servedBy', 'name')
      .populate('comments.createdBy', 'name')
      .select(
        'caseId offence status taskingDate investigationTeam closedAt closedBy servedBy servedAt comments attachments description unit serviceNumber name orderDateTime isCivilian rank'
      );

    console.log('✅ [GetDateRangeCases] Fetched:', cases.length, {
      timestamp: new Date().toISOString(),
    });
    res.json(cases);
  } catch (err) {
    sendError(res, 'Date range fetch error', err);
  }
});

// Search Cases by Service Number
router.get('/search', async (req, res) => {
  try {
    console.log('📥 [SearchCases] Request:', {
      serviceNumber: req.query.serviceNumber,
      status: req.query.status,
      timestamp: new Date().toISOString(),
    });

    const { serviceNumber, status } = req.query;

    if (!serviceNumber) {
      console.warn('⚠️ [SearchCases] Service number missing');
      return res.status(400).json({ error: 'Service number is required' });
    }

    const personnel = await mongoose.model('Personnel').findOne({ serviceNumber });

    if (!personnel) {
      console.warn('⚠️ [SearchCases] Invalid service number:', serviceNumber);
      return res.status(403).json({ error: 'Unauthorized: Invalid service number' });
    }

    let query = Case.find({ serviceNumber })
      .sort({ createdAt: -1 })
      .populate({
        path: 'investigationTeam',
        select: 'teamName teamIC members',
        populate: [
          { path: 'teamIC', select: 'name rank serviceNumber' },
          { path: 'members', select: 'name rank serviceNumber' },
        ],
      })
      .populate('closedBy', 'name')
      .populate('servedBy', 'name')
      .populate('comments.createdBy', 'name')
      .select(
        'caseId offence status taskingDate investigationTeam closedAt closedBy servedBy servedAt comments attachments description unit serviceNumber name orderDateTime isCivilian rank'
      );

    if (status) {
      const statusMap = {
        new: 'New',
        closed: 'Case Closed',
        pending: 'Pending',
        'under-investigation': 'Under Investigation',
        teamontheway: 'TeamOnTheWay',
        'pending legal approval': 'Pending Legal Approval',
        approved: 'Approved',
        served: 'Served',
      };
      const normalized = statusMap[status.toLowerCase().trim()];
      if (normalized) {
        query = query.where('status').eq(normalized);
        console.log('🔍 [SearchCases] Filtering by status:', normalized);
      }
    }

    const cases = await query;
    console.log('✅ [SearchCases] Fetched:', cases.length, { timestamp: new Date().toISOString() });
    res.json(cases);
  } catch (err) {
    sendError(res, 'Failed to fetch cases', err);
  }
});

// Public Search
router.get('/search/public', async (req, res) => {
  try {
    console.log('📥 [PublicSearch] Request:', {
      type: req.query.type,
      value: req.query.value,
      timestamp: new Date().toISOString(),
    });

    const { type, value } = req.query;

    if (!type || !value) {
      console.warn('⚠️ [PublicSearch] Missing search parameters:', { type, value });
      return res.status(400).json({ message: 'Missing search parameters.' });
    }

    let query = {};

    switch (type.toLowerCase()) {
      case 'caseid':
        query.caseId = value;
        break;
      case 'offence':
        query.offence = { $regex: value, $options: 'i' };
        break;
      case 'servicenumber':
        query.serviceNumber = value;
        break;
      case 'unit':
        query.unit = { $regex: value, $options: 'i' };
        break;
      default:
        console.warn('⚠️ [PublicSearch] Invalid search type:', type);
        return res.status(400).json({ message: 'Invalid search type.' });
    }

    const cases = await Case.find(query)
      .sort({ createdAt: -1 })
      .populate('investigationTeam', 'teamName')
      .populate('closedBy', 'name')
      .populate('servedBy', 'name')
      .populate('comments.createdBy', 'name')
      .select(
        'caseId offence status taskingDate investigationTeam closedAt closedBy servedBy servedAt comments attachments description unit serviceNumber name orderDateTime isCivilian rank'
      );

    if (!cases.length) {
      console.warn('⚠️ [PublicSearch] No cases found:', { type, value });
      return res.status(404).json({ message: 'No cases found.' });
    }

    console.log('✅ [PublicSearch] Fetched:', cases.length, { timestamp: new Date().toISOString() });
    res.status(200).json(cases);
  } catch (err) {
    sendError(res, 'Server error.', err);
  }
});

// Upload Attachments
router.post('/:id/attachments', authMiddleware, upload.array('attachments'), async (req, res) => {
  try {
    console.log('📥 [UploadAttachments] Request:', {
      caseId: req.params.id,
      files: req.files?.map((f) => f.filename),
      userId: req.user.id,
      userRole: req.user.role,
      timestamp: new Date().toISOString(),
    });

    const caseId = req.params.id;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(caseId)) {
      console.warn('⚠️ [UploadAttachments] Invalid case ID:', caseId);
      return res.status(400).json({ message: 'Invalid case ID' });
    }

    const caseItem = await Case.findById(caseId);
    if (!caseItem) {
      console.warn('⚠️ [UploadAttachments] Case not found:', caseId);
      return res.status(404).json({ message: 'Case not found' });
    }

    if (caseItem.status !== 'Under Investigation') {
      console.warn('⚠️ [UploadAttachments] Case not in Under Investigation status:', {
        caseId: caseItem.caseId,
        status: caseItem.status,
      });
      return res.status(403).json({
        message: 'Attachments can only be uploaded when the case is Under Investigation',
      });
    }

    if (!caseItem.investigationTeam) {
      console.warn('⚠️ [UploadAttachments] Case not assigned to any team:', caseId);
      return res.status(403).json({ message: 'Case not assigned to any team' });
    }

    const team = await Team.findById(caseItem.investigationTeam);
    if (!team) {
      console.warn('⚠️ [UploadAttachments] Team not found:', {
        caseId: caseItem.caseId,
        teamId: caseItem.investigationTeam,
      });
      return res.status(404).json({ message: 'Investigation team not found' });
    }

    if (
      !team.members.some((m) => m.toString() === userId) &&
      team.teamIC?.toString() !== userId
    ) {
      console.warn('⚠️ [UploadAttachments] User not in team:', {
        userId,
        caseId: caseItem.caseId,
        teamId: team._id,
      });
      return res.status(403).json({ message: 'User not assigned to this case' });
    }

    if (!req.files || req.files.length === 0) {
      console.warn('⚠️ [UploadAttachments] No files uploaded');
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
    const attachments = req.files.map((file) => ({
      fileName: file.originalname,
      fileUrl: `${baseUrl}/Uploads/attachments/${file.filename}`,
      fileType: file.mimetype.split('/').pop(),
      uploadedBy: userId,
      uploadedAt: new Date(),
    }));

    caseItem.attachments.push(...attachments);
    await caseItem.save({ validateBeforeSave: false });

    console.log('✅ [UploadAttachments] Attachments saved:', {
      caseId: caseItem.caseId,
      attachments: attachments.map((a) => ({
        fileName: a.fileName,
        fileUrl: a.fileUrl,
        fileType: a.fileType,
      })),
      timestamp: new Date().toISOString(),
    });

    req.app.get('io').emit('caseUpdated');

    res.status(200).json({
      message: 'Attachments uploaded successfully',
      attachments,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      console.warn('⚠️ [UploadAttachments] Validation error:', {
        errors: Object.values(err.errors).map((e) => e.message),
        files: req.files,
      });
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    sendError(res, 'Server error while uploading attachments', err);
  }
});

// Delete Attachment
router.delete('/:id/attachments/:fileId', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [RemoveAttachment] Request:', {
      caseId: req.params.id,
      fileId: req.params.fileId,
      userId: req.user.id,
      timestamp: new Date().toISOString(),
    });

    const { id, fileId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn('⚠️ [RemoveAttachment] Invalid case ID:', id);
      return res.status(400).json({ message: 'Invalid case ID' });
    }

    const caseItem = await Case.findById(id);
    if (!caseItem) {
      console.warn('⚠️ [RemoveAttachment] Case not found:', id);
      return res.status(404).json({ message: 'Case not found' });
    }

    if (!caseItem.investigationTeam) {
      console.warn('⚠️ [RemoveAttachment] Case not assigned to any team:', id);
      return res.status(403).json({ message: 'Case not assigned to any team' });
    }

    const team = await Team.findById(caseItem.investigationTeam);
    if (!team) {
      console.warn('⚠️ [RemoveAttachment] Team not found:', {
        caseId: caseItem.caseId,
        teamId: caseItem.investigationTeam,
      });
      return res.status(404).json({ message: 'Investigation team not found' });
    }

    if (
      !team.members.some((m) => m.toString() === userId) &&
      team.teamIC?.toString() !== userId
    ) {
      console.warn('⚠️ [RemoveAttachment] User not in team:', {
        userId,
        caseId: caseItem.caseId,
        teamId: team._id,
      });
      return res.status(403).json({ message: 'User not assigned to this case' });
    }

    const attachmentIndex = caseItem.attachments.findIndex(
      (a) => a._id?.toString() === fileId || a.fileName === fileId
    );
    if (attachmentIndex === -1) {
      console.warn('⚠️ [RemoveAttachment] Attachment not found:', { caseId: id, fileId });
      return res.status(404).json({ message: 'Attachment not found' });
    }

    caseItem.attachments.splice(attachmentIndex, 1);
    await caseItem.save({ validateBeforeSave: false });

    console.log('✅ [RemoveAttachment] Attachment removed:', {
      caseId: id,
      fileId,
      timestamp: new Date().toISOString(),
    });
    res.status(200).json({ message: 'Attachment removed' });
  } catch (err) {
    if (err.name === 'ValidationError') {
      console.warn('⚠️ [RemoveAttachment] Validation error:', {
        errors: Object.values(err.errors).map((e) => e.message),
        caseId: id,
        fileId,
      });
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    sendError(res, 'Server error', err);
  }
});

// Set Order Date/Time
router.post('/:id/set-order', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [SetOrderDateTime] Request received:', {
      caseId: req.params.id,
      requestBody: req.body,
      userId: req.user.id,
      userRole: req.user.role,
      timestamp: new Date().toISOString(),
    });

    const { id } = req.params;
    const { orderDateTime } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Validate case ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn('⚠️ [SetOrderDateTime] Invalid case ID:', { caseId: id });
      return res.status(400).json({ message: 'Invalid case ID', caseId: id });
    }

    // Validate orderDateTime
    if (!orderDateTime) {
      console.warn('⚠️ [SetOrderDateTime] Missing orderDateTime in request body:', { requestBody: req.body });
      return res.status(400).json({ message: 'orderDateTime is required', received: req.body });
    }

    const parsedDate = new Date(orderDateTime);
    if (isNaN(parsedDate.getTime())) {
      console.warn('⚠️ [SetOrderDateTime] Invalid orderDateTime format:', { orderDateTime });
      return res.status(400).json({ message: 'Invalid orderDateTime format', received: orderDateTime });
    }

    // Find case
    const caseDoc = await Case.findById(id);
    if (!caseDoc) {
      console.warn('⚠️ [SetOrderDateTime] Case not found:', { caseId: id });
      return res.status(404).json({ message: 'Case not found', caseId: id });
    }

    // Log current case details
    console.log('🔍 [SetOrderDateTime] Current case details:', {
      caseId: caseDoc.caseId,
      status: caseDoc.status,
      currentOrderDateTime: caseDoc.orderDateTime ? caseDoc.orderDateTime.toISOString() : null,
      investigationTeam: caseDoc.investigationTeam ? caseDoc.investigationTeam.toString() : null,
    });

    // Check case status
    if (caseDoc.status !== 'Served') {
      console.warn('⚠️ [SetOrderDateTime] Case not in Served status:', {
        caseId: caseDoc.caseId,
        status: caseDoc.status,
      });
      return res.status(400).json({ 
        message: 'Order date/time can only be set on cases with status Served',
        currentStatus: caseDoc.status,
        caseId: caseDoc.caseId,
      });
    }

    // Authorization check: Only users with role 'co' can set or update orderDateTime
    if (userRole !== 'co') {
      console.warn('⚠️ [SetOrderDateTime] Unauthorized user (not CO):', {
        userId,
        userRole,
        caseId: caseDoc.caseId,
      });
      return res.status(403).json({ 
        message: 'Only users with role CO can set or update order date/time',
        userId,
        userRole,
      });
    }

    // Store old orderDateTime for logging
    const oldOrderDateTime = caseDoc.orderDateTime ? caseDoc.orderDateTime.toISOString() : null;
    const isNewOrderDateTime = !caseDoc.orderDateTime;

    // Update orderDateTime and servedBy
    caseDoc.orderDateTime = parsedDate;
    caseDoc.servedBy = userId; // Update servedBy to CO

    // Save with validation disabled to prevent potential schema issues
    await caseDoc.save({ validateBeforeSave: false });

    // Log the update
    console.log('✅ [SetOrderDateTime] Order date updated successfully:', {
      caseId: caseDoc.caseId,
      isNewOrderDateTime,
      oldOrderDateTime,
      newOrderDateTime: caseDoc.orderDateTime.toISOString(),
      servedBy: userId,
      timestamp: new Date().toISOString(),
    });

    // Log action in Investigator model
    try {
      const investigatorUpdate = await Investigator.findOneAndUpdate(
        { _id: userId },
        { $push: { actions: { caseId: id, action: 'set-order', timestamp: new Date() } } },
        { new: true }
      );
      console.log('📝 [SetOrderDateTime] Action logged in Investigator model:', {
        userId,
        caseId: caseDoc.caseId,
        action: 'set-order',
        investigatorUpdated: !!investigatorUpdate,
      });
    } catch (err) {
      console.warn('⚠️ [SetOrderDateTime] Failed to log action in Investigator model:', {
        error: err.message,
        caseId: caseDoc.caseId,
      });
    }

    // Populate related fields
    await caseDoc.populate([
      { path: 'investigationTeam', select: 'teamName' },
      { path: 'closedBy', select: 'name' },
      { path: 'servedBy', select: 'name' },
      { path: 'comments.createdBy', select: 'name' },
    ]);

    // Emit Socket.IO event
    const io = req.app.get('io');
    if (io) {
      io.emit('caseUpdated');
      console.log('📡 [SetOrderDateTime] Emitted caseUpdated event:', { caseId: caseDoc.caseId });
    } else {
      console.warn('⚠️ [SetOrderDateTime] Socket.IO not initialized');
    }

    // Send response
    res.status(200).json({
      message: isNewOrderDateTime
        ? 'Order date and time set successfully'
        : 'Order date and time updated successfully',
      case: caseDoc,
    });
  } catch (err) {
    console.error('❌ [SetOrderDateTime] Error processing request:', {
      caseId: req.params.id,
      error: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString(),
    });
    res.status(500).json({
      message: 'Server error updating order date/time',
      error: err.message,
    });
  }
});

// Export
module.exports = (io) => {
  return router;
};