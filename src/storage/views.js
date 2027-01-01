import { FS } from '../lib/optional';
import { bumpWrapped } from './wrapped';

const VIEWS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_views.json` : null;

// „Gyakran nézett”: az elmúlt 30 napban legalább 3 külön napon megnyitott repó.
// Az egy napon belüli többszöri megnyitás (vissza-előre lépkedés) egynek számít.
const FREQ_MIN_DAYS = 3;
const FREQ_WINDOW_DAYS = 30;

const listeners = new Set();

export function onViewsChanged(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const notify = () => listeners.forEach((fn) => fn());

// Helyi idő szerinti napsorszám.
const dayOf = (ts) => Math.floor((ts - new Date(ts).getTimezoneOffset() * 60000) / 86400000);

// A régi bejegyzésekben ({ n, t }) nincs napi előzmény, ezért csak az utolsó megnyitás napja ismert.
const daysOf = (e) => (Array.isArray(e.d) ? e.d : e.t ? [dayOf(e.t)] : []);

const recentDays = (e, today) => daysOf(e).filter((x) => today - x < FREQ_WINDOW_DAYS);

let REPO_VIEWS = null;

let viewsLoading = null;

let viewsTimer = null;

async function ensureViews() {
  if (REPO_VIEWS) return REPO_VIEWS;
  if (!viewsLoading) {
    viewsLoading = (async () => {
      let data = {};
      if (VIEWS_FILE) {
        try {
          const info = await FS.getInfoAsync(VIEWS_FILE);
          if (info.exists) {
            const o = JSON.parse(await FS.readAsStringAsync(VIEWS_FILE));
            if (o && typeof o === 'object' && !Array.isArray(o)) data = o;
          }
        } catch (e) {
          data = {};
        }
      }
      REPO_VIEWS = data;
      return data;
    })();
  }
  return viewsLoading;
}

function saveViewsSoon() {
  if (!VIEWS_FILE) return;
  clearTimeout(viewsTimer);
  viewsTimer = setTimeout(async () => {
    try {
      const keys = Object.keys(REPO_VIEWS || {});
      if (keys.length > 200) {
        keys.sort((a, b) => REPO_VIEWS[b].t - REPO_VIEWS[a].t);
        keys.slice(200).forEach((k) => delete REPO_VIEWS[k]);
      }
      await FS.writeAsStringAsync(VIEWS_FILE, JSON.stringify(REPO_VIEWS));
    } catch (e) {
    }
  }, 800);
}

export async function flushViews() {
  clearTimeout(viewsTimer);
  if (VIEWS_FILE && REPO_VIEWS) {
    try {
      await FS.writeAsStringAsync(VIEWS_FILE, JSON.stringify(REPO_VIEWS));
    } catch (e) {}
  }
}

export function dropViewsCache() {
  clearTimeout(viewsTimer);
  REPO_VIEWS = null;
  viewsLoading = null;
  notify();
}

export async function trackRepoView(owner, name) {
  if (!owner || !name) return;
  try {
    const v = await ensureViews();
    const k = `${owner}/${name}`;
    // A GitHub-nevek nem kis- és nagybetűérzékenyek: ugyanaz a repó egy bejegyzés marad.
    const low = k.toLowerCase();
    const old = Object.keys(v).find((x) => x.toLowerCase() === low);
    const cur = (old && v[old]) || { n: 0, t: 0 };
    const now = Date.now();
    const today = dayOf(now);
    const days = recentDays(cur, today).filter((x) => x !== today);
    if (old && old !== k) delete v[old];
    v[k] = { n: cur.n + 1, t: now, d: [...days, today] };
    saveViewsSoon();
    notify();
    bumpWrapped('views', k);
  } catch (e) {
  }
}

export async function frequentRepos() {
  try {
    const v = await ensureViews();
    const today = dayOf(Date.now());
    const count = {};
    Object.keys(v).forEach((k) => {
      if (v[k]) count[k] = recentDays(v[k], today).length;
    });
    return Object.keys(count)
      .filter((k) => count[k] >= FREQ_MIN_DAYS)
      .sort((a, b) => count[b] - count[a] || v[b].t - v[a].t)
      .slice(0, 15);
  } catch (e) {
    return [];
  }
}
