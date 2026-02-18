const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const { verifyToken } = require('../middleware/authMiddleware');
const Event = require('../models/Event');
const Form = require('../models/Form');
const Question = require('../models/Question');
const Response = require('../models/Response');
const { getEventStats } = require('../services/dashboard.service');

const router = express.Router();

const toObjectId = (value) =>
  mongoose.isValidObjectId(value) ? new mongoose.Types.ObjectId(value) : null;

const generateShareCode = () => crypto.randomBytes(6).toString('hex');

const buildDefaultQuestions = (eventId, formId) => [
  {
    eventId,
    formId,
    type: 'rating',
    label: 'Overall rating',
    required: true,
    minRating: 1,
    maxRating: 5,
    order: 1
  },
  {
    eventId,
    formId,
    type: 'text',
    label: 'Additional comments',
    required: false,
    order: 2
  }
];

const checkEventOwnership = async (eventId, ownerId) => {
  const event = await Event.findById(eventId);
  if (!event) {
    return { ok: false, status: 404, message: 'Event not found.' };
  }
  if (event.ownerId !== ownerId) {
    return { ok: false, status: 403, message: 'Forbidden for this event.' };
  }
  return { ok: true, event };
};

router.post('/events', verifyToken, async (req, res) => {
  try {
    const { title, description = '', eventDate = null, location = '' } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Title is required.' });
    }

    const event = await Event.create({
      ownerId: req.userId,
      title: String(title).trim(),
      description: String(description || '').trim(),
      eventDate: eventDate ? new Date(eventDate) : null,
      location: String(location || '').trim(),
      shareCode: generateShareCode()
    });

    const form = await Form.create({
      eventId: event._id,
      ownerId: req.userId,
      title: `${event.title} Feedback Form`
    });

    await Question.insertMany(buildDefaultQuestions(event._id, form._id));

    return res.status(201).json({
      success: true,
      event: {
        id: event._id,
        ownerId: event.ownerId,
        title: event.title,
        description: event.description,
        eventDate: event.eventDate,
        location: event.location,
        shareCode: event.shareCode
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create event.',
      error: error.message
    });
  }
});

router.get('/events', verifyToken, async (req, res) => {
  try {
    const events = await Event.find({ ownerId: req.userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      events: events.map((event) => ({
        id: event._id,
        title: event.title,
        description: event.description,
        eventDate: event.eventDate,
        location: event.location,
        shareCode: event.shareCode,
        createdAt: event.createdAt
      }))
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch events.',
      error: error.message
    });
  }
});

router.get('/events/:id', async (req, res) => {
  try {
    const eventId = toObjectId(req.params.id);
    if (!eventId) {
      return res.status(400).json({ success: false, message: 'Invalid event id.' });
    }

    const event = await Event.findById(eventId).lean();
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    const form = await Form.findOne({ eventId }).lean();
    const questions = form
      ? await Question.find({ formId: form._id }).sort({ order: 1 }).lean()
      : [];

    return res.json({
      success: true,
      event: {
        id: event._id,
        title: event.title,
        description: event.description,
        eventDate: event.eventDate,
        location: event.location,
        shareCode: event.shareCode
      },
      form: form
        ? {
            id: form._id,
            title: form.title,
            allowTextFeedback: form.allowTextFeedback,
            textFeedbackLabel: form.textFeedbackLabel,
            questions: questions.map((question) => ({
              id: question._id,
              type: question.type,
              label: question.label,
              required: question.required,
              minRating: question.minRating,
              maxRating: question.maxRating,
              order: question.order
            }))
          }
        : null
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch event.',
      error: error.message
    });
  }
});

router.post('/forms', verifyToken, async (req, res) => {
  try {
    const { eventId, title, allowTextFeedback = true, textFeedbackLabel, questions = [] } = req.body;
    const objectEventId = toObjectId(eventId);
    if (!objectEventId) {
      return res.status(400).json({ success: false, message: 'Invalid eventId.' });
    }

    const ownership = await checkEventOwnership(objectEventId, req.userId);
    if (!ownership.ok) {
      return res.status(ownership.status).json({ success: false, message: ownership.message });
    }

    const form = await Form.findOneAndUpdate(
      { eventId: objectEventId },
      {
        eventId: objectEventId,
        ownerId: req.userId,
        title: title || `${ownership.event.title} Feedback Form`,
        allowTextFeedback: Boolean(allowTextFeedback),
        textFeedbackLabel: textFeedbackLabel || 'Additional feedback',
        isActive: true
      },
      { new: true, upsert: true }
    );

    const normalizedQuestions = Array.isArray(questions)
      ? questions
          .map((question, index) => ({
            formId: form._id,
            eventId: objectEventId,
            type: question.type === 'text' ? 'text' : 'rating',
            label: String(question.label || '').trim(),
            required: Boolean(question.required),
            minRating: Number(question.minRating || 1),
            maxRating: Number(question.maxRating || 5),
            order: Number.isFinite(question.order) ? question.order : index + 1
          }))
          .filter((question) => question.label)
      : [];

    await Question.deleteMany({ formId: form._id });
    await Question.insertMany(
      normalizedQuestions.length ? normalizedQuestions : buildDefaultQuestions(objectEventId, form._id)
    );

    const savedQuestions = await Question.find({ formId: form._id }).sort({ order: 1 }).lean();

    return res.status(201).json({
      success: true,
      form: {
        id: form._id,
        eventId: form.eventId,
        title: form.title,
        allowTextFeedback: form.allowTextFeedback,
        textFeedbackLabel: form.textFeedbackLabel,
        questions: savedQuestions.map((question) => ({
          id: question._id,
          type: question.type,
          label: question.label,
          required: question.required,
          minRating: question.minRating,
          maxRating: question.maxRating,
          order: question.order
        }))
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to save form.',
      error: error.message
    });
  }
});

const normalizeLegacyAnswers = (body, questions) => {
  const normalized = [];
  const firstRatingQuestion = questions.find((question) => question.type === 'rating');
  const firstTextQuestion = questions.find((question) => question.type === 'text');

  const ratingValue =
    typeof body.rating === 'number'
      ? body.rating
      : typeof body.responses === 'number'
      ? body.responses
      : null;
  if (firstRatingQuestion && typeof ratingValue === 'number') {
    normalized.push({
      questionId: firstRatingQuestion._id,
      type: 'rating',
      ratingValue,
      textValue: null
    });
  }

  const textValue =
    typeof body.feedback === 'string'
      ? body.feedback
      : typeof body.textFeedback === 'string'
      ? body.textFeedback
      : null;
  if (firstTextQuestion && textValue) {
    normalized.push({
      questionId: firstTextQuestion._id,
      type: 'text',
      ratingValue: null,
      textValue: textValue.trim()
    });
  }

  return normalized;
};

const submitResponseHandler = async (req, res) => {
  try {
    const objectEventId = toObjectId(req.body.eventId);
    if (!objectEventId) {
      return res.status(400).json({ success: false, message: 'Invalid eventId.' });
    }

    const event = await Event.findById(objectEventId).lean();
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    const form = await Form.findOne({ eventId: objectEventId, isActive: true }).lean();
    if (!form) {
      return res.status(404).json({ success: false, message: 'Form not found for this event.' });
    }

    const questions = await Question.find({ formId: form._id }).sort({ order: 1 }).lean();
    const questionMap = new Map(questions.map((question) => [String(question._id), question]));

    const incomingAnswers = Array.isArray(req.body.answers)
      ? req.body.answers
      : normalizeLegacyAnswers(req.body, questions);
    if (!incomingAnswers.length) {
      return res.status(400).json({ success: false, message: 'At least one answer is required.' });
    }

    const answers = [];
    for (const incoming of incomingAnswers) {
      const questionId = toObjectId(incoming.questionId);
      if (!questionId) {
        return res.status(400).json({ success: false, message: 'Invalid questionId in answers.' });
      }

      const question = questionMap.get(String(questionId));
      if (!question) {
        return res.status(400).json({ success: false, message: 'Question does not belong to this form.' });
      }

      if (question.type === 'rating') {
        const ratingValue = Number(incoming.ratingValue);
        if (!Number.isFinite(ratingValue)) {
          return res.status(400).json({ success: false, message: `Rating is required for "${question.label}".` });
        }
        if (ratingValue < question.minRating || ratingValue > question.maxRating) {
          return res.status(400).json({
            success: false,
            message: `Rating for "${question.label}" must be between ${question.minRating} and ${question.maxRating}.`
          });
        }
        answers.push({
          questionId: question._id,
          type: 'rating',
          ratingValue,
          textValue: null
        });
      } else {
        const textValue = incoming.textValue ? String(incoming.textValue).trim() : '';
        if (question.required && !textValue) {
          return res.status(400).json({ success: false, message: `Text answer required for "${question.label}".` });
        }
        answers.push({
          questionId: question._id,
          type: 'text',
          ratingValue: null,
          textValue: textValue || null
        });
      }
    }

    for (const question of questions.filter((item) => item.required)) {
      const hasAnswer = answers.some((answer) => String(answer.questionId) === String(question._id));
      if (!hasAnswer) {
        return res
          .status(400)
          .json({ success: false, message: `Missing required question: "${question.label}".` });
      }
    }

    const ratingAnswers = answers.filter((answer) => answer.type === 'rating');
    const overallRating = ratingAnswers.length
      ? ratingAnswers.reduce((sum, answer) => sum + answer.ratingValue, 0) / ratingAnswers.length
      : null;

    const response = await Response.create({
      eventId: objectEventId,
      formId: form._id,
      answers,
      overallRating,
      submittedAt: new Date()
    });

    return res.status(201).json({
      success: true,
      message: 'Feedback submitted.',
      responseId: response._id
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to submit response.',
      error: error.message
    });
  }
};

router.post('/responses', submitResponseHandler);
router.post('/feedback', submitResponseHandler);

router.get('/responses', verifyToken, async (req, res) => {
  try {
    const objectEventId = toObjectId(req.query.eventId);
    if (!objectEventId) {
      return res.status(400).json({ success: false, message: 'eventId query parameter is required.' });
    }

    const ownership = await checkEventOwnership(objectEventId, req.userId);
    if (!ownership.ok) {
      return res.status(ownership.status).json({ success: false, message: ownership.message });
    }

    const responses = await Response.find({ eventId: objectEventId }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, responses });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch responses.',
      error: error.message
    });
  }
});

router.get('/dashboard', verifyToken, async (req, res) => {
  try {
    const events = await Event.find({ ownerId: req.userId }).sort({ createdAt: -1 }).limit(20).lean();
    const enrichedEvents = [];

    for (const event of events) {
      const stats = await getEventStats(event._id);
      enrichedEvents.push({
        id: event._id,
        title: event.title,
        createdAt: event.createdAt,
        stats
      });
    }

    return res.json({
      success: true,
      userId: req.userId,
      userEmail: req.userEmail,
      events: enrichedEvents
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard.',
      error: error.message
    });
  }
});

router.get('/dashboard/:eventId', verifyToken, async (req, res) => {
  try {
    const objectEventId = toObjectId(req.params.eventId);
    if (!objectEventId) {
      return res.status(400).json({ success: false, message: 'Invalid eventId.' });
    }

    const ownership = await checkEventOwnership(objectEventId, req.userId);
    if (!ownership.ok) {
      return res.status(ownership.status).json({ success: false, message: ownership.message });
    }

    const stats = await getEventStats(objectEventId);
    return res.json({
      success: true,
      event: {
        id: ownership.event._id,
        title: ownership.event.title
      },
      stats
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard.',
      error: error.message
    });
  }
});

module.exports = router;
