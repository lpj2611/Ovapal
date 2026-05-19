
const { Schema, model } = require('mongoose');

const periodEntrySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date },           // optional — if absent treat as single-day period
  flow: { type: String },
  symptoms: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now }
});

// helpful index for queries by user + date
periodEntrySchema.index({ user: 1, startDate: -1 });

module.exports = model('PeriodEntry', periodEntrySchema);
