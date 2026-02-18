const mongoose = require('mongoose');
const Response = require('../models/Response');

const getEventStats = async (eventId) => {
  const objectEventId = new mongoose.Types.ObjectId(eventId);

  const [result] = await Response.aggregate([
    { $match: { eventId: objectEventId } },
    {
      $facet: {
        responseMetrics: [
          {
            $group: {
              _id: null,
              totalResponses: { $sum: 1 },
              averageRating: { $avg: '$overallRating' }
            }
          }
        ],
        ratingDistribution: [
          { $unwind: '$answers' },
          {
            $match: {
              'answers.type': 'rating',
              'answers.ratingValue': { $ne: null }
            }
          },
          {
            $group: {
              _id: '$answers.ratingValue',
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]
      }
    }
  ]);

  const metrics = result?.responseMetrics?.[0] || {
    totalResponses: 0,
    averageRating: null
  };

  return {
    totalResponses: metrics.totalResponses || 0,
    averageRating:
      typeof metrics.averageRating === 'number'
        ? Number(metrics.averageRating.toFixed(2))
        : null,
    ratingDistribution: (result?.ratingDistribution || []).map((row) => ({
      rating: row._id,
      count: row.count
    }))
  };
};

module.exports = {
  getEventStats
};
