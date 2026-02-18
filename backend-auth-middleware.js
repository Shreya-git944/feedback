// FILE: backend/middleware/authMiddleware.js
// Purpose: Protect routes that require authentication

const jwt = require('jsonwebtoken');

const config = {
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
};

/**
 * Verify JWT token from Authorization header
 * Expected format: Authorization: Bearer {token}
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(403).json({ 
      success: false,
      message: 'No token provided. Please log in.' 
    });
  }

  jwt.verify(token, config.jwtSecret, (err, decoded) => {
    if (err) {
      console.error('Token verification error:', err.message);
      return res.status(401).json({ 
        success: false,
        message: 'Invalid or expired token. Please log in again.' 
      });
    }

    // Attach user info to request object
    req.userId = decoded.userId;
    req.userEmail = decoded.email;
    req.user = decoded;

    next();
  });
};

/**
 * Optional: Check if user is logged in, but don't fail if not
 */
const checkAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader ? authHeader.split(' ')[1] : null;

  if (token) {
    jwt.verify(token, config.jwtSecret, (err, decoded) => {
      if (!err) {
        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        req.user = decoded;
      }
    });
  }

  next();
};

/**
 * Generate JWT token
 */
const generateToken = (userId, email) => {
  return jwt.sign(
    { userId, email },
    config.jwtSecret,
    { expiresIn: '24h' }
  );
};

module.exports = {
  verifyToken,
  checkAuth,
  generateToken
};
