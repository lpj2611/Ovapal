
const { Schema, model } = require('mongoose');

const journalSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  // date corresponds to the day the entry is for (we store full Date but normalize to UTC-midnight)
  date: { type: Date, required: true },
  title: { type: String, default: '' },
  // main text / body
  body: { type: String, default: '' },
  // moods chosen for that day (string ids, e.g. 'happy', 'sad')
  moods: { type: [String], default: [] },
  // optional tags
  tags: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// keep updatedAt updated
journalSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// index for quick lookups by user + date
journalSchema.index({ user: 1, date: -1 });

module.exports = model('Journal', journalSchema);
