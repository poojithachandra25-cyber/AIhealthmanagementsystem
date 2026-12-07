// Runs after `npm install` at the project root.
// Hostinger's Express preset runs `npm install` and then starts server.js, without a build step,
// so the Angular site is built here when dist/ does not exist yet. Locally, once dist/ exists,
// this does nothing; rebuild with `npm run build` as usual.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const index = path.join(root, 'dist', 'hospital-management-system', 'browser', 'index.html');

if (process.env.SKIP_SITE_BUILD) {
  console.log('postinstall: SKIP_SITE_BUILD is set, not building the site.');
} else if (fs.existsSync(index)) {
  console.log('postinstall: site already built (dist/), skipping.');
} else {
  console.log('postinstall: building the Angular site into dist/ …');
  execSync('npx ng build', { cwd: root, stdio: 'inherit' });
}
