// routes/periods.js – CRUD + prediction for period entries

const express = require("express");
const router = express.Router();
const PeriodEntry = require("../models/PeriodEntry");
const auth = require("../middleware/auth");

// helper: safe date parse from "YYYY-MM-DD"
function parseDate(input) {
  if (!input) return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

// helper: resolve FastAPI period service URL
function getPeriodServiceUrl() {
  // 1) Explicit URL with full path if you want (e.g. http://127.0.0.1:8001/predict)
  if (process.env.PERIOD_SERVICE_URL) {
    return process.env.PERIOD_SERVICE_URL.replace(/\/$/, "");
  }

  // 2) Or base URL from SVC_PERIOD (e.g. http://127.0.0.1:8001)
  if (process.env.SVC_PERIOD) {
    return process.env.SVC_PERIOD.replace(/\/$/, "") + "/predict";
  }

  // 3) Safe default for local dev
  return "http://127.0.0.1:8001/predict";
}

/**
 * POST /api/periods
 * Create a new period entry for the logged-in user
 * Body: { startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD", flow?, symptoms?[] }
 */
router.post("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, flow, symptoms } = req.body || {};

    const s = parseDate(startDate);
    const e = parseDate(endDate || startDate);

    if (!s || !e) {
      return res
        .status(400)
        .json({ ok: false, message: "Invalid start or end date" });
    }
    if (e < s) {
      return res
        .status(400)
        .json({ ok: false, message: "End date cannot be before start date" });
    }

    const entry = new PeriodEntry({
      user: userId,
      startDate: s,
      endDate: e,
      flow: flow || undefined,
      symptoms: Array.isArray(symptoms) ? symptoms.slice(0, 20) : [],
    });

    await entry.save();

    return res.status(201).json({ ok: true, entry });
  } catch (err) {
    console.error("POST /api/periods error:", err?.stack || err);
    return res
      .status(500)
      .json({ ok: false, message: "Server error", error: err.message });
  }
});

/**
 * GET /api/periods
 * List all period entries for the logged-in user (newest first).
 */
router.get("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const entries = await PeriodEntry.find({ user: userId })
      .sort({ startDate: -1 })
      .lean();
    return res.json({ ok: true, entries });
  } catch (err) {
    console.error("GET /api/periods error:", err?.stack || err);
    return res
      .status(500)
      .json({ ok: false, message: "Server error", error: err.message });
  }
});

/**
 * PUT /api/periods/:id
 * Update an existing period entry (used by Edit Period Dates for latest entry)
 */
router.put("/:id", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, flow, symptoms } = req.body || {};
    const updates = {};

    if (startDate) {
      const s = parseDate(startDate);
      if (!s) {
        return res
          .status(400)
          .json({ ok: false, message: "Invalid startDate" });
      }
      updates.startDate = s;
    }

    if (endDate) {
      const e = parseDate(endDate);
      if (!e) {
        return res
          .status(400)
          .json({ ok: false, message: "Invalid endDate" });
      }
      updates.endDate = e;
    }

    if (flow !== undefined) updates.flow = flow;
    if (Array.isArray(symptoms)) updates.symptoms = symptoms.slice(0, 20);

    const entry = await PeriodEntry.findOneAndUpdate(
      { _id: req.params.id, user: userId },
      { $set: updates },
      { new: true }
    ).lean();

    if (!entry) {
      return res
        .status(404)
        .json({ ok: false, message: "Period entry not found" });
    }

    return res.json({ ok: true, entry });
  } catch (err) {
    console.error("PUT /api/periods/:id error:", err?.stack || err);
    return res
      .status(500)
      .json({ ok: false, message: "Server error", error: err.message });
  }
});

/**
 * GET /api/periods/predict
 * Get next 3 predicted period dates based on user's history
 * Uses the FastAPI period predictor service
 */
router.get("/predict", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch all period entries for this user (newest first)
    const entries = await PeriodEntry.find({ user: userId })
      .sort({ startDate: -1 })
      .lean();

    if (!entries || entries.length === 0) {
      return res.status(400).json({
        ok: false,
        message: "No period history found. Please log at least one period.",
      });
    }

    // Calculate cycle lengths from history
    const cycleLengths = [];
    for (let i = 0; i < entries.length - 1; i++) {
      const current = new Date(entries[i].startDate); // newer
      const next = new Date(entries[i + 1].startDate); // older
      const diffMs = current - next;
      const diffDays = Math.round(
        Math.abs(diffMs) / (1000 * 60 * 60 * 24)
      );
      if (diffDays > 0) cycleLengths.push(diffDays);
    }

    // Last actual period start (newest entry)
    const lastStart = new Date(entries[0].startDate);
    const lastStartStr = lastStart.toISOString().slice(0, 10);

    const payload = {
      history: cycleLengths.length ? cycleLengths.reverse() : [0],
      lastPeriodDate: lastStartStr,
      alpha: 0.4,
      beta: 0.1,
      min_cycle: 20,
      band_k: 1.2,
      n_periods: 3,
    };

    const serviceUrl = getPeriodServiceUrl();
    console.log("Calling period predictor at:", serviceUrl);
    console.log("Payload to period predictor:", payload);

    const response = await fetch(serviceUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error("FastAPI predictor error status:", response.status);
      return res.status(response.status).json({
        ok: false,
        message: "Failed to get predictions from AI service",
      });
    }

    const prediction = await response.json();

    return res.json({
      ok: true,
      prediction: {
        next: prediction.next, // list of predicted dates
        cycleLengths: prediction.cycle_lengths,
        confidenceIntervals: prediction.ci,
        notes: prediction.notes || prediction.n,
      },
    });
  } catch (err) {
    console.error("GET /api/periods/predict error:", err?.stack || err);
    return res
      .status(500)
      .json({ ok: false, message: "Server error", error: err.message });
  }
});

module.exports = router;
