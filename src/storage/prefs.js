import { FS } from '../lib/optional';

const IMPORTANT_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_important.json` : null;

export async function loadImportant() {
  if (!IMPORTANT_FILE) return [];
  try {
    const info = await FS.getInfoAsync(IMPORTANT_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(IMPORTANT_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}

export function saveImportant(ids) {
  if (!IMPORTANT_FILE) return;
  FS.writeAsStringAsync(IMPORTANT_FILE, JSON.stringify(ids)).catch(() => {});
}

const PINNED_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_pinned_repos.json` : null;

export async function loadPinned() {
  if (!PINNED_FILE) return [];
  try {
    const info = await FS.getInfoAsync(PINNED_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(PINNED_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}

export function savePinned(keys) {
  if (!PINNED_FILE) return;
  FS.writeAsStringAsync(PINNED_FILE, JSON.stringify(keys)).catch(() => {});
}

const DONE_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_done.json` : null;

export async function loadDone() {
  if (!DONE_FILE) return [];
  try {
    const info = await FS.getInfoAsync(DONE_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(DONE_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}

export function saveDone(ids) {
  if (!DONE_FILE) return;
  FS.writeAsStringAsync(DONE_FILE, JSON.stringify(ids)).catch(() => {});
}

const LANG_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_lang.json` : null;

export async function loadLangPref() {
  if (!LANG_FILE) return 'system';
  try {
    const info = await FS.getInfoAsync(LANG_FILE);
    if (!info.exists) return 'system';
    const v = JSON.parse(await FS.readAsStringAsync(LANG_FILE));
    return v === 'hu' || v === 'en' ? v : 'system';
  } catch (e) {
    return 'system';
  }
}

export function saveLangPref(v) {
  if (!LANG_FILE) return;
  FS.writeAsStringAsync(LANG_FILE, JSON.stringify(v)).catch(() => {});
}

const DEPTH_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_depth.json` : null;

export async function loadDepthPref() {
  if (!DEPTH_FILE) return true;
  try {
    const info = await FS.getInfoAsync(DEPTH_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(DEPTH_FILE)) !== false;
  } catch (e) {
    return true;
  }
}

export function saveDepthPref(v) {
  if (!DEPTH_FILE) return;
  FS.writeAsStringAsync(DEPTH_FILE, JSON.stringify(!!v)).catch(() => {});
}

const FLUID_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_fluid.json` : null;

export async function loadFluidPref() {
  if (!FLUID_FILE) return true;
  try {
    const info = await FS.getInfoAsync(FLUID_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(FLUID_FILE)) !== false;
  } catch (e) {
    return true;
  }
}

export function saveFluidPref(v) {
  if (!FLUID_FILE) return;
  FS.writeAsStringAsync(FLUID_FILE, JSON.stringify(!!v)).catch(() => {});
}

const LINKS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_links.json` : null;

export async function loadLinksPref() {
  if (!LINKS_FILE) return true;
  try {
    const info = await FS.getInfoAsync(LINKS_FILE);
    if (!info.exists) return true;
    return JSON.parse(await FS.readAsStringAsync(LINKS_FILE)) !== false;
  } catch (e) {
    return true;
  }
}

export function saveLinksPref(v) {
  if (!LINKS_FILE) return;
  FS.writeAsStringAsync(LINKS_FILE, JSON.stringify(!!v)).catch(() => {});
}

const UPDATE_DISMISS_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_update_dismissed.json` : null;

export async function loadUpdateDismissed() {
  if (!UPDATE_DISMISS_FILE) return '';
  try {
    const info = await FS.getInfoAsync(UPDATE_DISMISS_FILE);
    if (!info.exists) return '';
    const v = JSON.parse(await FS.readAsStringAsync(UPDATE_DISMISS_FILE));
    return typeof v === 'string' ? v : '';
  } catch (e) {
    return '';
  }
}

export function saveUpdateDismissed(tag) {
  if (!UPDATE_DISMISS_FILE) return;
  FS.writeAsStringAsync(UPDATE_DISMISS_FILE, JSON.stringify(String(tag || ''))).catch(() => {});
}

const LOOK_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_look.json` : null;

// { theme: 'original' | 'minimal' | 'custom', custom: { base, look } | null }
// (a régi mentésben még volt "overrides": az App saját kitté alakítja)
export async function loadLookPref() {
  const def = { theme: 'original', custom: null, overrides: {} };
  if (!LOOK_FILE) return def;
  try {
    const info = await FS.getInfoAsync(LOOK_FILE);
    if (!info.exists) return def;
    const v = JSON.parse(await FS.readAsStringAsync(LOOK_FILE));
    return {
      theme: typeof v.theme === 'string' ? v.theme : 'original',
      custom: v.custom && typeof v.custom === 'object' && v.custom.look ? v.custom : null,
      overrides: v.overrides && typeof v.overrides === 'object' ? v.overrides : {},
    };
  } catch (e) {
    return def;
  }
}

export function saveLookPref(v) {
  if (!LOOK_FILE) return;
  FS.writeAsStringAsync(LOOK_FILE, JSON.stringify({ theme: v.theme, custom: v.custom || null })).catch(() => {});
}
// A „Kész” listából kézzel visszaállított értesítések.
const RESTORED_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_restored.json` : null;

export async function loadRestored() {
  if (!RESTORED_FILE) return [];
  try {
    const info = await FS.getInfoAsync(RESTORED_FILE);
    if (!info.exists) return [];
    const arr = JSON.parse(await FS.readAsStringAsync(RESTORED_FILE));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch (e) {
    return [];
  }
}

export function saveRestored(ids) {
  if (!RESTORED_FILE) return;
  FS.writeAsStringAsync(RESTORED_FILE, JSON.stringify(ids)).catch(() => {});
}
