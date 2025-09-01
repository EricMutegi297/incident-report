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
const Log = require('../models/Log');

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

// Valid Statuses (aligned with Case model)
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

// GET /statuses - Fetch valid case statuses
router.get('/statuses', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [GetValidStatuses] Request:', {
      userId: req.user.id,
      timestamp: new Date().toISOString(),
    });
    res.status(200).json({ statuses: validStatuses });
  } catch (err) {
    sendError(res, 'Failed to fetch valid statuses', err);
  }
});

// POST /:id/close - Close a case
router.post(
  '/:id/close',
  authMiddleware,
  upload.fields([
    { name: 'abstract', maxCount: 1 },
    { name: 'investigativeReport', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      console.log('📥 [CloseCase] Request:', {
        caseId: req.params.id,
        body: req.body,
        files: req.files,
        userId: req.user.id,
        timestamp: new Date().toISOString(),
      });

      const { id } = req.params;
      const { modeOfTrial, status, documentType } = req.body;
      const userId = req.user.id;

      // Validate case ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        console.warn('⚠️ [CloseCase] Invalid case ID:', id);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid case ID: ${id}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Invalid case ID' });
      }

      // Validate inputs
      if (!modeOfTrial || !['Court Martial Trial', "Co's Trial"].includes(modeOfTrial)) {
        console.warn('⚠️ [CloseCase] Invalid or missing modeOfTrial:', modeOfTrial);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid or missing modeOfTrial: ${modeOfTrial}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Valid modeOfTrial is required' });
      }

      if (!documentType || !['Abstract of Evidence', 'Investigative Report'].includes(documentType)) {
        console.warn('⚠️ [CloseCase] Invalid or missing documentType:', documentType);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid or missing documentType: ${documentType}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Valid documentType is required' });
      }

      // Validate status
      if (status !== 'Case Closed') {
        console.warn('⚠️ [CloseCase] Invalid status:', status);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status: ${status}. Must be Case Closed`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Status must be Case Closed' });
      }

      const file = req.files[documentType === 'Abstract of Evidence' ? 'abstract' : 'investigativeReport']?.[0];
      if (!file) {
        console.warn('⚠️ [CloseCase] No file uploaded for:', documentType);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `No file uploaded for ${documentType}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: `Please upload the ${documentType}` });
      }

      // Find case
      const caseDoc = await Case.findById(id);
      if (!caseDoc) {
        console.warn('⚠️ [CloseCase] Case not found:', id);
        await Log.create({
          type: 'NOT_FOUND',
          message: `Case not found: ${id}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(404).json({ message: 'Case not found' });
      }

      // Authorization check: Verify user is in investigationTeam
      const team = await Team.findById(caseDoc.investigationTeam);
      if (!team) {
        console.warn('⚠️ [CloseCase] Team not found:', caseDoc.investigationTeam);
        await Log.create({
          type: 'NOT_FOUND',
          message: `Investigation team not found: ${caseDoc.investigationTeam}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(404).json({ message: 'Investigation team not found' });
      }

      const isAuthorized =
        team.teamIC?.toString() === userId ||
        team.members.some((m) => m.toString() === userId);
      if (!isAuthorized) {
        console.warn('⚠️ [CloseCase] Unauthorized user:', { userId, caseId: caseDoc.caseId });
        await Log.create({
          type: 'AUTH_ERROR',
          message: `Unauthorized attempt to close case ${caseDoc.caseId}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(403).json({ message: 'Not authorized to close this case' });
      }

      // Check if case is in Served status and orderDateTime is reached
      if (caseDoc.status !== 'Served') {
        console.warn('⚠️ [CloseCase] Case not in Served status:', {
          caseId: caseDoc.caseId,
          status: caseDoc.status,
        });
        return res.status(400).json({
          message: 'Case must be in Served status to be closed',
          currentStatus: caseDoc.status,
        });
      }

      if (!caseDoc.orderDateTime || new Date() < new Date(caseDoc.orderDateTime)) {
        console.warn('⚠️ [CloseCase] Order date/time not reached:', {
          caseId: caseDoc.caseId,
          orderDateTime: caseDoc.orderDateTime,
        });
        return res.status(400).json({
          message: 'Cannot close case before order date/time is reached',
          orderDateTime: caseDoc.orderDateTime,
        });
      }

      // Prepare attachment
      const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
      const attachment = {
        fileName: file.originalname,
        fileUrl: `${baseUrl}/Uploads/attachments/${file.filename}`,
        fileType: file.mimetype.split('/').pop(),
        uploadedBy: userId,
        uploadedAt: new Date(),
      };

      // Update case
      caseDoc.status = 'Case Closed';
      caseDoc.modeOfTrial = modeOfTrial;
      caseDoc.attachments.push(attachment);
      caseDoc.closedBy = userId;
      caseDoc.closedAt = new Date();

      await caseDoc.save({ validateBeforeSave: false });

      // Log action in Investigator model
      try {
        await Investigator.findOneAndUpdate(
          { _id: userId },
          { $push: { actions: { caseId: id, action: 'close-case', timestamp: new Date() } } },
          { new: true }
        );
        console.log('📝 [CloseCase] Action logged in Investigator model:', {
          userId,
          caseId: caseDoc.caseId,
          action: 'close-case',
        });
      } catch (err) {
        console.warn('⚠️ [CloseCase] Failed to log action:', err.message);
      }

      // Populate response
      await caseDoc.populate([
        { path: 'investigationTeam', select: 'teamName' },
        { path: 'closedBy', select: 'name' },
        { path: 'servedBy', select: 'name' },
        { path: 'comments.createdBy', select: 'name' },
      ]);

      console.log('✅ [CloseCase] Case closed:', {
        caseId: caseDoc.caseId,
        modeOfTrial,
        documentType,
        attachment: attachment.fileName,
        closedBy: userId,
        status: caseDoc.status,
        timestamp: new Date().toISOString(),
      });

      // Emit Socket.IO event
      const io = req.app.get('io');
      if (io) {
        io.emit('caseUpdated');
        console.log('📡 [CloseCase] Emitted caseUpdated event:', { caseId: caseDoc.caseId });
      } else {
        console.warn('⚠️ [CloseCase] Socket.IO not initialized');
      }

      res.status(200).json({
        message: `Case ${caseDoc.caseId} closed successfully with ${modeOfTrial} and ${documentType}`,
        case: caseDoc,
      });
    } catch (err) {
      if (err.name === 'ValidationError') {
        console.warn('⚠️ [CloseCase] Validation error:', {
          errors: Object.values(err.errors).map((e) => e.message),
          caseId: req.params.id,
        });
        return res.status(400).json({
          message: 'Validation failed',
          errors: Object.values(err.errors).map((e) => e.message),
        });
      }
      sendError(res, 'Failed to close case', err);
    }
  }
);

// PUT /:id - Update case (assign team and status)
router.put(
  '/:id',
  authMiddleware,
  upload.single('taskingLetter'),
  async (req, res) => {
    try {
      console.log('📥 [UpdateCase] Request:', {
        params: req.params,
        body: req.body,
        userId: req.user.id,
        timestamp: new Date().toISOString(),
      });

      const io = req.app.get('io');
      if (!io) {
        return sendError(res, 'Socket.IO not initialized', new Error('Socket.IO instance not found'), 500);
      }

      const { id } = req.params;
      const { investigationTeam, status } = req.body;
      const taskingLetter = req.file ? req.file.path : null;
      const userId = req.user.id;

      // Validate case ID
      if (!mongoose.Types.ObjectId.isValid(id)) {
        console.warn('⚠️ [UpdateCase] Invalid case ID:', id);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid case ID: ${id}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Valid case ID is required' });
      }

      // Validate required fields
      if (!investigationTeam || !status) {
        console.warn('⚠️ [UpdateCase] Missing required fields:', { investigationTeam, status });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Missing required fields: investigationTeam=${investigationTeam}, status=${status}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'investigationTeam and status are required' });
      }

      // Normalize and validate status
      const normalizedStatus = validStatuses.find((s) => s.toLowerCase() === status.toLowerCase().trim());
      if (!normalizedStatus) {
        console.warn('⚠️ [UpdateCase] Invalid status:', status);
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status: ${status}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({
          message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        });
      }

      // Find case
      const caseDoc = await Case.findById(id);
      if (!caseDoc) {
        console.warn('⚠️ [UpdateCase] Case not found:', id);
        await Log.create({
          type: 'NOT_FOUND',
          message: `Case not found: ${id}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(404).json({ message: 'Case not found' });
      }

      // Validate investigation team
      const team = await Team.findById(investigationTeam);
      if (!team) {
        console.warn('⚠️ [UpdateCase] Team not found:', investigationTeam);
        await Log.create({
          type: 'NOT_FOUND',
          message: `Investigation team not found: ${investigationTeam}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(404).json({ message: 'Investigation team not found' });
      }

      // Validate status transition
      if (caseDoc.status === 'New' && normalizedStatus !== 'Under Investigation') {
        console.warn('⚠️ [UpdateCase] Invalid status transition from New:', { newStatus: normalizedStatus });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status transition from New to ${normalizedStatus}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'New cases can only be set to Under Investigation' });
      }
      if (caseDoc.status !== 'New' && !['Under Investigation', 'Pending Legal Approval'].includes(normalizedStatus)) {
        console.warn('⚠️ [UpdateCase] Invalid status transition:', { current: caseDoc.status, new: normalizedStatus });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status transition from ${caseDoc.status} to ${normalizedStatus}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Invalid status transition' });
      }

      // Update case
      const update = { investigationTeam, status: normalizedStatus };
      if (taskingLetter) update.taskingLetter = taskingLetter;

      Object.assign(caseDoc, update);
      await caseDoc.save();

      // Fetch updated case with populated investigationTeam
      const updatedCase = await Case.findById(id).populate({
        path: 'investigationTeam',
        select: 'teamName teamIC members',
        populate: [
          { path: 'teamIC', select: 'name rank serviceNumber email' },
          { path: 'members', select: 'name rank serviceNumber email' },
        ],
      });

      // Send email notifications to investigation team
      if (updatedCase.investigationTeam && process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
        const taskingLetterUrl = updatedCase.taskingLetter
          ? `${baseUrl}/${updatedCase.taskingLetter.replace(/\\/g, '/')}`
          : 'Not provided';
        const taskingLetterPath = updatedCase.taskingLetter && fs.existsSync(updatedCase.taskingLetter)
          ? updatedCase.taskingLetter
          : null;

        const caseDetails = `
          <p><strong>Case ID:</strong> ${updatedCase.caseId}</p>
          <p><strong>Offence:</strong> ${updatedCase.offence || 'Not specified'}</p>
          <p><strong>Tasking Date:</strong> ${updatedCase.taskingDate ? new Date(updatedCase.taskingDate).toLocaleDateString() : 'Not specified'}</p>
          <p><strong>Service Number:</strong> ${updatedCase.serviceNumber || 'Not specified'}</p>
          <p><strong>Rank:</strong> ${updatedCase.rank || 'Not specified'}</p>
          <p><strong>Name:</strong> ${updatedCase.name || 'Not specified'}</p>
          <p><strong>Description:</strong> ${updatedCase.description || 'Not specified'}</p>
          <p><strong>Tasking Letter:</strong> ${taskingLetterUrl !== 'Not provided' ? `<a href="${taskingLetterUrl}">View Tasking Letter</a>` : 'Not provided'}</p>
        `;

        const team = updatedCase.investigationTeam;
        const teamIC = team.teamIC;
        const members = team.members || [];

        // Email to Team IC
        if (teamIC?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teamIC.email)) {
          try {
            const membersList = members.length > 0
              ? members.map(m => `<li>${m.name} (${m.rank}, ${m.serviceNumber})</li>`).join('')
              : '<li>No members assigned</li>';
            const subject = `Case ${updatedCase.caseId} Assigned to ${team.teamName} (Team IC)`;
            const html = `
              <p>Dear ${teamIC.name || 'Team IC'},</p>
              <p>You have been assigned as the Team IC for Case ${updatedCase.caseId}.</p>
              <h3>Case Details:</h3>
              ${caseDetails}
              <h3>Team Members:</h3>
              <ul>${membersList}</ul>
              <p>Please review the case details and coordinate with your team.</p>
            `;
            const mailOptions = {
              from: `"Incident System" <${process.env.GMAIL_USER}>`,
              to: teamIC.email,
              subject,
              html,
            };
            if (taskingLetterPath) {
              mailOptions.attachments = [{
                filename: path.basename(taskingLetterPath),
                path: taskingLetterPath,
              }];
            }
            await transporter.sendMail(mailOptions);
            console.log('📧 [UpdateCase] Email sent to Team IC:', {
              caseId: updatedCase.caseId,
              recipient: teamIC.email,
              timestamp: new Date().toISOString(),
            });
          } catch (emailErr) {
            console.error('❌ [UpdateCase] Email failed for Team IC:', {
              caseId: updatedCase.caseId,
              recipient: teamIC.email,
              error: emailErr.message,
              timestamp: new Date().toISOString(),
            });
          }
        } else {
          console.warn('⚠️ [UpdateCase] No valid email for Team IC:', {
            caseId: updatedCase.caseId,
            teamIC: teamIC?._id || 'Not set',
            timestamp: new Date().toISOString(),
          });
        }

        // Emails to Team Members
        const validMembers = members.filter(m => m.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
        for (const member of validMembers) {
          try {
            const otherMembers = members.filter(m => m._id.toString() !== member._id.toString());
            const membersList = otherMembers.length > 0
              ? otherMembers.map(m => `<li>${m.name} (${m.rank}, ${m.serviceNumber})</li>`).join('')
              : '<li>No other members assigned</li>';
            const subject = `Case ${updatedCase.caseId} Assigned to ${team.teamName}`;
            const html = `
              <p>Dear ${member.name || 'Team Member'},</p>
              <p>Your team, ${team.teamName}, has been assigned to Case ${updatedCase.caseId}.</p>
              <h3>Case Details:</h3>
              ${caseDetails}
              <h3>Team IC:</h3>
              <p>${teamIC?.name || 'Not specified'} (${teamIC?.rank || 'N/A'}, ${teamIC?.serviceNumber || 'N/A'})</p>
              <h3>Team Members:</h3>
              <ul>${membersList}</ul>
              <p>Please coordinate with your Team IC and review the case details.</p>
            `;
            const mailOptions = {
              from: `"Incident System" <${process.env.GMAIL_USER}>`,
              to: member.email,
              subject,
              html,
            };
            if (taskingLetterPath) {
              mailOptions.attachments = [{
                filename: path.basename(taskingLetterPath),
                path: taskingLetterPath,
              }];
            }
            await transporter.sendMail(mailOptions);
            console.log('📧 [UpdateCase] Email sent to Team Member:', {
              caseId: updatedCase.caseId,
              recipient: member.email,
              timestamp: new Date().toISOString(),
            });
          } catch (emailErr) {
            console.error('❌ [UpdateCase] Email failed for Team Member:', {
              caseId: updatedCase.caseId,
              recipient: member.email,
              error: emailErr.message,
              timestamp: new Date().toISOString(),
            });
          }
        }

        if (validMembers.length === 0 && (!teamIC?.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teamIC.email))) {
          console.warn('⚠️ [UpdateCase] No valid recipients for email:', {
            caseId: updatedCase.caseId,
            smtpConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
            timestamp: new Date().toISOString(),
          });
        }
      } else {
        console.warn('⚠️ [UpdateCase] No email sent:', {
          caseId: updatedCase.caseId,
          investigationTeam: updatedCase.investigationTeam ? 'Set' : 'Not set',
          smtpConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
          timestamp: new Date().toISOString(),
        });
      }

      // Log the update action
      await Log.create({
        type: 'CASE_UPDATE',
        message: `Case ${updatedCase.caseId} updated to status ${normalizedStatus} by user ${userId}`,
        user: userId,
        ip: req.ip,
      });

      console.log('✅ [UpdateCase] Case updated:', {
        caseId: updatedCase.caseId,
        status: updatedCase.status,
        investigationTeam: updatedCase.investigationTeam ? updatedCase.investigationTeam.teamName : null,
        timestamp: new Date().toISOString(),
      });

      // Fetch the updated case for response
      const responseCase = await Case.findById(id).populate('investigationTeam', 'teamName');
      io.emit('caseUpdated');
      res.status(200).json({ message: 'Case updated', case: responseCase });
    } catch (err) {
      if (err.name === 'ValidationError') {
        console.warn('⚠️ [UpdateCase] Validation error:', {
          errors: Object.values(err.errors).map((e) => e.message),
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Validation error: ${Object.values(err.errors).map((e) => e.message).join(', ')}`,
          user: req.user.id,
          ip: req.ip,
        });
        return res.status(400).json({
          message: 'Validation failed',
          errors: Object.values(err.errors).map((e) => e.message),
        });
      }
      sendError(res, 'Failed to update case', err);
    }
  }
);

// Update Case Status
router.put('/:id/updateCaseStatus', authMiddleware, async (req, res) => {
  try {
    console.log('📥 [UpdateCaseStatus] Request:', {
      params: req.params,
      body: req.body,
      userId: req.user.id,
      userRole: req.user.role || 'investigator',
      timestamp: new Date().toISOString(),
    });

    const io = req.app.get('io');
    if (!io) {
      return sendError(res, 'Socket.IO not initialized', new Error('Socket.IO instance not found'), 500);
    }

    const { id } = req.params;
    const { status, rejectionReason, remark } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role || 'investigator';

    // Validate case ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid case ID:', id);
      await Log.create({
        type: 'VALIDATION_ERROR',
        message: `Invalid case ID: ${id}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(400).json({ message: 'Valid case ID is required' });
    }

    // Validate status
    const normalizedStatus = validStatuses.find(
      (s) => s.toLowerCase() === status?.toLowerCase()?.trim()
    );
    if (!normalizedStatus) {
      console.warn('⚠️ [UpdateCaseStatus] Invalid status:', status);
      await Log.create({
        type: 'VALIDATION_ERROR',
        message: `Invalid status: ${status}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(400).json({
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    // Find case
    const caseDoc = await Case.findById(id);
    if (!caseDoc) {
      console.warn('⚠️ [UpdateCaseStatus] Case not found:', id);
      await Log.create({
        type: 'NOT_FOUND',
        message: `Case not found: ${id}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(404).json({ message: 'Case not found' });
    }

    // Authorization
    let isAuthorized = false;
    if (userRole === 'legal') {
      isAuthorized = true;
    } else if (caseDoc.investigationTeam) {
      const team = await Team.findById(caseDoc.investigationTeam);
      if (!team) {
        console.warn('⚠️ [UpdateCaseStatus] Team not found:', caseDoc.investigationTeam);
        await Log.create({
          type: 'NOT_FOUND',
          message: `Investigation team not found: ${caseDoc.investigationTeam}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(404).json({ message: 'Investigation team not found' });
      }
      isAuthorized =
        team.teamIC?.toString() === userId ||
        team.members.some((m) => m.toString() === userId);
    }

    if (!isAuthorized) {
      console.warn('⚠️ [UpdateCaseStatus] Unauthorized user:', {
        userId,
        userRole,
        caseId: caseDoc.caseId,
      });
      await Log.create({
        type: 'AUTH_ERROR',
        message: `Unauthorized attempt to update case ${caseDoc.caseId}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(403).json({ message: 'User not authorized to update this case' });
    }

    // Status restrictions for non-legal users
    if (userRole !== 'legal') {
      const allowedStatuses = ['Pending', 'Under Investigation', 'Pending Legal Approval', 'Served'];
      if (!allowedStatuses.includes(normalizedStatus)) {
        console.warn('⚠️ [UpdateCaseStatus] Invalid status for non-legal user:', {
          status: normalizedStatus,
          userRole,
          caseId: caseDoc.caseId,
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status for non-legal user: ${normalizedStatus}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(403).json({
          message: `Non-legal users can only update to: ${allowedStatuses.join(', ')}`,
        });
      }
      if (caseDoc.status === 'Pending Legal Approval' && normalizedStatus !== 'Pending Legal Approval') {
        console.warn('⚠️ [UpdateCaseStatus] Invalid status change from Pending Legal Approval:', {
          currentStatus: caseDoc.status,
          newStatus: normalizedStatus,
          userRole,
          caseId: caseDoc.caseId,
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Non-legal user attempted to change status from Pending Legal Approval to ${normalizedStatus}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(403).json({
          message: 'Only legal users can change status from Pending Legal Approval',
        });
      }
    } else {
      // Legal user restrictions
      if (caseDoc.status !== 'Pending Legal Approval') {
        console.warn('⚠️ [UpdateCaseStatus] Case not in Pending Legal Approval:', {
          currentStatus: caseDoc.status,
          userRole,
          caseId: caseDoc.caseId,
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Legal user attempted to update case not in Pending Legal Approval: ${caseDoc.status}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({
          message: 'Legal users can only act on cases in Pending Legal Approval status',
        });
      }
      if (!['Approved', 'Under Investigation'].includes(normalizedStatus)) {
        console.warn('⚠️ [UpdateCaseStatus] Invalid status for legal user:', {
          currentStatus: caseDoc.status,
          newStatus: normalizedStatus,
          userRole,
          caseId: caseDoc.caseId,
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Invalid status for legal user: ${normalizedStatus}`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({
          message: 'Legal users can only set to Approved or Under Investigation',
        });
      }
    }

    // Validate Served status
    if (normalizedStatus === 'Served' && caseDoc.status !== 'Approved') {
      console.warn('⚠️ [UpdateCaseStatus] Cannot mark as Served unless Approved:', {
        currentStatus: caseDoc.status,
        caseId: caseDoc.caseId,
      });
      await Log.create({
        type: 'VALIDATION_ERROR',
        message: `Cannot set status to Served; case not Approved: ${caseDoc.status}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(403).json({ message: 'Case must be Approved to be marked as Served' });
    }

    // Prepare update
    const update = { status: normalizedStatus };
    const commentText = (rejectionReason || remark || '').trim();
    if (commentText) {
      if (commentText.length > 500) {
        console.warn('⚠️ [UpdateCaseStatus] Comment too long:', {
          caseId: caseDoc.caseId,
          length: commentText.length,
        });
        await Log.create({
          type: 'VALIDATION_ERROR',
          message: `Comment too long: ${commentText.length} characters`,
          user: userId,
          ip: req.ip,
        });
        return res.status(400).json({ message: 'Comment cannot exceed 500 characters' });
      }
      update.rejectionReason = commentText;
      caseDoc.comments = caseDoc.comments || [];
      caseDoc.comments.push({
        text: commentText,
        createdBy: userId,
        createdAt: new Date(),
        type: 'update',
      });
    } else {
      update.rejectionReason = null;
    }

    if (normalizedStatus === 'Served') {
      update.servedBy = userId;
      update.servedAt = new Date();
      if (!caseDoc.orderDateTime) {
        update.orderDateTime = new Date();
      }
    }

    // Update case
    Object.assign(caseDoc, update);
    const updated = await caseDoc.save();

    // Send email notifications for legal users (approval/disapproval)
    if (userRole === 'legal' && ['Approved', 'Under Investigation'].includes(normalizedStatus)) {
      if (caseDoc.investigationTeam && process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        const team = await Team.findById(caseDoc.investigationTeam).populate([
          { path: 'teamIC', select: 'name rank serviceNumber email' },
          { path: 'members', select: 'name rank serviceNumber email' },
        ]);
        if (!team) {
          console.warn('⚠️ [UpdateCaseStatus] Team not found for notification:', {
            caseId: caseDoc.caseId,
            teamId: caseDoc.investigationTeam,
          });
          await Log.create({
            type: 'NOT_FOUND',
            message: `Team not found for notification: ${caseDoc.investigationTeam}`,
            user: userId,
            ip: req.ip,
          });
        } else {
          const baseUrl = process.env.BASE_URL || 'http://localhost:5000';
          const caseDetails = `
            <p><strong>Case ID:</strong> ${caseDoc.caseId}</p>
            <p><strong>Offence:</strong> ${caseDoc.offence || 'Not specified'}</p>
            <p><strong>Tasking Date:</strong> ${caseDoc.taskingDate ? new Date(caseDoc.taskingDate).toLocaleDateString() : 'Not specified'}</p>
            <p><strong>Service Number:</strong> ${caseDoc.serviceNumber || 'Not specified'}</p>
            <p><strong>Rank:</strong> ${caseDoc.rank || 'Not specified'}</p>
            <p><strong>Name:</strong> ${caseDoc.name || 'Not specified'}</p>
            <p><strong>Description:</strong> ${caseDoc.description || 'Not specified'}</p>
            <p><strong>Status:</strong> ${normalizedStatus}</p>
            ${commentText && normalizedStatus === 'Under Investigation' ? `<p><strong>Rejection Reason:</strong> ${commentText}</p>` : ''}
          `;

          const teamIC = team.teamIC;
          const members = team.members || [];

          // Email to Team IC
          if (teamIC?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teamIC.email)) {
            try {
              const membersList = members.length > 0
                ? members.map(m => `<li>${m.name} (${m.rank}, ${m.serviceNumber})</li>`).join('')
                : '<li>No members assigned</li>';
              const subject = `Case ${caseDoc.caseId} ${normalizedStatus === 'Approved' ? 'Approved' : 'Disapproved'}`;
              const html = `
                <p>Dear ${teamIC.name || 'Team IC'},</p>
                <p>Case ${caseDoc.caseId} has been ${normalizedStatus === 'Approved' ? 'approved' : 'disapproved'} by the legal team.</p>
                <h3>Case Details:</h3>
                ${caseDetails}
                <h3>Team Members:</h3>
                <ul>${membersList}</ul>
                <p>${normalizedStatus === 'Approved' ? 'Please proceed with the next steps.' : 'Please review the rejection reason and take necessary actions.'}</p>
              `;
              await transporter.sendMail({
                from: `"Incident System" <${process.env.GMAIL_USER}>`,
                to: teamIC.email,
                subject,
                html,
              });
              console.log('📧 [UpdateCaseStatus] Email sent to Team IC:', {
                caseId: caseDoc.caseId,
                recipient: teamIC.email,
                status: normalizedStatus,
                timestamp: new Date().toISOString(),
              });
              await Log.create({
                type: 'EMAIL_SENT',
                message: `Email sent to Team IC for case ${caseDoc.caseId} (${normalizedStatus})`,
                user: userId,
                ip: req.ip,
              });
            } catch (emailErr) {
              console.error('❌ [UpdateCaseStatus] Email failed for Team IC:', {
                caseId: caseDoc.caseId,
                recipient: teamIC.email,
                status: normalizedStatus,
                error: emailErr.message,
                timestamp: new Date().toISOString(),
              });
              await Log.create({
                type: 'EMAIL_ERROR',
                message: `Failed to send email to Team IC for case ${caseDoc.caseId}: ${emailErr.message}`,
                user: userId,
                ip: req.ip,
              });
            }
          }

          // Emails to Team Members
          const validMembers = members.filter(m => m.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
          for (const member of validMembers) {
            try {
              const otherMembers = members.filter(m => m._id.toString() !== member._id.toString());
              const membersList = otherMembers.length > 0
                ? otherMembers.map(m => `<li>${m.name} (${m.rank}, ${m.serviceNumber})</li>`).join('')
                : '<li>No other members assigned</li>';
              const subject = `Case ${caseDoc.caseId} ${normalizedStatus === 'Approved' ? 'Approved' : 'Disapproved'}`;
              const html = `
                <p>Dear ${member.name || 'Team Member'},</p>
                <p>Case ${caseDoc.caseId} has been ${normalizedStatus === 'Approved' ? 'approved' : 'disapproved'} by the legal team.</p>
                <h3>Case Details:</h3>
                ${caseDetails}
                <h3>Team IC:</h3>
                <p>${teamIC?.name || 'Not specified'} (${teamIC?.rank || 'N/A'}, ${teamIC?.serviceNumber || 'N/A'})</p>
                <h3>Team Members:</h3>
                <ul>${membersList}</ul>
                <p>${normalizedStatus === 'Approved' ? 'Please coordinate with your Team IC for next steps.' : 'Please review the rejection reason and coordinate with your Team IC.'}</p>
              `;
              await transporter.sendMail({
                from: `"Incident System" <${process.env.GMAIL_USER}>`,
                to: member.email,
                subject,
                html,
              });
              console.log('📧 [UpdateCaseStatus] Email sent to Team Member:', {
                caseId: caseDoc.caseId,
                recipient: member.email,
                status: normalizedStatus,
                timestamp: new Date().toISOString(),
              });
              await Log.create({
                type: 'EMAIL_SENT',
                message: `Email sent to team member ${member.email} for case ${caseDoc.caseId} (${normalizedStatus})`,
                user: userId,
                ip: req.ip,
              });
            } catch (emailErr) {
              console.error('❌ [UpdateCaseStatus] Email failed for Team Member:', {
                caseId: caseDoc.caseId,
                recipient: member.email,
                status: normalizedStatus,
                error: emailErr.message,
                timestamp: new Date().toISOString(),
              });
              await Log.create({
                type: 'EMAIL_ERROR',
                message: `Failed to send email to team member ${member.email} for case ${caseDoc.caseId}: ${emailErr.message}`,
                user: userId,
                ip: req.ip,
              });
            }
          }

          if (validMembers.length === 0 && (!teamIC?.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teamIC.email))) {
            console.warn('⚠️ [UpdateCaseStatus] No valid email recipients:', {
              caseId: caseDoc.caseId,
              status: normalizedStatus,
              smtpConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
              timestamp: new Date().toISOString(),
            });
            await Log.create({
              type: 'EMAIL_ERROR',
              message: `No valid email recipients for case ${caseDoc.caseId} notification`,
              user: userId,
              ip: req.ip,
            });
          }
        }
      } else {
        console.warn('⚠️ [UpdateCaseStatus] Email notification skipped:', {
          caseId: caseDoc.caseId,
          investigationTeam: caseDoc.investigationTeam ? 'Set' : 'Not set',
          smtpConfigured: !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
          timestamp: new Date().toISOString(),
        });
      }
    }

    // Log investigator action
    try {
      await Investigator.findOneAndUpdate(
        { _id: userId },
        { $push: { actions: { caseId: id, action: `update-status-${normalizedStatus}`, timestamp: new Date() } } },
        { new: true }
      );
      console.log('📝 [UpdateCaseStatus] Action logged:', {
        caseId: caseDoc.caseId,
        action: `update-status-${normalizedStatus}`,
      });
    } catch (err) {
      console.warn('⚠️ [UpdateCaseStatus] Failed to log action:', {
        caseId: caseDoc.caseId,
        error: err.message,
      });
    }

    // Populate response
    await updated.populate([
      { path: 'investigationTeam', select: 'teamName' },
      { path: 'closedBy', select: 'name' },
      { path: 'servedBy', select: 'name' },
      { path: 'comments.createdBy', select: 'name' },
    ]);

    console.log('✅ [UpdateCaseStatus] Case updated:', {
      caseId: updated.caseId,
      status: updated.status,
      rejectionReason: updated.rejectionReason || null,
      updatedBy: userId,
      userRole,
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
      await Log.create({
        type: 'VALIDATION_ERROR',
        message: `Validation error: ${Object.values(err.errors).map((e) => e.message).join(', ')}`,
        user: req.user.id,
        ip: req.ip,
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
      role: req.user.role,
      timestamp: new Date().toISOString(),
    });

    const { id } = req.params;
    const { orderDateTime } = req.body;
    const userId = req.user.id;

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

    // Authorization: Only users with role 'co' can set orderDateTime
    if (req.user.role !== 'co') {
      console.warn('⚠️ [SetOrderDateTime] Unauthorized user:', {
        userId,
        role: req.user.role,
        caseId: caseDoc.caseId,
      });
      await Log.create({
        type: 'AUTH_ERROR',
        message: `Unauthorized attempt to set order date/time for case ${caseDoc.caseId} by user ${userId} with role ${req.user.role}`,
        user: userId,
        ip: req.ip,
      });
      return res.status(403).json({ 
        message: 'Only users with role CO can set order date/time',
        userId,
        role: req.user.role,
      });
    }

    // Store old orderDateTime for logging
    const oldOrderDateTime = caseDoc.orderDateTime ? caseDoc.orderDateTime.toISOString() : null;
    const isNewOrderDateTime = !caseDoc.orderDateTime;

    // Update orderDateTime and servedBy
    caseDoc.orderDateTime = parsedDate;
    caseDoc.servedBy = userId;

    await caseDoc.save({ validateBeforeSave: false });

    console.log('✅ [SetOrderDateTime] Order date updated successfully:', {
      caseId: caseDoc.caseId,
      isNewOrderDateTime,
      oldOrderDateTime,
      newOrderDateTime: caseDoc.orderDateTime.toISOString(),
      servedBy: userId,
      timestamp: new Date().toISOString(),
    });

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

    await caseDoc.populate([
      { path: 'investigationTeam', select: 'teamName' },
      { path: 'closedBy', select: 'name' },
      { path: 'servedBy', select: 'name' },
      { path: 'comments.createdBy', select: 'name' },
    ]);

    const io = req.app.get('io');
    if (io) {
      io.emit('caseUpdated');
      console.log('📡 [SetOrderDateTime] Emitted caseUpdated event:', { caseId: caseDoc.caseId });
    } else {
      console.warn('⚠️ [SetOrderDateTime] Socket.IO not initialized');
    }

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
  router.use((req, res, next) => {
    req.app.set('io', io);
    next();
  });
  return router;
};