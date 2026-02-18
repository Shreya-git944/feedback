const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true
    },
    type: {
      type: String,
      enum: ['rating', 'text'],
      required: true
    },
    ratingValue: {
      type: Number,
      default: null
    },
    textValue: {
      type: String,
      default: null
    }
  },
  { _id: false }
);

const responseSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true
    },
    formId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true
    },
    answers: {
      type: [answerSchema],
      default: []
    },
    overallRating: {
      type: Number,
      default: null
    },
    submittedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

responseSchema.index({ eventId: 1 });
responseSchema.index({ eventId: 1, createdAt: -1 });

module.exports = mongoose.model('Response', responseSchema);
