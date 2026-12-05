import { tr } from '../i18n/index';
import { REASON_ICON } from '../theme/icons';
import { fmt } from './format';

export const repoSheet = (r) => ({
  icon: r.isPrivate ? 'lock-closed-outline' : 'book-outline',
  overline: r.owner,
  title: r.name,
  body: tr(r.desc),
  meta: `${r.lang}  ·  ${fmt(r.stars)} ${tr('csillag')}  ·  ${tr('frissítve')} ${tr(r.updated)}`,
  url: r.url || `https://github.com/${r.owner}/${r.name}`,
  repo: { owner: r.owner, name: r.name, desc: r.desc, lang: r.lang, stars: r.stars, forks: r.forks, isPrivate: r.isPrivate, url: r.url },
});

export const notifSheet = (n) => ({
  icon: REASON_ICON[n.reason] || 'notifications-outline',
  overline: n.repo,
  title: tr(n.title),
  tTitle: true,
  body: '',
  meta: `${tr(n.meta)}  ·  ${tr(n.time)}`,
  url: n.url || `https://github.com/${n.repo}`,
});
