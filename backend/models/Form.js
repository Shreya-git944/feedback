const mongoose = require('mongoose');

const formSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
      index: true
    },
    ownerId: {
      type: String,
      required: true,
      index: true
    },
    title: {
      type: String,
      default: 'Feedback Form'
    },
    allowTextFeedback: {
      type: Boolean,
      default: true
    },
    textFeedbackLabel: {
      type: String,
      default: 'Additional feedback'
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Form', formSchema);
