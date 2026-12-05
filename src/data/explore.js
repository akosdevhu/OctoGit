export const EXPLORE_RANGES = [
  { key: 'day', label: 'Ma', days: 1 },
  { key: 'week', label: 'Ezen a héten', days: 7 },
  { key: 'month', label: 'Ebben a hónapban', days: 30 },
];

export const EXPLORE_VIEWS = [
  { key: 'activity', label: 'Tevékenység' },
  { key: 'trending', label: 'Felkapott' },
];

export const EXPLORE_LANGS = [
  { key: 'all', label: 'Minden nyelv' },
  ...['JavaScript', 'TypeScript', 'Python', 'Go', 'Rust', 'Kotlin', 'Swift', 'Java', 'C++', 'C#', 'Dart', 'PHP', 'Ruby'].map(
    (l) => ({ key: l, label: l })
  ),
];

const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Rust: '#dea584', Go: '#00ADD8',
  Kotlin: '#A97BFF', Swift: '#F05138', Java: '#b07219', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600',
  Ruby: '#701516', PHP: '#4F5D95', Dart: '#00B4AB', Shell: '#89e051', HTML: '#e34c26', CSS: '#663399',
  Vue: '#41b883', Svelte: '#ff3e00', Lua: '#000080', Zig: '#ec915c', Scala: '#c22d40', Elixir: '#6e4a7e',
  Haskell: '#5e5086', 'Objective-C': '#438eff', Dockerfile: '#384d54', Nix: '#7e7eff', R: '#198CE7',
  'Jupyter Notebook': '#DA5B0B', PowerShell: '#012456', Perl: '#0298c3', Makefile: '#427819',
  Assembly: '#6E4C13', 'Vim Script': '#199f4b', Clojure: '#db5855', Julia: '#a270ba', MATLAB: '#e16737',
};

export const langColor = (l) => LANG_COLORS[l] || '#8a8a8a';

export const GH_EXPLORE_RAW = 'https://raw.githubusercontent.com/github/explore/main';

export const topicLogo = (name) => `${GH_EXPLORE_RAW}/topics/${name}/${name}.png`;

const collectionImg = (slug) => `${GH_EXPLORE_RAW}/collections/${slug}/${slug}.png`;

export const avatarOf = (login) => `https://github.com/${login}.png?size=80`;

export const PERIOD_TEXT = { day: 'ma', week: 'ezen a héten', month: 'ebben a hónapban' };

const EXPLORE_NOTES = {
  repos: '',
  devs: 'A felkapott repók mögött álló fejlesztők és szervezetek.',
  topics: 'A GitHub kiemelt témái.',
  collections: 'Válogatások egy-egy témában.',
};

const EXPLORE_COLLECTIONS = [
  { slug: 'machine-learning', title: 'Machine learning', desc: 'Algoritmusok, amelyek adatokból jósolnak: eszközök és könyvtárak a gépi tanuláshoz.', en: 'Algorithms that make data-based predictions: tools and libraries for machine learning.' },
  { slug: 'front-end-javascript-frameworks', title: 'Front-end JavaScript frameworks', desc: 'Eszközök, amelyekkel egyoldalas alkalmazásokat építhetsz.', en: 'Tools that help you build single-page applications.' },
  { slug: 'devops-tools', title: 'DevOps tools', desc: 'Szerverek kezeléséhez és magabiztosabb, gyakoribb telepítéshez.', en: 'Manage servers and deploy more often with more confidence.' },
  { slug: 'design-essentials', title: 'Design essentials', desc: 'A web legjobb dizájnkönyvtárai lenyűgöző termékekhez.', en: 'The best design libraries on the web for stunning products.' },
  { slug: 'clean-code-linters', title: 'Clean code linters', desc: 'Ellenőrizd, hogy a kódod megfelel a stílusútmutatónak.', en: 'Make sure your code matches your style guide.' },
  { slug: 'open-source-organizations', title: 'Open source organizations', desc: 'Kormányoktól a diákklubokig: csoportok, amelyek a GitHubon dolgoznak együtt.', en: 'From governments to student clubs: groups collaborating on GitHub.' },
  { slug: 'open-data', title: 'Open data', desc: 'Nyílt, géppel olvasható adathalmazok közzététele és közös munka a GitHubon.', en: 'Store, publish and collaborate on open, machine-readable datasets.' },
  { slug: 'open-journalism', title: 'Open journalism', desc: 'Így használják a szerkesztőségek és az adatújságírók a nyílt forráskódot.', en: 'How newsrooms and data journalists use open source.' },
  { slug: 'government-apps', title: 'Government apps', desc: 'Kormányok által készített oldalak, appok és eszközök.', en: 'Sites, apps and tools built by governments around the world.' },
  { slug: 'music', title: 'Music', desc: 'Zenei témájú repók.', en: 'Musically themed repositories.' },
  { slug: 'hacking-minecraft', title: 'Hacking Minecraft', desc: 'Vidd tovább a Minecraftot ezekkel a projektekkel.', en: 'Take Minecraft further with these projects.' },
  { slug: 'javascript-game-engines', title: 'JavaScript Game Engines', desc: 'JavaScript játékmotorok böngészős játékokhoz.', en: 'JavaScript game engines for browser games.' },
  { slug: 'github-browser-extensions', title: 'GitHub Browser Extensions', desc: 'Hasznos böngészőbővítmények a GitHub személyre szabásához.', en: 'Useful browser extensions to personalize GitHub.' },
  { slug: 'github-pages-examples', title: 'GitHub Pages examples', desc: 'Remek példák GitHub Pages projektekre.', en: 'Fine examples of projects using GitHub Pages.' },
  { slug: 'made-in-africa', title: 'Made in Africa', desc: 'Afrikai fejlesztők projektjei.', en: 'Projects made by developers in Africa.' },
];

const FALLBACK_TOPICS = [
  'javascript', 'python', 'react', 'react-native', 'machine-learning', 'android', 'rust', 'docker',
  'linux', 'api', 'game-development', 'security',
].map((n) => ({ name: n, title: n, desc: '', logo: topicLogo(n) }));

export const sinceDate = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
