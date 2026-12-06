// PM2 process file for the MedPoint API on the VPS.
// Start:   pm2 start deploy/ecosystem.config.js
// Secrets live in server/.env (loaded by `npm start` via --env-file-if-exists).
module.exports = {
  apps: [
    {
      name: 'medpoint-api',
      cwd: __dirname + '/../server',
      script: 'npm',
      args: 'start',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '400M',
      time: true,
    },
  ],
};
