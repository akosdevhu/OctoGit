import { load as parseYaml } from 'js-yaml';
import { T2 } from '../i18n/index';
import { ghGet } from './githubApi';

const DIR = '.github/ISSUE_TEMPLATE';

// Az issue típusai. A „label” a GitHub alapértelmezett címkeneve.
export const ISSUE_TYPES = [
  { key: 'bug', label: 'bug', prefix: 'Bug', color: '#d73a4a', name: () => T2('Hiba', 'Bug'), match: /bug|hiba|defect/i },
  { key: 'feature', label: 'enhancement', prefix: 'Feature', color: '#a2eeef', name: () => T2('Funkciókérés', 'Feature request'), match: /enhancement|feature|funkci/i },
  { key: 'question', label: 'question', prefix: 'Question', color: '#d876e3', name: () => T2('Kérdés', 'Question'), match: /question|kérdés|help/i },
  { key: 'docs', label: 'documentation', prefix: 'Docs', color: '#0075ca', name: () => T2('Dokumentáció', 'Documentation'), match: /doc|dokument/i },
];

export const typeFromText = (text) => {
  const t = ISSUE_TYPES.find((x) => x.match.test(String(text || '')));
  return t ? t.key : null;
};

const toList = (v) =>
  (Array.isArray(v) ? v : String(v || '').split(','))
    .map((x) => String(x).trim())
    .filter(Boolean);

// Az űrlapmezők kezdőértékei.
export const initialValues = (fields) =>
  fields.map((f) => {
    const a = f.attributes || {};
    if (f.type === 'checkboxes') return (a.options || []).map(() => false);
    if (f.type === 'upload') return [];
    if (f.type === 'dropdown') return a.default != null && a.options ? [a.options[a.default]] : [];
    return a.value ? String(a.value) : '';
  });

export const optionLabel = (o) => String(o && o.label != null ? o.label : o);

// Van-e kitöltetlen kötelező mező? Az első ilyen címkéjét adja vissza.
export const missingField = (fields, values) => {
  const i = fields.findIndex((f, k) => {
    const a = f.attributes || {};
    const v = values[k];
    if (f.type === 'markdown') return false;
    if (f.type === 'checkboxes') return (a.options || []).some((o, j) => o && o.required && !v[j]);
    if (!f.validations || !f.validations.required) return false;
    return Array.isArray(v) ? v.length === 0 : !v.trim();
  });
  return i === -1 ? null : (fields[i].attributes || {}).label || fields[i].id;
};

// Ugyanolyan törzsszöveg, mint amit a GitHub készít a kitöltött űrlapból.
export const formToBody = (fields, values) =>
  fields
    .map((f, k) => {
      if (f.type === 'markdown') return null;
      const a = f.attributes || {};
      const v = values[k];
      let out;
      if (f.type === 'checkboxes') out = (a.options || []).map((o, j) => `- [${v[j] ? 'X' : ' '}] ${optionLabel(o)}`).join('\n');
      else if (f.type === 'upload') out = v.map((file) => file.md).join('\n\n') || '_No response_';
      else if (f.type === 'dropdown') out = v.map(optionLabel).join(', ') || 'None';
      else if (!v.trim()) out = '_No response_';
      else out = a.render ? `\`\`\`${a.render}\n${v}\n\`\`\`` : v;
      return `### ${a.label || f.id || ''}\n\n${out}`;
    })
    .filter((x) => x !== null)
    .join('\n\n');

const parseTemplate = (file, text) => {
  const src = text.replace(/\r\n/g, '\n');
  const isForm = /\.ya?ml$/i.test(file);
  let meta = {};
  let body = '';
  let fields = null;
  if (isForm) {
    meta = parseYaml(src) || {};
    fields = (Array.isArray(meta.body) ? meta.body : []).filter((f) => f && f.attributes);
  } else {
    const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (m) {
      meta = parseYaml(m[1]) || {};
      body = m[2].replace(/^\n+/, '');
    } else {
      body = src;
    }
  }
  return {
    id: file,
    name: String(meta.name || file.replace(/\.(md|ya?ml)$/i, '')),
    about: String(meta.description || meta.about || ''),
    title: String(meta.title || ''),
    labels: toList(meta.labels),
    assignees: toList(meta.assignees),
    issueType: meta.type ? String(meta.type) : '',
    body,
    fields,
  };
};

const readRaw = async (repo, file, token) => {
  const text = await ghGet(`/repos/${repo}/contents/${DIR}/${encodeURIComponent(file)}`, token, true);
  return typeof text === 'string' ? text : '';
};

const readDir = async (repo, token) => {
  try {
    const list = await ghGet(`/repos/${repo}/contents/${DIR}`, token);
    return Array.isArray(list) ? list.filter((f) => f.type === 'file') : [];
  } catch (e) {
    // 404 = nincs ilyen mappa. Más hibát (pl. nincs net) továbbadunk, hogy ne jegyezzük meg „nincs sablon”-ként.
    if (e && e.status === 404) return [];
    throw e;
  }
};

// A repó sablonjai. Ha a repóban nincs, a tulajdonos „.github” repójának alapsablonjai (a GitHub is így csinálja).
async function fetchIssueTemplates(owner, name, token) {
  let repo = `${owner}/${name}`;
  let files = await readDir(repo, token);
  if (!files.length) {
    repo = `${owner}/.github`;
    files = await readDir(repo, token);
  }
  const result = { templates: [], blank: true, links: [] };
  const parsed = await Promise.all(
    files.map(async (f) => {
      try {
        if (/^config\.ya?ml$/i.test(f.name)) {
          const cfg = parseYaml(await readRaw(repo, f.name, token)) || {};
          result.blank = cfg.blank_issues_enabled !== false;
          result.links = Array.isArray(cfg.contact_links) ? cfg.contact_links.filter((l) => l && l.url) : [];
          return null;
        }
        if (!/\.(md|ya?ml)$/i.test(f.name)) return null;
        const text = await readRaw(repo, f.name, token);
        return text ? parseTemplate(f.name, text) : null;
      } catch (e) {
        // Hibás sablonfájl: kihagyjuk.
        return null;
      }
    })
  );
  result.templates = parsed.filter(Boolean);
  return result;
}

// Gyorsítótár: a repó megnyitásakor előre letöltjük, így az „új issue” gombnál már nem kell várni.
const TTL = 5 * 60 * 1000;
const cache = new Map();
const EMPTY = { templates: [], blank: true, links: [] };
const cacheKey = (owner, name, token) => `${token || 'demo'}|${owner}/${name}`;

// Azonnali lekérdezés: null, ha még nincs meg.
export const peekIssueTemplates = (owner, name, token) => {
  const hit = cache.get(cacheKey(owner, name, token));
  return hit && hit.data && Date.now() - hit.at < TTL ? hit.data : null;
};

export function getIssueTemplates(owner, name, token) {
  const key = cacheKey(owner, name, token);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const entry = { at: Date.now(), data: null, promise: null };
  entry.promise = fetchIssueTemplates(owner, name, token).then(
    (data) => {
      entry.data = data;
      return data;
    },
    () => {
      cache.delete(key);
      return EMPTY;
    }
  );
  cache.set(key, entry);
  return entry.promise;
}