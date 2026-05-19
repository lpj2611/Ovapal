// server.js — Ovapal backend

require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const fetch = require('node-fetch');
const auth = require('./middleware/auth');

const app = express();

const {
  PORT = 5000,
  FRONTEND_URL = '',

  MONGODB_URI,
  MONGO_URI,

  SVC_PERIOD = 'http://127.0.0.1:8001',
  SVC_DIET   = 'http://127.0.0.1:8002',
  SVC_RAG    = 'http://127.0.0.1:8003'
} = process.env;

/* ---------------- Core middleware ---------------- */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS: strict if FRONTEND_URL set, permissive otherwise
if (FRONTEND_URL) {
  console.log(`CORS: allowing ${FRONTEND_URL} with credentials`);
  app.use(cors({ origin: FRONTEND_URL, credentials: true }));
} else {
  console.log('CORS: allowing any origin (no credentials). Set FRONTEND_URL to lock down.');
  app.use(cors({ origin: true, credentials: false }));
}

/* ---------------- MongoDB (Atlas) ---------------- */
const rawMongoUri = MONGODB_URI || MONGO_URI || '';
if (rawMongoUri) {
  mongoose.set('strictQuery', false);
  mongoose
    .connect(rawMongoUri, { serverSelectionTimeoutMS: 5000 })
    .then(() => console.log('MongoDB connected (Atlas)'))
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
      console.warn('Continuing without DB. Leave MONGODB_URI empty to silence this.');
      // Do not exit; API + AI proxies still run.
    });
} else {
  console.log('MONGODB_URI not set — running WITHOUT database persistence.');
}

/* ---------------- Utility: forward JSON + pass helper ---------------- */
async function forwardJSON(url, method, bodyObj) {
  const init = { method, headers: { 'Content-Type': 'application/json' } };
  if (!['GET', 'HEAD'].includes(method)) init.body = JSON.stringify(bodyObj || {});
  const r = await fetch(url, init);
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, headers: r.headers, data };
}

const pass = (svcBase, svcPath) => async (req, res) => {
  try {
    const { status, headers, data } = await forwardJSON(
      `${svcBase}${svcPath}`,
      req.method,
      req.body
    );
    res
      .status(status)
      .type(headers.get('content-type') || 'application/json')
      .send(data);
  } catch (e) {
    console.error('Proxy error ->', svcBase, svcPath, e.message);
    res.status(502).json({ ok: false, detail: 'Upstream unavailable' });
  }
};

/* ---------------- Health for this server ---------------- */
app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

/* ---------------- Your existing routes ---------------- */
try { app.use('/auth', require('./routes/auth')); } catch { console.warn('Missing routes/auth'); }
try { app.use('/api/periods',  require('./routes/periods'));  } catch { console.warn('Missing routes/periods'); }
try { app.use('/api/workouts', require('./routes/workouts')); } catch { console.warn('Missing routes/workouts'); }
try { app.use('/api/journals', require('./routes/journals')); } catch { console.warn('Missing routes/journals'); }
try { app.use('/api/dailylogs', require('./routes/dailylogs')); } catch { console.warn('Missing routes/dailylogs'); }
try { app.use('/api/dashboard', require('./routes/dashboard')); } catch { console.warn('Missing routes/dashboard'); }

/* ---------------- AI service proxies ---------------- */

// Period (FastAPI :8001)
app.get('/api/ai/period/health',  pass(SVC_PERIOD, '/health'));
app.post('/api/ai/period/predict', pass(SVC_PERIOD, '/predict'));

// Diet (FastAPI :8002)
app.get('/api/ai/diet/health',  pass(SVC_DIET, '/health'));
app.get('/api/ai/diet/inspect', pass(SVC_DIET, '/inspect')); // optional debug

// NO auth here – frontend sends all fields, FastAPI validates
app.post('/api/ai/diet/plan', async (req, res) => {
  try {
    const { status, headers, data } = await forwardJSON(
      `${SVC_DIET}/plan`,
      'POST',
      req.body
    );

    res
      .status(status)
      .type(headers.get('content-type') || 'application/json')
      .send(data);
  } catch (e) {
    console.error('Diet plan proxy error:', e.message);
    res.status(502).json({ ok: false, detail: 'Diet planner unavailable' });
  }
});

// Stream the generated .txt file back to the browser
app.get('/api/ai/diet/file', async (req, res) => {
  try {
    const qs = new URLSearchParams(req.query).toString();
    const url = `${SVC_DIET}/file?${qs}`;

    const r = await fetch(url);

    res.status(r.status);
    r.headers.forEach((value, name) => {
      // Don’t override Node’s own required headers
      if (name.toLowerCase() === 'transfer-encoding') return;
      res.setHeader(name, value);
    });

    if (!r.body) {
      return res.end();
    }

    r.body.pipe(res);
  } catch (e) {
    console.error('Diet file proxy error:', e.message);
    res.status(502).json({ ok: false, detail: 'Diet plan file unavailable' });
  }
});

// RAG (FastAPI :8003)
app.get('/api/ai/rag/health',  pass(SVC_RAG, '/health'));
app.post('/api/ai/rag/ingest', pass(SVC_RAG, '/ingest'));
app.post('/api/ai/rag/chat',   pass(SVC_RAG, '/chat'));

/* ---------------- Serve frontend in prod (optional) ---------------- */
if (process.env.NODE_ENV === 'production') {
  const clientBuildPath = path.join(__dirname, 'client', 'dist'); // adjust if different
  app.use(express.static(clientBuildPath));
  app.get('*', (_req, res) => res.sendFile(path.join(clientBuildPath, 'index.html')));
}

/* ---------------- Error handler ---------------- */
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err?.stack || err);
  res.status(500).json({ ok: false, message: 'Server error' });
});

/* ---------------- Boot ---------------- */
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  if (FRONTEND_URL) console.log(`Configured FRONTEND_URL: ${FRONTEND_URL}`);
  console.log(`AI services -> PERIOD=${SVC_PERIOD} | DIET=${SVC_DIET} | RAG=${SVC_RAG}`);
});
