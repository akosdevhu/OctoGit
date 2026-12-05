import { EN_MONTHS, HU_MONTHS } from '../config/constants';
import { CUR_LANG } from '../i18n/index';

export const fmt = (n) =>
  n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);

export const fmtSize = (b) =>
  b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';

export const fmtDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d.getTime())) return '';
  if (CUR_LANG === 'en') return `${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  return `${d.getFullYear()}. ${HU_MONTHS[d.getMonth()]} ${d.getDate()}.`;
};

export const agoStr = (iso) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (isNaN(t)) return '';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'most';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} perce`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} órája`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} napja`;
  if (d < 30) return `${Math.floor(d / 7)} hete`;
  if (d < 365) return `${Math.floor(d / 30)} hónapja`;
  return `${Math.floor(d / 365)} éve`;
};
