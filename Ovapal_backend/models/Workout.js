const mongoose = require('mongoose');

const WorkoutSchema = new mongoose.Schema({
  title: { type: String, required: true, unique: true },
  videoId: { type: String, required: true },
  duration: { type: String, required: true },
  intensity: { type: String, required: true },
  type: { type: String, required: true },
  phase: { type: String, required: true },  // menstrual / follicular / etc.
  benefits: { type: [String], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('Workout', WorkoutSchema);
