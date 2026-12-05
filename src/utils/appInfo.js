import { ExpoConstants, ExpoUpdates } from '../lib/optional';

export const OTA_ENABLED = !!(ExpoUpdates && ExpoUpdates.isEnabled);

export const appVersion = () => {
  try {
    const c = ExpoConstants && (ExpoConstants.default || ExpoConstants);
    const cfg = c && (c.expoConfig || c.manifest);
    return (cfg && cfg.version) || '';
  } catch (e) {
    return '';
  }
};
