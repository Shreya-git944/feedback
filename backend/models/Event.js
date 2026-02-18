const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    ownerId: {
      type: String,
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    eventDate: {
      type: Date,
      default: null
    },
    location: {
      type: String,
      default: ''
    },
    shareCode: {
      type: String,
      required: true,
      unique: true,
      index: true
    }
  },
  { timestamps: true }
);

eventSchema.index({ ownerId: 1, createdAt: -1 });

module.exports = mongoose.model('Event', eventSchema);
