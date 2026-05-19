// Ovapal_backend/routes/workouts.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const WorkoutCompletion = require('../models/WorkoutCompletion');

// POST /api/workouts/complete
// Save a single workout completion for the logged-in user
router.post('/complete', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, date } = req.body;

    if (!title || !date) {
      return res.status(400).json({ error: 'Missing title or date' });
    }

    // Convert YYYY-MM-DD → Date (UTC midnight)
    const completionDate = new Date(`${date}T00:00:00.000Z`);

    const record = new WorkoutCompletion({
      user: userId,
      title,
      completionDate,
    });

    await record.save();

    return res.json({
      success: true,
      completion: record,
    });
  } catch (err) {
    console.error('Error saving workout completion:', err);
    return res.status(500).json({ error: 'Failed to save workout completion' });
  }
});

// OPTIONAL: Get all completions for current user (for dashboard later)
router.get('/completions', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const completions = await WorkoutCompletion
      .find({ user: userId })
      .sort({ completionDate: -1 })
      .lean();

    return res.json({ completions });
  } catch (err) {
    console.error('Error fetching workout completions:', err);
    return res.status(500).json({ error: 'Failed to fetch workout completions' });
  }
});

module.exports = router;
