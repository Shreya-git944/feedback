const jwt = require('jsonwebtoken');
const initializeFirebaseAdmin = require('../config/firebaseAdmin');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

const extractBearerToken = (authHeader) => {
  if (!authHeader) {
    return null;
  }
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token;
};

const verifyJwtToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return {
      success: true,
      userId: decoded.userId,
      userEmail: decoded.email,
      provider: 'local',
      decoded
    };
  } catch (error) {
    return { success: false };
  }
};

const verifyFirebaseToken = async (token) => {
  try {
    const admin = initializeFirebaseAdmin();
    const decoded = await admin.auth().verifyIdToken(token);
    return {
      success: true,
      userId: decoded.uid,
      userEmail: decoded.email,
      provider: 'google',
      decoded
    };
  } catch (error) {
    return { success: false };
  }
};

const verifyToken = async (req, res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    return res.status(403).json({
      success: false,
      message: 'No token provided. Please log in.'
    });
  }

  const jwtResult = verifyJwtToken(token);
  if (jwtResult.success) {
    req.userId = jwtResult.userId;
    req.userEmail = jwtResult.userEmail;
    req.authProvider = jwtResult.provider;
    req.user = jwtResult.decoded;
    return next();
  }

  const firebaseResult = await verifyFirebaseToken(token);
  if (firebaseResult.success) {
    req.userId = firebaseResult.userId;
    req.userEmail = firebaseResult.userEmail;
    req.authProvider = firebaseResult.provider;
    req.user = firebaseResult.decoded;
    return next();
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid or expired token. Please log in again.'
  });
};

const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      name: user.name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

module.exports = {
  verifyToken,
  generateToken
};
