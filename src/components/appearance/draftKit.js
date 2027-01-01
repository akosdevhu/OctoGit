import { getCustom, getCustomSrc, setCustomKit } from '../../theme/themes';
import { setActiveTheme } from '../../theme/theme';

// A szerkesztő idejére a még el nem mentett kit lesz az aktív, így minden valódi komponens azt rajzolja.
// Kilépéskor / mentés előtt a korábbi állapot kerül vissza.
let before = null;

export function applyDraftKit(src, activeId) {
  if (!before) before = { src: getCustomSrc(), id: activeId };
  setCustomKit(src);
  setActiveTheme('custom');
  return getCustom();
}

export function restoreKit() {
  if (!before) return;
  setCustomKit(before.src);
  setActiveTheme(before.id);
  before = null;
}
