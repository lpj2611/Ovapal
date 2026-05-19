// routes/dashboard.js - aggregated dashboard summary

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

const DailyLog = require('../models/DailyLog');
const PeriodEntry = require('../models/PeriodEntry');
const Journal = require('../models/Journal');

// helper to safely create ObjectId
function toObjectId(id) {
  try {
    return new mongoose.Types.ObjectId(id);
  } catch {
    return null;
  }
}

// date helpers
function startOfDayUTC(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function dateNDaysAgoUTC(n) {
  const now = new Date();
  const d = new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  return startOfDayUTC(d);
}

function startOfMonthUTC(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function addMonthsUTC(date, n) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
}

function dateKey(date) {
  const d = new Date(date);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function stdDev(values) {
  if (!values || values.length === 0) return null;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

// compute metrics for a set of logs
function computeDailyLogMetrics(logs) {
  let weightSum = 0;
  let weightCount = 0;

  let sleepScoreSum = 0;
  let sleepCount = 0;

  const exerciseDaysSet = new Set();
  let waterSum = 0;
  let waterCount = 0;

  const moodPositives = ['Happy', 'Energetic'];
  const moodNegatives = ['Anxious', 'Irritable', 'Sad', 'Angry', 'Overwhelmed'];

  let positiveMoodCount = 0;
  let negativeMoodCount = 0;

  const symptomCounts = {};

  for (const log of logs) {
    if (typeof log.weightKg === 'number') {
      weightSum += log.weightKg;
      weightCount += 1;
    }

    if (typeof log.sleepDurationHours === 'number' || typeof log.sleepQuality === 'string') {
      // map quality to base score
      let qScore = 0;
      if (log.sleepQuality === 'Restful') qScore = 8;
      else if (log.sleepQuality === 'Okayish') qScore = 6;
      else if (log.sleepQuality === 'Poor') qScore = 3;

      // add bonus based on duration (aim ~7-8 hours)
      let durBonus = 0;
      if (typeof log.sleepDurationHours === 'number') {
        const h = log.sleepDurationHours;
        if (h >= 7 && h <= 9) durBonus = 2;
        else if (h >= 5 && h < 7) durBonus = 1;
        else if (h > 9) durBonus = 1;
      }

      const totalScore = qScore + durBonus; // ~0–10
      sleepScoreSum += totalScore;
      sleepCount += 1;
    }

    if (log.exercise === 'Yes') {
      const key = dateKey(log.date);
      exerciseDaysSet.add(key);
    }

    if (typeof log.waterIntakeGlasses === 'number') {
      waterSum += log.waterIntakeGlasses;
      waterCount += 1;
    }

    if (Array.isArray(log.mood)) {
      for (const m of log.mood) {
        if (moodPositives.includes(m)) positiveMoodCount += 1;
        else if (moodNegatives.includes(m)) negativeMoodCount += 1;
      }
    }

    if (Array.isArray(log.symptoms)) {
      for (const s of log.symptoms) {
        if (s === 'None') continue;
        symptomCounts[s] = (symptomCounts[s] || 0) + 1;
      }
    }
  }

  const avgWeight = weightCount ? weightSum / weightCount : null;
  const avgSleepScore = sleepCount ? sleepScoreSum / sleepCount : null;
  const exerciseDays = exerciseDaysSet.size;
  const avgWater = waterCount ? waterSum / waterCount : null;

  return {
    avgWeight,
    avgSleepScore,
    exerciseDays,
    avgWater,
    positiveMoodCount,
    negativeMoodCount,
    symptomCounts,
  };
}

// build mood trends data (line chart) from logs (last 7 days)
function buildMoodTrends(logs) {
  const map = {};
  for (const log of logs) {
    const key = dateKey(log.date);
    if (!map[key]) {
      map[key] = { date: key, happy: 0, anxious: 0, energetic: 0 };
    }
    if (Array.isArray(log.mood)) {
      for (const m of log.mood) {
        if (m === 'Happy') map[key].happy += 1;
        else if (m === 'Anxious') map[key].anxious += 1;
        else if (m === 'Energetic') map[key].energetic += 1;
      }
    }
  }
  return Object.values(map).sort((a, b) => (a.date < b.date ? -1 : 1));
}

// cycle regularity label from std deviation of cycle lengths
function classifyCycleRegularity(stdDays) {
  if (stdDays == null) return { label: 'Unknown', trend: '—' };
  if (stdDays <= 2) return { label: 'Very regular', trend: 'Stable' };
  if (stdDays <= 4) return { label: 'Regular', trend: 'Stable' };
  if (stdDays <= 7) return { label: 'Somewhat irregular', trend: 'Needs attention' };
  return { label: 'Irregular', trend: 'Needs attention' };
}

// wellness score (0-100) + breakdown per dimension
function computeWellnessComponents(metrics, cycleInfo) {
  const {
    avgSleepScore,
    exerciseDays7,
    avgWater7,
    positiveMoodCount,
    negativeMoodCount,
  } = metrics;

  // Maximum contribution of each pillar to overall score
  const MAX_SLEEP = 25;
  const MAX_EXERCISE = 25;
  const MAX_WATER = 20;
  const MAX_MOOD = 20;
  const MAX_CYCLE = 10;

  let sleepPoints = 0;
  let exercisePoints = 0;
  let waterPoints = 0;
  let moodPoints = 0;
  let cyclePoints = 0;

  // Sleep: up to 25 points
  if (typeof avgSleepScore === 'number') {
    const sleepNorm = Math.max(0, Math.min(avgSleepScore, 10)) / 10; // 0–1
    sleepPoints = sleepNorm * MAX_SLEEP;
  }

  // Exercise: up to 25 points (0–7 days)
  if (typeof exerciseDays7 === 'number') {
    const exNorm = Math.max(0, Math.min(exerciseDays7, 7)) / 7;
    exercisePoints = exNorm * MAX_EXERCISE;
  }

  // Hydration: assume target 8 glasses, up to 20 points
  if (typeof avgWater7 === 'number') {
    const waterNorm = Math.max(0, Math.min(avgWater7, 8)) / 8;
    waterPoints = waterNorm * MAX_WATER;
  }

  // Mood balance: up to 20 points
  const totalMoods = positiveMoodCount + negativeMoodCount;
  if (totalMoods > 0) {
    const posRatio = positiveMoodCount / totalMoods; // 0–1
    moodPoints = posRatio * MAX_MOOD;
  }

  // Cycle regularity: up to 10 points
  if (cycleInfo && typeof cycleInfo.regularityStd === 'number') {
    const std = cycleInfo.regularityStd;
    if (std <= 2) cyclePoints = MAX_CYCLE;
    else if (std <= 4) cyclePoints = 0.8 * MAX_CYCLE;
    else if (std <= 7) cyclePoints = 0.5 * MAX_CYCLE;
    else cyclePoints = 0.2 * MAX_CYCLE;
  }

  const rawTotal =
    sleepPoints +
    exercisePoints +
    waterPoints +
    moodPoints +
    cyclePoints;

  const overall = Math.max(0, Math.min(Math.round(rawTotal), 100));

  const toPercent = (points, max) =>
    max > 0 ? Math.round((points / max) * 100) : 0;

  const breakdown = {
    sleep: toPercent(sleepPoints, MAX_SLEEP),
    exercise: toPercent(exercisePoints, MAX_EXERCISE),
    hydration: toPercent(waterPoints, MAX_WATER),
    mood: toPercent(moodPoints, MAX_MOOD),
    cycle: toPercent(cyclePoints, MAX_CYCLE),
  };

  return { overall, breakdown };
}

// GET /api/dashboard - summary for dashboard
router.get('/', auth, async (req, res) => {
  try {
    const userId = toObjectId(req.user.id);
    if (!userId) {
      return res.status(400).json({ ok: false, message: 'Invalid user id' });
    }

    const now = new Date();
    const last30 = dateNDaysAgoUTC(30);
    const last14 = dateNDaysAgoUTC(14);
    const last7 = dateNDaysAgoUTC(7);

    // 1) DAILY LOGS (last 30 days)
    const logs30 = await DailyLog.find({
      user: userId,
      date: { $gte: last30 },
    })
      .sort({ date: 1 })
      .lean();

    const logsLast7 = logs30.filter((l) => l.date >= last7);
    const logsPrev7 = logs30.filter((l) => l.date >= last14 && l.date < last7);

    const currentMetrics = computeDailyLogMetrics(logsLast7);
    const last30Metrics = computeDailyLogMetrics(logs30);
    const prevMetrics = computeDailyLogMetrics(logsPrev7);

    const avgWeight = last30Metrics.avgWeight;
    const prevAvgWeight = prevMetrics.avgWeight;
    const avgSleepScore = last30Metrics.avgSleepScore;
    const prevSleepScore = prevMetrics.avgSleepScore;
    const exerciseDays7 = currentMetrics.exerciseDays;
    const prevExerciseDays7 = prevMetrics.exerciseDays;
    const avgWater7 = currentMetrics.avgWater;
    const prevAvgWater7 = prevMetrics.avgWater;

    const weeklyStats = [
      {
        title: 'Average Weight',
        value: avgWeight != null ? `${avgWeight.toFixed(1)} kg` : '—',
        change:
          avgWeight != null && prevAvgWeight != null
            ? `${(avgWeight - prevAvgWeight).toFixed(1)} kg`
            : '—',
        positive:
          avgWeight != null && prevAvgWeight != null
            ? avgWeight <= prevAvgWeight
            : true,
      },
      {
        title: 'Sleep Quality',
        value: avgSleepScore != null ? `${avgSleepScore.toFixed(1)}/10` : '—',
        change:
          avgSleepScore != null && prevSleepScore != null
            ? `${(avgSleepScore - prevSleepScore).toFixed(1)}`
            : '—',
        positive:
          avgSleepScore != null && prevSleepScore != null
            ? avgSleepScore >= prevSleepScore
            : true,
      },
      {
        title: 'Exercise Days (7d)',
        value:
          typeof exerciseDays7 === 'number' ? `${exerciseDays7}/7 days` : '—',
        change:
          typeof exerciseDays7 === 'number' &&
          typeof prevExerciseDays7 === 'number'
            ? `${exerciseDays7 - prevExerciseDays7} days`
            : '—',
        positive:
          typeof exerciseDays7 === 'number' &&
          typeof prevExerciseDays7 === 'number'
            ? exerciseDays7 >= prevExerciseDays7
            : true,
      },
      {
        title: 'Water Intake',
        value: avgWater7 != null ? `${avgWater7.toFixed(1)} glasses` : '—',
        change:
          avgWater7 != null && prevAvgWater7 != null
            ? `${(avgWater7 - prevAvgWater7).toFixed(1)}`
            : '—',
        positive:
          avgWater7 != null && prevAvgWater7 != null
            ? avgWater7 >= prevAvgWater7
            : true,
      },
    ];

    // Mood trends (last 7 days)
    const moodTrends = buildMoodTrends(logsLast7);

    // Symptoms breakdown (last 30 days)
    const symptomEntries = Object.entries(last30Metrics.symptomCounts || {});
    const symptoms = symptomEntries
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // 2) CYCLE / PERIODS
    const periods = await PeriodEntry.find({ user: userId })
      .sort({ startDate: 1 })
      .lean();

    let averageCycleLength = null;
    let lastPeriod = null;
    let lastPeriodDaysAgo = null;
    let nextPredictionInDays = null;
    let cycleStd = null;

    if (periods.length >= 2) {
      const lengths = [];
      for (let i = 1; i < periods.length; i += 1) {
        const prev = periods[i - 1];
        const curr = periods[i];
        const diffDays =
          (startOfDayUTC(curr.startDate).getTime() -
            startOfDayUTC(prev.startDate).getTime()) /
          (1000 * 60 * 60 * 24);
        if (diffDays >= 15 && diffDays <= 60) {
          lengths.push(diffDays);
        }
      }
      if (lengths.length) {
        const sum = lengths.reduce((s, v) => s + v, 0);
        averageCycleLength = sum / lengths.length;
        cycleStd = stdDev(lengths);
      }
    }

    if (periods.length) {
      lastPeriod = periods[periods.length - 1];
      const lastStart = startOfDayUTC(lastPeriod.startDate);

      // days since last period start
      lastPeriodDaysAgo = Math.floor(
        (startOfDayUTC(now).getTime() - lastStart.getTime()) /
          (1000 * 60 * 60 * 24)
      );

      if (averageCycleLength != null) {
        const nextStart = new Date(
          lastStart.getTime() + averageCycleLength * 24 * 60 * 60 * 1000
        );
        nextPredictionInDays = Math.round(
          (startOfDayUTC(nextStart).getTime() - startOfDayUTC(now).getTime()) /
            (1000 * 60 * 60 * 24)
        );
      }
    }

    const regularity = classifyCycleRegularity(cycleStd);
    const cycle = {
      averageCycleLength:
        averageCycleLength != null ? Math.round(averageCycleLength) : null,
      lastPeriodDaysAgo,
      nextPredictionInDays,
      regularityLabel: regularity.label,
      regularityTrend: regularity.trend,
    };

    // 3) JOURNAL STATS (this month)
    const monthStart = startOfMonthUTC(now);
    const monthEnd = addMonthsUTC(monthStart, 1);

    const journalDocs = await Journal.find({
      user: userId,
      date: { $gte: monthStart, $lt: monthEnd },
    })
      .sort({ date: 1 })
      .lean();

    const entriesCount = journalDocs.length;
    const journalDaySet = new Set();
    for (const d of journalDocs) {
      if (d.date) journalDaySet.add(dateKey(d.date));
    }
    const dayKeys = Array.from(journalDaySet).sort();
    let longestStreak = 0;
    let current = 0;
    let prevDay = null;
    for (const k of dayKeys) {
      const dt = new Date(`${k}T00:00:00Z`);
      if (!prevDay) {
        current = 1;
      } else {
        const diff =
          (dt.getTime() - prevDay.getTime()) / (1000 * 60 * 60 * 24);
        if (diff === 1) current += 1;
        else current = 1;
      }
      if (current > longestStreak) longestStreak = current;
      prevDay = dt;
    }

    const moodCounts = {};
    for (const d of journalDocs) {
      if (Array.isArray(d.moods)) {
        for (const m of d.moods) {
          moodCounts[m] = (moodCounts[m] || 0) + 1;
        }
      }
    }
    let mostCommonMood = null;
    const moodEntries = Object.entries(moodCounts);
    if (moodEntries.length) {
      moodEntries.sort((a, b) => b[1] - a[1]);
      mostCommonMood = moodEntries[0][0];
    }

    const journal = {
      entriesWritten: entriesCount,
      streak: longestStreak,
      mostCommonMood,
    };

    // 4) WELLNESS SCORE + BREAKDOWN
    const wellness = computeWellnessComponents(
      {
        avgSleepScore,
        exerciseDays7,
        avgWater7,
        positiveMoodCount: last30Metrics.positiveMoodCount,
        negativeMoodCount: last30Metrics.negativeMoodCount,
      },
      { regularityStd: cycleStd }
    );

    return res.json({
      ok: true,
      weeklyStats,
      moodTrends,
      symptoms,
      cycle,
      journal,
      wellnessScore: wellness.overall,
      wellnessBreakdown: wellness.breakdown,
    });
  } catch (err) {
    console.error('GET /api/dashboard error:', err && err.stack ? err.stack : err);
    return res.status(500).json({ ok: false, message: 'Server error' });
  }
});

module.exports = router;
