const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    formId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
      index: true
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: ['rating', 'text'],
      required: true
    },
    label: {
      type: String,
      required: true
    },
    required: {
      type: Boolean,
      default: true
    },
    minRating: {
      type: Number,
      default: 1
    },
    maxRating: {
      type: Number,
      default: 5
    },
    order: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

questionSchema.index({ formId: 1, order: 1 });

module.exports = mongoose.model('Question', questionSchema);
