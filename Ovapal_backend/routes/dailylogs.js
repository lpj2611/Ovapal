// routes/dailylogs.js
const express = require('express');
const router = express.Router();
const DailyLog = require('../models/DailyLog');
const auth = require('../middleware/auth');
const mongoose = require('mongoose');

// Helper: convert a local date string (yyyy-mm-dd or ISO) to UTC midnight date
function toUTCDateMidnight(input) {
  if (!input) return null;
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// Create or upsert a daily log for a date
router.post('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const body = req.body || {};

    if (!body.date) {
      return res
        .status(400)
        .json({ ok: false, message: 'date is required (ISO string or yyyy-mm-dd)' });
    }

    const date = toUTCDateMidnight(body.date);
    if (!date) {
      return res.status(400).json({ ok: false, message: 'invalid date' });
    }

    // Build document aligned with DailyLog schema.
    // We trust the frontend to send schema field names:
    // weightKg, waterIntakeGlasses, fruitsVeggiesServings, etc.
    const { date: _ignoredDate, user: _ignoredUser, ...rest } = body;

    const doc = {
      user: userId,          // let Mongoose cast the string to ObjectId
      date,
      ...rest,
      rawClientPayload: body,
    };


    const result = await DailyLog.findOneAndUpdate(
      { user: userId, date },
      { $set: doc },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.json({ ok: true, log: result });
  } catch (err) {
    console.error('Error creating/upserting daily log:', err && err.stack ? err.stack : err);
    if (err.code === 11000) {
      return res.status(409).json({ ok: false, message: 'A log for that date already exists' });
    }
    return res
      .status(500)
      .json({ ok: false, message: 'Server error', error: err.message || String(err) });
  }
});

// Update partial by ID
router.put('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const id = req.params.id;
    const updates = req.body || {};

    const log = await DailyLog.findOne({ _id: id, user: userId });
    if (!log) return res.status(404).json({ ok: false, message: 'Log not found' });

    Object.keys(updates).forEach((k) => {
      if (k === 'date' && updates.date) {
        log.date = toUTCDateMidnight(updates.date);
      } else if (k !== 'user') {
        log[k] = updates[k];
      }
    });

    await log.save();
    res.json({ ok: true, log });
  } catch (err) {
    console.error('Error updating daily log:', err && err.stack ? err.stack : err);
    res
      .status(500)
      .json({ ok: false, message: 'Server error', error: err.message || String(err) });
  }
});

// List logs: ?days=30 OR ?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    if (req.query.from || req.query.to) {
      const from = toUTCDateMidnight(req.query.from) || new Date(0);
      const to = new Date(toUTCDateMidnight(req.query.to) || new Date());
      to.setUTCDate(to.getUTCDate() + 1);
      const list = await DailyLog.find({
        user: userId,
        date: { $gte: from, $lt: to },
      })
        .sort({ date: -1 })
        .lean();
      return res.json({ ok: true, logs: list });
    }

    const days = parseInt(req.query.days || '30', 10);
    const earliest = new Date();
    earliest.setUTCDate(earliest.getUTCDate() - days);
    earliest.setUTCHours(0, 0, 0, 0);

    const list = await DailyLog.find({
      user: userId,
      date: { $gte: earliest },
    })
      .sort({ date: -1 })
      .lean();
    res.json({ ok: true, logs: list });
  } catch (err) {
    console.error('Error listing daily logs:', err && err.stack ? err.stack : err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

// Get one
router.get('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const log = await DailyLog.findOne({ _id: req.params.id, user: userId }).lean();
    if (!log) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, log });
  } catch (err) {
    console.error('Error getting daily log:', err && err.stack ? err.stack : err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

// Delete
router.delete('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    await DailyLog.deleteOne({ _id: req.params.id, user: userId });
    res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting daily log:', err && err.stack ? err.stack : err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

module.exports = router;
