import { FEED } from '../../data/mock';

const DEMO_WRITE_REPO = 'octogit-demo/demo-wallet';

export const isDemoRepo = (owner, name) => `${owner}/${name}`.toLowerCase() === DEMO_WRITE_REPO;

export const demoErr = (status) => {
  const e = new Error(String(status));
  e.status = status;
  e.detail = '';
  return e;
};

export const demoSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const DEMO_README = '# demo-wallet\n\nDemó repó: itt van írási jogod. Próbáld ki az új kiadás létrehozását, és csatolj hozzá fájlokat vagy képeket.\n';

export const DEMO_DB = { seq: 5000, files: null, releases: [] };

export const demoClone = (o) => JSON.parse(JSON.stringify(o));

export const demoNow = () => new Date().toISOString();

const DEMO_X_EXTRA = [
  { id: 'f10', owner: 'lumen', name: 'lumen-ui', desc: 'Letisztult UI-komponensek React Native-hez, sötét témával.', lang: 'TypeScript', stars: 4300, forks: 240, topics: ['react-native', 'ui', 'design-system'] },
  { id: 'f11', owner: 'ritmus', name: 'ritmus-cli', desc: 'Parancssori időkövető, amely egyetlen fájlban tárolja az adatokat.', lang: 'Go', stars: 1750, forks: 85, topics: ['cli', 'productivity'] },
  { id: 'f12', owner: 'kodex', name: 'kodex-lsp', desc: 'Gyors nyelvi szerver kisebb projektekhez.', lang: 'Rust', stars: 6100, forks: 330, topics: ['lsp', 'editor'] },
  { id: 'f13', owner: 'hullam', name: 'hullam-audio', desc: 'Hangfeldolgozó könyvtár mobil appokhoz.', lang: 'C++', stars: 2200, forks: 140, topics: ['audio', 'mobile'] },
  { id: 'f14', owner: 'tavasz', name: 'tavasz-forms', desc: 'Űrlapkezelő könyvtár validációval, függőségek nélkül.', lang: 'JavaScript', stars: 880, forks: 41, topics: ['forms', 'validation'] },
];

const DEMO_X_AGE = { f1: 3, f2: 6, f3: 0.5, f4: 5, f5: 20, f6: 2, f7: 10, f8: 0.4, f9: 25, f10: 0.8, f11: 9, f12: 18, f13: 4, f14: 28 };

const DEMO_X_ORGS = new Set(['tessera', 'orbit', 'hivatal-hu', 'mira']);

export const DEMO_X_REPOS = FEED.concat(DEMO_X_EXTRA).map((f, i) => ({
  ...f,
  idx: i,
  age: DEMO_X_AGE[f.id] != null ? DEMO_X_AGE[f.id] : 15,
  org: DEMO_X_ORGS.has(f.owner),
}));

const DEMO_X_TAIL = [
  'Egyszerű telepítés, részletes dokumentáció és aktív, segítőkész közösség.',
  'Példaprojektekkel és lépésenkénti útmutatóval érkezik, így percek alatt kipróbálható.',
  'Kicsi, gyors és könnyen bővíthető, a hibákat és az ötleteket szívesen fogadják.',
  'Rendszeres kiadásokkal, teljes tesztlefedettséggel és magyar nyelvű leírással.',
];

const demoXIso = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600000).toISOString();

export const demoXApiRepo = (r) => ({
  id: 7000 + r.idx,
  name: r.name,
  full_name: `${r.owner}/${r.name}`,
  owner: { login: r.owner, type: r.org ? 'Organization' : 'User', avatar_url: `demo:${r.owner}` },
  description: `${r.desc} ${DEMO_X_TAIL[r.idx % DEMO_X_TAIL.length]}`,
  _demo: true,
  language: r.lang,
  stargazers_count: r.stars,
  forks_count: r.forks,
  topics: r.topics || [],
  html_url: `https://github.com/${r.owner}/${r.name}`,
  private: false,
  default_branch: 'main',
  has_issues: true,
  pushed_at: demoXIso((r.idx + 1) * 5),
  updated_at: demoXIso((r.idx + 1) * 5),
  permissions: { pull: true },
});

export const demoXFiles = (r) => {
  const ext = { TypeScript: 'ts', JavaScript: 'js', Python: 'py', Rust: 'rs', Kotlin: 'kt', Go: 'go', 'C++': 'cpp' }[r.lang] || 'txt';
  return [
    { path: 'README.md', text: `# ${r.name}\n\n${r.desc}\n\n## Használat\n\nEz egy kamu demó repó a teszt módhoz.\n\n- Témák: ${(r.topics || []).join(', ')}\n- Nyelv: ${r.lang}\n` },
    { path: 'LICENSE', text: 'MIT License\n\nDemó tartalom.\n' },
    { path: `src/index.${ext}`, text: `// ${r.name}\n// Demó forrásfájl\n` },
    { path: `src/util.${ext}`, text: '// segédfüggvények\n' },
  ];
};

export const demoXReleases = (r) => {
  const base = 9000 + r.idx * 10;
  const full = `${r.owner}/${r.name}`;
  const mk = (k, tag, name, body, hoursAgo, pre) => {
    const at = demoXIso(hoursAgo);
    return {
      id: base + k, tag_name: tag, name, body, draft: false, prerelease: !!pre, target_commitish: 'main',
      created_at: at, published_at: at, assets: [], author: { login: r.owner, avatar_url: null },
      html_url: `https://github.com/${full}/releases/tag/${tag}`,
      tarball_url: `https://api.github.com/repos/${full}/tarball/${tag}`,
      zipball_url: `https://api.github.com/repos/${full}/zipball/${tag}`,
    };
  };
  return [
    mk(1, 'v1.2.0', `${r.name} 1.2`, `## Újdonságok\n* Gyorsabb indulás és kisebb memóriahasználat\n* Új beállítások a ${r.name} működéséhez\n* Számos hibajavítás és teljesen megújított dokumentáció`, (r.idx + 1) * 7, r.idx % 5 === 3),
    mk(2, 'v1.1.0', `${r.name} 1.1`, '## Változások\n* Kisebb javítások és stabilitási fejlesztések\n* Frissített függőségek, új példák', 24 * 18 + r.idx, false),
  ];
};

export function demoXActivity() {
  const src = ['frequent', 'watching', 'starred'];
  return DEMO_X_REPOS.filter((r) => r.age <= 25)
    .slice(0, 8)
    .map((r, i) => {
      const rel = demoXReleases(r)[0];
      return {
        id: `${r.owner}/${r.name}#${rel.tag_name}`,
        actor: r.owner,
        avatar: `demo:${r.owner}`,
        repo: `${r.owner}/${r.name}`,
        tag: rel.tag_name,
        title: rel.name !== rel.tag_name ? rel.name : '',
        body: rel.body || '',
        demoArt: true,
        at: rel.published_at,
        t: new Date(rel.published_at).getTime(),
        pre: !!rel.prerelease,
        source: src[i % 3],
      };
    })
    .sort((a, b) => b.t - a.t);
}
