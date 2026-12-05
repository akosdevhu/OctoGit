import { FS } from '../lib/optional';

// ───────────────────────── Flappy Octo: Deep Dive (rejtett minijáték a Névjegyben) ─────────────────────────
const OCTO_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_octoflap.json` : null;

export let OCTO_BEST = 0;

export async function loadOctoBest() {
  if (OCTO_FILE) {
    try {
      const v = JSON.parse(await FS.readAsStringAsync(OCTO_FILE));
      if (typeof v === 'number' && v > OCTO_BEST) OCTO_BEST = v;
    } catch (e) {}
  }
  return OCTO_BEST;
}

export function saveOctoBest(n) {
  OCTO_BEST = n;
  if (OCTO_FILE) FS.writeAsStringAsync(OCTO_FILE, JSON.stringify(n)).catch(() => {});
}

// Nyilvános (online) ranglista – Cloudflare Worker + D1.
// Írd át a saját Worker címedre (a végén NE legyen perjel).
const OCTO_LB_URL = 'https://octogit-leaderboard.octoleader.workers.dev';

export async function submitOctoScore(token, score) {
  if (!token || !OCTO_LB_URL || OCTO_LB_URL.includes('IDE-A-WORKERED')) return false;
  try {
    const res = await fetch(`${OCTO_LB_URL}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score }),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

export async function fetchOctoBoard() {
  if (!OCTO_LB_URL || OCTO_LB_URL.includes('IDE-A-WORKERED')) return null;
  try {
    const res = await fetch(`${OCTO_LB_URL}/leaderboard`);
    if (!res.ok) return null;
    const d = await res.json();
    if (!Array.isArray(d)) return null;
    return d.map((x) => ({ id: x.username, name: x.username, score: x.score, ts: x.updated_at || Date.now() }));
  } catch (e) {
    return null;
  }
}
