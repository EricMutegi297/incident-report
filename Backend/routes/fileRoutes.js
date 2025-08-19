const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const authMiddleware = require('../middleware/auth');

const sendError = (res, message, error) => {
  console.error(`❌ ${message}:`, error.message);
  res.status(500).json({ message, error: error.message });
};

router.get('/:filename', authMiddleware, (req, res) => {
  try {
    console.log('📥 [ServeTaskingLetter] Request:', {
      filename: req.params.filename,
      view: req.query.view,
    });

    const { filename } = req.params;
    const { view } = req.query;

    const filePath = path.join(__dirname, '../Uploads/taskingLetters', filename);
    if (!fs.existsSync(filePath)) {
      console.warn('⚠️ [ServeTaskingLetter] File not found:', filePath);
      return res.status(404).json({ message: 'File not found' });
    }

    const fileExtension = path.extname(filename).toLowerCase();
    const contentTypeMap = {
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    const contentType = contentTypeMap[fileExtension] || 'application/octet-stream';

    if (view === 'only') {
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none';");
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      console.log('📄 [ServeTaskingLetter] Serving as view-only:', filePath);
    } else {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', contentType);
      console.log('📄 [ServeTaskingLetter] Serving as downloadable:', filePath);
    }

    res.sendFile(filePath);
  } catch (err) {
    sendError(res, 'Failed to serve tasking letter', err);
  }
});

module.exports = router;