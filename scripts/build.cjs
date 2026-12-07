// `npm run build`: builds the Angular site into dist/.
// On a fresh checkout (Hostinger runs `npm install` and then this script) it first installs the
// API's own packages in server/, so `node server.js` can start the API and serve the site.
// Locally server/node_modules already exists, so this is just `ng build`.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

if (!fs.existsSync(path.join(root, 'server', 'node_modules'))) {
  console.log('Installing the API packages (server/)…');
  run('npm --prefix server ci --omit=dev');
}
run('npx ng build');
