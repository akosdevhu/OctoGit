import { demoClone, demoErr, demoNow, isDemoRepo } from './demoData';

// A tesztrepó (demo-wallet) issue-i. Csak a memóriában élnek: az app újraindításakor törlődnek.
const db = { seq: 0, issues: [], comments: [] };
const USER = { login: 'octogit-demo', type: 'User', avatar_url: null };
const LABELS = [
  { id: 1, name: 'bug', color: 'd73a4a' },
  { id: 2, name: 'enhancement', color: 'a2eeef' },
  { id: 3, name: 'question', color: 'd876e3' },
  { id: 4, name: 'documentation', color: '0075ca' },
];
const toLabels = (names) => (names || []).map((n) => LABELS.find((l) => l.name === n) || { id: n, name: n, color: '888888' });

// Visszatérési érték: undefined, ha ez nem a tesztrepó issue-kérése.
export function demoIssueRoute(method, path, body) {
  const [pathOnly, query = ''] = String(path).split('?');
  const params = {};
  query.split('&').forEach((kv) => {
    const [k, v = ''] = kv.split('=');
    if (k) params[k] = decodeURIComponent(v);
  });

  if (pathOnly === '/search/issues') {
    const m = String(params.q || '').match(/repo:([^/\s]+)\/(\S+)/);
    if (!m || !isDemoRepo(m[1], m[2])) return undefined;
    const isPr = / is:pr/.test(params.q);
    const state = / is:closed/.test(params.q) ? 'closed' : 'open';
    const list = isPr ? [] : db.issues.filter((i) => i.state === state).reverse();
    return { total_count: list.length, items: demoClone(list) };
  }

  const m = pathOnly.match(/^\/repos\/([^/]+)\/([^/]+)\/(issues|labels)(\/.*)?$/);
  if (!m || !isDemoRepo(m[1], m[2])) return undefined;
  const [, owner, name, root, rest = ''] = m;
  if (root === 'labels') return method === 'GET' ? demoClone(LABELS) : undefined;

  if (rest === '') {
    if (method === 'GET') return demoClone(db.issues);
    if (method !== 'POST') return undefined;
    const number = ++db.seq;
    const issue = {
      id: number,
      number,
      title: body.title,
      body: body.body || '',
      state: 'open',
      state_reason: null,
      locked: false,
      user: USER,
      author_association: 'OWNER',
      labels: toLabels(body.labels),
      assignees: (body.assignees || []).map((login) => ({ login, avatar_url: null })),
      comments: 0,
      created_at: demoNow(),
      updated_at: demoNow(),
      html_url: `https://github.com/${owner}/${name}/issues/${number}`,
    };
    db.issues.push(issue);
    return demoClone(issue);
  }

  // Hozzászólás szerkesztése vagy törlése
  let x = rest.match(/^\/comments\/(\d+)$/);
  if (x) {
    const c = db.comments.find((k) => String(k.id) === x[1]);
    if (!c) throw demoErr(404);
    if (method === 'PATCH') {
      c.body = body.body;
      c.updated_at = demoNow();
      return demoClone(c);
    }
    if (method === 'DELETE') {
      db.comments = db.comments.filter((k) => k !== c);
      return null;
    }
    return undefined;
  }

  x = rest.match(/^\/(\d+)(\/timeline|\/comments)?$/);
  if (!x) return undefined;
  const issue = db.issues.find((i) => i.number === Number(x[1]));
  if (!issue) throw demoErr(404);
  const mine = () => db.comments.filter((c) => c.number === issue.number);

  if (!x[2]) {
    if (method === 'PATCH') {
      ['title', 'body', 'state', 'state_reason'].forEach((k) => body[k] !== undefined && (issue[k] = body[k]));
      if (body.labels) issue.labels = toLabels(body.labels);
      issue.updated_at = demoNow();
    }
    return demoClone(issue);
  }
  if (method === 'POST' && x[2] === '/comments') {
    const c = {
      id: 9000 + db.comments.length + 1,
      number: issue.number,
      event: 'commented',
      body: body.body,
      user: USER,
      author_association: 'OWNER',
      created_at: demoNow(),
      updated_at: demoNow(),
    };
    db.comments.push(c);
    issue.comments = mine().length;
    return demoClone(c);
  }
  return method === 'GET' ? demoClone(mine()) : undefined;
}
