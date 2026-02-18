// FILE: backend/server.js
// Purpose: Main Express server with auth middleware setup

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

// Import routes and middleware
const authRoutes = require('./routes/auth.routes');
const { verifyToken } = require('./middleware/authMiddleware');

const app = express();

// ========== CORS CONFIGURATION ==========
const allowedOrigins = [
  'http://localhost:3000',           // Frontend dev
  'http://localhost:5173',           // Vite dev server
  process.env.FRONTEND_URL           // Production frontend (from .env)
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// ========== MIDDLEWARE ==========
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ========== MONGODB CONNECTION ==========
mongoose
  .connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  })
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ========== AUTH ROUTES ==========
// These are PUBLIC - no auth required
app.use('/api', authRoutes);

// ========== PROTECTED ROUTES EXAMPLE ==========

// GET dashboard data (requires authentication)
app.get('/api/dashboard', verifyToken, (req, res) => {
  res.json({
    success: true,
    message: 'Dashboard data (protected)',
    userId: req.userId,
    userEmail: req.userEmail
  });
});

// GET user events (requires authentication)
app.get('/api/events', verifyToken, async (req, res) => {
  try {
    // Query events where owner == req.userId
    const events = []; // Replace with database query
    
    res.json({
      success: true,
      events
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST create event (requires authentication)
app.post('/api/events', verifyToken, async (req, res) => {
  try {
    const { title, description } = req.body;
    const ownerId = req.userId;

    // Create event in database
    const newEvent = {
      title,
      description,
      ownerId,
      createdAt: new Date()
    };

    // Save to database...

    res.status(201).json({
      success: true,
      message: 'Event created',
      event: newEvent
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ========== PUBLIC ROUTES EXAMPLE ==========

// GET specific event (public - no auth needed)
app.get('/api/events/:eventId', async (req, res) => {
  try {
    const { eventId } = req.params;
    
    // Query event from database
    const event = {}; // Replace with database query

    res.json({
      success: true,
      event
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST feedback (public - no auth needed)
app.post('/api/feedback', async (req, res) => {
  try {
    const { eventId, responses, textFeedback } = req.body;

    // Save feedback to database
    const newFeedback = {
      eventId,
      responses,
      textFeedback,
      submittedAt: new Date()
    };

    res.status(201).json({
      success: true,
      message: 'Feedback submitted',
      feedback: newFeedback
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ========== ERROR HANDLING ==========
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// ========== START SERVER ==========
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`📝 API Base: http://localhost:${PORT}/api\n`);
});

module.exports = app;
