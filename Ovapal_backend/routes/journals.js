// backend/routes/journals.js
const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Journal = require("../models/Journal");
const auth = require("../middleware/auth");

/* ---------------- HELPERS ---------------- */

function toUTCDateMidnight(input) {
  if (!input) return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function dateKey(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ---------------- CREATE ENTRY ---------------- */
// POST /api/journals
router.post("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const dateInput = req.body.date || new Date().toISOString().slice(0, 10);
    const date = toUTCDateMidnight(dateInput);

    const doc = await Journal.create({
      user: new mongoose.Types.ObjectId(userId),
      date,
      title: req.body.title || "",
      body: req.body.body || "",
      moods: Array.isArray(req.body.moods) ? req.body.moods : [],
    });

    return res.json({
      ok: true,
      entry: {
        id: doc._id,
        date: dateKey(doc.date),
        title: doc.title,
        body: doc.body,
        moods: doc.moods,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (err) {
    console.error("POST /journals ERROR", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

/* ---------------- LIST ALL ENTRIES ---------------- */
// GET /api/journals
router.get("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const docs = await Journal.find({
      user: new mongoose.Types.ObjectId(userId),
    })
      .sort({ date: -1 })
      .lean();

    return res.json({
      ok: true,
      entries: docs.map((d) => ({
        id: d._id,
        date: dateKey(d.date),
        title: d.title,
        body: d.body,
        moods: d.moods,
      })),
    });
  } catch (err) {
    console.error("GET /journals ERROR", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

/* ---------------- GET STATS ---------------- */
// GET /api/journals/stats/month?year=YYYY&month=MM
router.get("/stats/month", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const year =
      req.query.year && !isNaN(req.query.year)
        ? parseInt(req.query.year)
        : new Date().getUTCFullYear();

    const month =
      req.query.month && !isNaN(req.query.month)
        ? parseInt(req.query.month)
        : new Date().getUTCMonth() + 1;

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const docs = await Journal.find({
      user: new mongoose.Types.ObjectId(userId),
      date: { $gte: start, $lt: end },
    })
      .sort({ date: 1 })
      .lean();

    const entriesCount = docs.length;

    // streak calculation
    const dates = docs.map((d) => dateKey(d.date));
    const uniqueDays = [...new Set(dates)].sort();

    let longestStreak = 0;
    let currentStreak = 0;
    let prev = null;

    for (let k of uniqueDays) {
      const curr = new Date(k + "T00:00:00Z");

      if (!prev) {
        currentStreak = 1;
      } else {
        const diff =
          (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);

        if (diff === 1) currentStreak++;
        else currentStreak = 1;
      }

      longestStreak = Math.max(longestStreak, currentStreak);
      prev = curr;
    }

    // most common mood
    let moodCounts = {};
    docs.forEach((d) => {
      (d.moods || []).forEach((m) => {
        moodCounts[m] = (moodCounts[m] || 0) + 1;
      });
    });

    let mostCommonMood = null;
    if (Object.keys(moodCounts).length > 0) {
      const top = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];
      mostCommonMood = { mood: top[0], count: top[1] };
    }

    return res.json({
      ok: true,
      year,
      month,
      entriesCount,
      longestStreak,
      mostCommonMood,
    });
  } catch (err) {
    console.error("GET /journals/stats/month ERROR", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

/* ---------------- UPDATE ENTRY ---------------- */
// PUT /api/journals/:id
router.put("/:id", auth, async (req, res) => {
  try {
    const id = req.params.id;

    const updated = await Journal.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(id),
        user: new mongoose.Types.ObjectId(req.user.id),
      },
      {
        $set: {
          title: req.body.title,
          body: req.body.body,
          moods: req.body.moods || [],
          updatedAt: new Date(),
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ ok: false, message: "Not found" });
    }

    return res.json({
      ok: true,
      entry: {
        id: updated._id,
        date: dateKey(updated.date),
        title: updated.title,
        body: updated.body,
        moods: updated.moods,
      },
    });
  } catch (err) {
    console.error("PUT /journals/:id ERROR", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

/* ---------------- DELETE ENTRY ---------------- */
// DELETE /api/journals/:id
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = req.params.id;

    const del = await Journal.deleteOne({
      _id: new mongoose.Types.ObjectId(id),
      user: new mongoose.Types.ObjectId(req.user.id),
    });

    if (del.deletedCount === 0) {
      return res.status(404).json({ ok: false, message: "Not found" });
    }

    return res.json({ ok: true, deleted: true });
  } catch (err) {
    console.error("DELETE /journals/:id ERROR", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

module.exports = router;
