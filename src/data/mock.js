export const REPOS = [
  { id: 'r1', owner: 'octogit-demo', name: 'demo-wallet', desc: 'A demo project', lang: 'JavaScript', stars: 3, forks: 0, updated: '12 perce', isPrivate: false, scope: ['mine'] },
  { id: 'r2', owner: 'octogit-demo', name: 'demo-home', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '3 órája', isPrivate: true, scope: ['mine'] },
  { id: 'r3', owner: 'octogit-demo', name: 'demo-client', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '1 hete', isPrivate: true, scope: ['mine'] },
  { id: 'r4', owner: 'octogit-demo', name: 'demo-writer', desc: 'A demo project', lang: 'JavaScript', stars: 0, forks: 0, updated: '2 hete', isPrivate: true, scope: ['mine'] },
  { id: 'r5', owner: 'expo', name: 'expo', desc: 'Platform univerzális natív appok készítéséhez Reacttel', lang: 'TypeScript', stars: 46000, forks: 5200, updated: '1 órája', isPrivate: false, scope: ['starred'] },
  { id: 'r6', owner: 'facebook', name: 'react-native', desc: 'Keretrendszer natív appokhoz Reacttel', lang: 'C++', stars: 120000, forks: 24000, updated: 'tegnap', isPrivate: false, scope: ['starred'] },
  { id: 'r7', owner: 'software-mansion', name: 'react-native-reanimated', desc: 'Animációs könyvtár React Native-hez', lang: 'TypeScript', stars: 9000, forks: 1200, updated: '2 napja', isPrivate: false, scope: ['starred'] },
];

export const MOCK_USER = { name: 'Demo User', login: 'octogit-demo', avatar: null, repos: 8, followers: 2, following: 5 };

export const MOCK_ORGS = [
  { id: 'o1', title: 'expo', sub: 'Platform univerzális natív appokhoz', url: 'https://github.com/expo' },
  { id: 'o2', title: 'facebook', sub: 'Meta nyílt forráskódú projektjei', url: 'https://github.com/facebook' },
];

export const MOCK_GISTS = [
  { id: 'g1', title: 'rn-gesture-minta.js', sub: 'publikus  ·  1 fájl  ·  2 napja', url: 'https://gist.github.com' },
  { id: 'g2', title: 'jegyzetek.md', sub: 'titkos  ·  1 fájl  ·  1 hete', url: 'https://gist.github.com' },
];

export const SETTINGS_LINKS = [
  { id: 's1', title: 'Fiók beállításai', sub: 'github.com/settings/profile', url: 'https://github.com/settings/profile' },
  { id: 's2', title: 'Értesítési beállítások', sub: 'github.com/settings/notifications', url: 'https://github.com/settings/notifications' },
  { id: 's3', title: 'Engedélyezett alkalmazások', sub: 'github.com/settings/applications', url: 'https://github.com/settings/applications' },
];

export const REPO_FILTERS = [
  { key: 'all', label: 'Mind' },
  { key: 'mine', label: 'Saját' },
  { key: 'starred', label: 'Csillagozott' },
  { key: 'watching', label: 'Figyelt' },
  { key: 'private', label: 'Privát' },
];

export const FEED = [
  { id: 'f1', owner: 'nordlicht', name: 'pocketbase-rn', desc: 'PocketBase kliens React Native-hez, offline szinkronnal és típusokkal.', lang: 'TypeScript', stars: 2400, forks: 180, trend: '+120 ma', topics: ['react-native', 'backend', 'offline'], tags: ['felkapott', 'Mobil'] },
  { id: 'f2', owner: 'tessera', name: 'tessera', desc: 'Moduláris jegyzetelő alkalmazás helyi tárolással és titkosítással.', lang: 'Rust', stars: 8700, forks: 410, trend: '+310 ma', topics: ['notes', 'privacy', 'desktop'], tags: ['felkapott', 'Rust'] },
  { id: 'f3', owner: 'kavics', name: 'kavics', desc: 'Minimalista időzítő és fókusz app, reklám és fiók nélkül.', lang: 'Kotlin', stars: 640, forks: 32, trend: 'új', topics: ['android', 'productivity'], tags: ['új', 'Mobil'] },
  { id: 'f4', owner: 'hivatal-hu', name: 'ugyfelkapu-cli', desc: 'Magyar hivatali űrlapok kitöltése parancssorból.', lang: 'Python', stars: 1300, forks: 90, trend: '+45 ma', topics: ['cli', 'automation'], tags: ['felkapott', 'Python'] },
  { id: 'f5', owner: 'orbit', name: 'orbit-charts', desc: 'Gyors, kicsi diagramkönyvtár, függőségek nélkül.', lang: 'JavaScript', stars: 15200, forks: 900, trend: '+80 ma', topics: ['charts', 'dataviz'], tags: ['felkapott', 'JavaScript'] },
  { id: 'f6', owner: 'mira', name: 'mira-player', desc: 'Nyílt forráskódú helyi zenelejátszó, szép felülettel.', lang: 'Kotlin', stars: 5200, forks: 260, trend: 'új', topics: ['music', 'android', 'player'], tags: ['új', 'Mobil'] },
  { id: 'f7', owner: 'fenyo', name: 'fenyo-sync', desc: 'Fájlszinkron több eszköz között, szerver nélkül.', lang: 'Rust', stars: 3100, forks: 140, trend: 'új', topics: ['sync', 'p2p'], tags: ['új', 'Rust'] },
  { id: 'f8', owner: 'daruvasarlo', name: 'scraper-kit', desc: 'Weboldal-adatgyűjtő eszközkészlet kezdőknek.', lang: 'Python', stars: 980, forks: 70, trend: 'új', topics: ['scraping', 'data'], tags: ['új', 'Python'] },
  { id: 'f9', owner: 'szivarvany', name: 'rn-gestures', desc: 'Kézmozdulatok és animációk React Native-hez, példákkal.', lang: 'JavaScript', stars: 1900, forks: 120, trend: '+22 ma', topics: ['react-native', 'animation'], tags: ['JavaScript', 'Mobil'] },
];

export const INITIAL_NOTIFS = [
  { id: 'n1', repo: 'octogit-demo/demo-wallet', title: 'Vonalkód-olvasó nem találja a kamerát Androidon', reason: 'comment', meta: 'hozzászólás', time: '12 perce', unread: true },
  { id: 'n2', repo: 'expo/expo', title: 'Fix SecureStore keychain access on iOS 18', reason: 'review', meta: 'review kérés', time: '1 órája', unread: true },
  { id: 'n3', repo: 'octogit-demo/demo-home', title: 'Eszközlista betöltési hiba', reason: 'assign', meta: 'hozzád rendelték', time: '3 órája', unread: true },
  { id: 'n4', repo: 'octogit-demo/demo-client', title: 'Add dark mode tokens to theme', reason: 'review', meta: 'review kérés', time: '5 órája', unread: true },
  { id: 'n5', repo: 'facebook/react-native', title: 'Update Hermes to latest version', reason: 'watch', meta: 'követett', time: 'tegnap', unread: false },
  { id: 'n6', repo: 'octogit-demo/demo-wallet', title: 'Kártyák rendezése húzással', reason: 'mention', meta: 'megemlítés', time: '2 napja', unread: false },
];
