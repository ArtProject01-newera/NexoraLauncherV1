/**
 * Secure CurseForge API v1 Backend Proxy Example for Nexora Launcher.
 *
 * Deploy on your own backend server (Node.js / Express / Cloudflare Workers / Cloud Run).
 * Store your CurseForge API key ONLY in server environment variable:
 *   CURSEFORGE_API_KEY=<your-real-key>
 *
 * NEVER embed a CurseForge API key in client-side JS bundles or public Android APKs.
 */
import express from 'express';

const app = express();
const PORT = Number(process.env.PORT ?? 8787);
const CF_API_KEY = process.env.CURSEFORGE_API_KEY ?? '';
const CF_BASE = 'https://api.curseforge.com';
const USER_AGENT = 'NexoraLauncher/1.0.0 (com.nexora.launcher; contact@nexoralauncher.local)';

app.get('/api/curseforge/health', (_req, res) => {
  res.json({
    ok: true,
    configured: CF_API_KEY.length > 0,
  });
});

app.get('/api/curseforge/v1/mods/search', async (req, res) => {
  if (!CF_API_KEY) {
    res.status(503).json({ error: 'Server missing CURSEFORGE_API_KEY environment variable.' });
    return;
  }

  const allowedParams = ['gameId', 'classId', 'searchFilter', 'gameVersion', 'sortField', 'sortOrder', 'index', 'pageSize'];
  const sp = new URLSearchParams();
  for (const key of allowedParams) {
    const val = req.query[key];
    if (typeof val === 'string' && val.length <= 120) {
      sp.set(key, val);
    }
  }

  try {
    const upstream = await fetch(`${CF_BASE}/v1/mods/search?${sp.toString()}`, {
      headers: {
        Accept: 'application/json',
        'x-api-key': CF_API_KEY,
        'User-Agent': USER_AGENT,
      },
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream CurseForge error' });
  }
});

app.listen(PORT, () => {
  console.log(`Nexora CurseForge proxy listening on port ${PORT} (configured=${CF_API_KEY.length > 0})`);
});
