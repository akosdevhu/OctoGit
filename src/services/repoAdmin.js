import { GH_API } from '../config/constants';

// A repó-adminisztrációs végpontok (PUT/DELETE) gyakran üres, 204-es választ adnak, ezért a ghSend (ami mindig JSON-t vár) itt nem jó.
// Visszatérés: a JSON válasz, vagy null (üres válasz esetén). Hibánál status + detail mezős Error-t dob.
export async function adminCall(method, path, token, body) {
  const res = await fetch(GH_API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(method === 'GET' ? { 'Cache-Control': 'no-cache' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    e.detail = '';
    try {
      const j = await res.json();
      const first = j && j.errors && j.errors[0];
      e.detail = (first && (typeof first === 'string' ? first : first.message || first.code)) || (j && j.message) || '';
    } catch (x) {}
    throw e;
  }
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch (x) {
    return null;
  }
}

// Olyan lekérdezés, ahol a 404 / 403 / 422 „nincs bekapcsolva / nem elérhető” jelentésű.
export async function adminProbe(path, token) {
  try {
    return { ok: true, data: await adminCall('GET', path, token) };
  } catch (e) {
    return { ok: false, status: e.status };
  }
}

const enc = encodeURIComponent;
const repoBase = (owner, name) => `/repos/${owner}/${name}`;

export const listBranches = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/branches?per_page=100`, token);
  return (Array.isArray(d) ? d : []).map((b) => b.name);
};

// Munkatársak
export const listCollaborators = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/collaborators?affiliation=direct&per_page=100`, token);
  return Array.isArray(d) ? d : [];
};
export const listInvitations = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/invitations?per_page=100`, token);
  return Array.isArray(d) ? d : [];
};
export const addCollaborator = (owner, name, token, user, permission) =>
  adminCall('PUT', `${repoBase(owner, name)}/collaborators/${enc(user)}`, token, { permission });
export const removeCollaborator = (owner, name, token, user) =>
  adminCall('DELETE', `${repoBase(owner, name)}/collaborators/${enc(user)}`, token);
export const cancelInvitation = (owner, name, token, id) =>
  adminCall('DELETE', `${repoBase(owner, name)}/invitations/${id}`, token);

// Webhookok
export const listHooks = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/hooks?per_page=100`, token);
  return Array.isArray(d) ? d : [];
};
export const createHook = (owner, name, token, { url, secret, events, contentType }) =>
  adminCall('POST', `${repoBase(owner, name)}/hooks`, token, {
    name: 'web',
    active: true,
    events,
    config: { url, content_type: contentType || 'json', insecure_ssl: '0', ...(secret ? { secret } : {}) },
  });
export const patchHook = (owner, name, token, id, body) => adminCall('PATCH', `${repoBase(owner, name)}/hooks/${id}`, token, body);
export const testHook = (owner, name, token, id) => adminCall('POST', `${repoBase(owner, name)}/hooks/${id}/tests`, token);
export const deleteHook = (owner, name, token, id) => adminCall('DELETE', `${repoBase(owner, name)}/hooks/${id}`, token);

// Deploy kulcsok
export const listKeys = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/keys?per_page=100`, token);
  return Array.isArray(d) ? d : [];
};
export const createKey = (owner, name, token, { title, key, readOnly }) =>
  adminCall('POST', `${repoBase(owner, name)}/keys`, token, { title, key, read_only: readOnly });
export const deleteKey = (owner, name, token, id) => adminCall('DELETE', `${repoBase(owner, name)}/keys/${id}`, token);

// Actions változók (a titkos értékekhez (secrets) libsodium-titkosítás kellene, azokat az app nem kezeli)
export const listVariables = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/actions/variables?per_page=30`, token);
  return d && Array.isArray(d.variables) ? d.variables : [];
};
export const createVariable = (owner, name, token, vname, value) =>
  adminCall('POST', `${repoBase(owner, name)}/actions/variables`, token, { name: vname, value });
export const updateVariable = (owner, name, token, vname, value) =>
  adminCall('PATCH', `${repoBase(owner, name)}/actions/variables/${enc(vname)}`, token, { value });
export const deleteVariable = (owner, name, token, vname) =>
  adminCall('DELETE', `${repoBase(owner, name)}/actions/variables/${enc(vname)}`, token);

// Címkék
export const listLabels = async (owner, name, token) => {
  const d = await adminCall('GET', `${repoBase(owner, name)}/labels?per_page=100`, token);
  return Array.isArray(d) ? d : [];
};
export const createLabel = (owner, name, token, { lname, color, description }) =>
  adminCall('POST', `${repoBase(owner, name)}/labels`, token, { name: lname, color: String(color || 'ededed').replace(/^#/, ''), description: description || '' });
export const updateLabel = (owner, name, token, lname, body) => adminCall('PATCH', `${repoBase(owner, name)}/labels/${enc(lname)}`, token, body);
export const deleteLabel = (owner, name, token, lname) => adminCall('DELETE', `${repoBase(owner, name)}/labels/${enc(lname)}`, token);

// Biztonság (Dependabot riasztások, automatikus biztonsági javítások) és Actions
export const getSecurity = async (owner, name, token) => {
  const base = repoBase(owner, name);
  const [alerts, fixes, actions] = await Promise.all([
    adminProbe(`${base}/vulnerability-alerts`, token),
    adminProbe(`${base}/automated-security-fixes`, token),
    adminProbe(`${base}/actions/permissions`, token),
  ]);
  return {
    // A vulnerability-alerts 204-et ad, ha be van kapcsolva, 404-et, ha nincs.
    alerts: alerts.ok,
    alertsKnown: alerts.ok || alerts.status === 404,
    fixes: !!(fixes.ok && fixes.data && fixes.data.enabled),
    fixesKnown: fixes.ok || fixes.status === 404,
    actions: actions.ok ? !!(actions.data && actions.data.enabled) : null,
  };
};
export const setAlerts = (owner, name, token, on) => adminCall(on ? 'PUT' : 'DELETE', `${repoBase(owner, name)}/vulnerability-alerts`, token);
export const setFixes = (owner, name, token, on) => adminCall(on ? 'PUT' : 'DELETE', `${repoBase(owner, name)}/automated-security-fixes`, token);
export const setActions = (owner, name, token, enabled) => adminCall('PUT', `${repoBase(owner, name)}/actions/permissions`, token, { enabled });

// GitHub Pages
export const getPages = (owner, name, token) => adminProbe(`${repoBase(owner, name)}/pages`, token);
export const createPages = (owner, name, token, branch, path) =>
  adminCall('POST', `${repoBase(owner, name)}/pages`, token, { source: { branch, path } });
export const updatePages = (owner, name, token, branch, path) =>
  adminCall('PUT', `${repoBase(owner, name)}/pages`, token, { source: { branch, path } });
export const deletePages = (owner, name, token) => adminCall('DELETE', `${repoBase(owner, name)}/pages`, token);

// Ágvédelem
export const getProtection = (owner, name, token, branch) => adminProbe(`${repoBase(owner, name)}/branches/${enc(branch)}/protection`, token);
export const putProtection = (owner, name, token, branch, body) =>
  adminCall('PUT', `${repoBase(owner, name)}/branches/${enc(branch)}/protection`, token, body);
export const deleteProtection = (owner, name, token, branch) =>
  adminCall('DELETE', `${repoBase(owner, name)}/branches/${enc(branch)}/protection`, token);

// Átruházás másik felhasználóra / szervezetre
export const transferRepo = (owner, name, token, newOwner) =>
  adminCall('POST', `${repoBase(owner, name)}/transfer`, token, { new_owner: newOwner });

export const adminErr = (e, fallback) => {
  const s = e && e.status;
  if (s === 401) return 'A token érvénytelen vagy lejárt.';
  if (s === 403) return `Ehhez nincs jogosultságod (a tokened hatóköre vagy a repó beállításai nem engedik).${e.detail ? ` (${e.detail})` : ''}`;
  if (s === 404) return 'Nem található, vagy nincs hozzá jogosultságod.';
  if (s === 422) return `Érvénytelen adat.${e.detail ? ` (${e.detail})` : ''}`;
  return e && e.detail ? `${fallback} (${e.detail})` : fallback;
};
