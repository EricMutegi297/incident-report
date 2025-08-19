const express = require('express');
const router = express.Router();
const Case = require('../models/Case');
const authMiddleware = require('../middleware/auth');

// Utility function to get date range based on filter
const getDateFilter = (filter) => {
  const now = new Date();
  let startDate;

  switch (filter) {
    case 'daily':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'weekly':
      startDate = new Date(now.setDate(now.getDate() - 7));
      break;
    case 'monthly':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'yearly':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      return {}; // no filter
  }

  return { createdAt: { $gte: startDate } };
};

// @route   GET /api/cases/stats?filter=monthly
// @desc    Get incident statistics with optional time filter
// @access  Private
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const filter = req.query.filter || 'all';
    const match = getDateFilter(filter);

    const [totalIncidents, newIncidents, underInvestigation, pendingIncidents, completedIncidents] =
      await Promise.all([
        Case.countDocuments(match),
        Case.countDocuments({ ...match, status: 'New' }),
        Case.countDocuments({ ...match, status: 'Under Investigation' }),
        Case.countDocuments({ ...match, status: 'Pending' }),
        Case.countDocuments({ ...match, status: 'Case Closed' }),
      ]);

    res.json({
      totalIncidents,
      newIncidents,
      underInvestigation,
      pendingIncidents,
      completedIncidents,
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
