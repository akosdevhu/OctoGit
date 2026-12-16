import { FS } from '../lib/optional';
import { bumpWrapped } from './wrapped';

const VIEWS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_views.json` : null;

const FREQ_MIN_VIEWS = 3;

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
}

export async function trackRepoView(owner, name) {
  if (!owner || !name) return;
  try {
    const v = await ensureViews();
    const k = `${owner}/${name}`;
    const cur = v[k] || { n: 0, t: 0 };
    v[k] = { n: cur.n + 1, t: Date.now() };
    saveViewsSoon();
    bumpWrapped('views', k);
  } catch (e) {
  }
}

export async function frequentRepos() {
  try {
    const v = await ensureViews();
    return Object.keys(v)
      .filter((k) => v[k] && v[k].n >= FREQ_MIN_VIEWS)
      .sort((a, b) => v[b].n - v[a].n || v[b].t - v[a].t)
      .slice(0, 15);
  } catch (e) {
    return [];
  }
}
