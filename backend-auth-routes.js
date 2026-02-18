// FILE: backend/routes/auth.routes.js
// Purpose: Handle Google OAuth login and authentication

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { generateToken } = require('../middleware/authMiddleware');

// Initialize Google OAuth client
const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/auth/google/callback'
);

/**
 * POST /api/auth/google/callback
 * Google OAuth callback - receives ID token from frontend
 * Verifies token and returns JWT for app authentication
 */
router.post('/auth/google/callback', async (req, res) => {
  try {
    const { token: googleToken } = req.body;

    if (!googleToken) {
      return res.status(400).json({
        success: false,
        message: 'No Google token provided'
      });
    }

    // Verify Google token
    const ticket = await googleClient.verifyIdToken({
      idToken: googleToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    // IMPORTANT: In production, find or create user in MongoDB
    // For now, generate app token with Google info
    const appToken = generateToken(googleId, email);

    res.json({
      success: true,
      token: appToken,
      user: {
        id: googleId,
        email,
        name,
        picture
      },
      message: 'Login successful'
    });

  } catch (error) {
    console.error('Google OAuth error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
});

/**
 * POST /api/auth/logout
 * Log out user (client-side primarily deletes token)
 */
router.post('/auth/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully. Please delete the token from client.'
  });
});

/**
 * GET /api/auth/verify
 * Verify if current token is valid
 */
router.get('/auth/verify', (req, res) => {
  const token = req.headers['authorization']?.split(' ')[1];

  if (!token) {
    return res.status(403).json({
      success: false,
      message: 'No token provided'
    });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret', (err, decoded) => {
    if (err) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }

    res.json({
      success: true,
      user: {
        id: decoded.userId,
        email: decoded.userEmail
      }
    });
  });
});

module.exports = router;
