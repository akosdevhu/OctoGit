module.exports = ({ config }) => ({
  ...config,
  updates: {
    ...(config.updates || {}),
    checkAutomatically: 'NEVER',
  },
  extra: {
    ...(config.extra || {}),
    changelog: process.env.CHANGELOG || '',
    changelogEn: process.env.CHANGELOG_EN || '',
  },
});