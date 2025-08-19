const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const Log = require('../models/Log');

dotenv.config();

const authMiddleware = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    console.warn('[AuthMiddleware] No token provided', {
      url: req.originalUrl,
      method: req.method,
    });
    await Log.create({
      type: 'AUTH_ERROR',
      message: 'No token provided',
      ip: req.ip,
    });
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  try {
    const secret = process.env.JWT_SECRET || 'fallback_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;

    console.log('[AuthMiddleware] Authenticated user:', {
      id: decoded.id,
      role: decoded.role || 'N/A',
      serviceNumber: decoded.serviceNumber || 'N/A',
      url: req.originalUrl,
      method: req.method,
    });

    await Log.create({
      type: 'ACCESS',
      message: `Accessed ${req.originalUrl} with role ${decoded.role || 'unknown'}`,
      user: decoded.serviceNumber || decoded.id || 'unknown',
      ip: req.ip,
    });

    next();
  } catch (error) {
    console.error('[AuthMiddleware] Invalid token:', {
      error: error.message,
      url: req.originalUrl,
      method: req.method,
    });
    await Log.create({
      type: 'AUTH_ERROR',
      message: `JWT error: ${error.message}`,
      ip: req.ip,
    });
    return res.status(401).json({ message: 'Invalid token' });
  }
};

module.exports = authMiddleware;