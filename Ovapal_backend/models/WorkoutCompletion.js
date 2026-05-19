// Ovapal_backend/models/WorkoutCompletion.js
const mongoose = require('mongoose');

const WorkoutCompletionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // store workout title directly instead of linking to a Workout document
  title: {
    type: String,
    required: true,
  },
  // date the workout was done (we'll save YYYY-MM-DD as a Date at UTC midnight)
  completionDate: {
    type: Date,
    required: true,
  },
  // timestamp when the record was created
  completedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('WorkoutCompletion', WorkoutCompletionSchema);
