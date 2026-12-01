const { execSync } = require('child_process');
const fs = require('fs');

const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '');
const message = process.argv[2] || 'update';
const branch = process.argv[3] || 'production';

execSync(`eas update --branch ${branch} --message "${message}"`, {
  stdio: 'inherit',
  env: {
    ...process.env,
    CHANGELOG: read('changelog.txt'),
    CHANGELOG_EN: read('changelog.en.txt'),
  },
});