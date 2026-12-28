// Public health check: the function runs and its required settings are present.
// Replies are fixed text only. No settings, versions or error details are returned.

const CACHE_MS = 5000;
let cached = { at: 0, ok: false };

function configured() {
  return Boolean(process.env.PROFILE_TEXT && (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY));
}

function healthy(now = Date.now()) {
  if (now - cached.at >= CACHE_MS) {
    cached = { at: now, ok: configured() };
  }
  return cached.ok;
}

function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.status(405).json({ status: 'down' });
    return;
  }
  if (healthy()) {
    res.status(200).json({ status: 'ok' });
  } else {
    res.status(503).json({ status: 'down' });
  }
}

handler._reset = () => {
  cached = { at: 0, ok: false };
};

module.exports = handler;
