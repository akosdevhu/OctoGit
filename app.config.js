const fs = require('fs');
const path = require('path');

const readLog = (name) => {
  try {
    return fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/^\uFEFF/, '').trim();
  } catch (e) {
    return '';
  }
};

module.exports = ({ config }) => ({
  ...config,
  updates: {
    ...(config.updates || {}),
    checkAutomatically: 'NEVER',
  },
  extra: {
    ...(config.extra || {}),
    changelog: process.env.CHANGELOG || readLog('changelog.txt'),
    changelogEn: process.env.CHANGELOG_EN || readLog('changelog.en.txt'),
  },
});