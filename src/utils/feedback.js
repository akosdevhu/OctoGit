import { Platform } from 'react-native';
import { OCTOGIT_REPO } from '../config/constants';
import { appVersion } from './appInfo';
import { openExternal } from './links';

const deviceInfo = () => {
  const c = Platform.constants || {};
  if (Platform.OS === 'android') return [[c.Brand, c.Model].filter(Boolean).join(' '), `Android ${c.Release || Platform.Version}`].filter(Boolean).join(', ');
  return `iOS ${Platform.Version}`;
};

// A GitHub issue-űrlap mezői az id-jük alapján előre kitölthetők az URL-ből.
const openIssue = (template, fields) => {
  const query = Object.entries({ template, ...fields })
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return openExternal(`${OCTOGIT_REPO.url}/issues/new?${query}`);
};

export const reportBug = (theme) => openIssue('bug_report.yml', { version: appVersion(), device: deviceInfo(), theme });
export const requestFeature = () => openIssue('feature_request.yml', { version: appVersion() });
