const express = require('express');
const path = require('path');
const config = require('./config/secrets');

const usersRouter = require('./routes/users');
const profileRouter = require('./routes/profile');
const toolsRouter = require('./routes/tools');
const filesRouter = require('./routes/files');
const importRouter = require('./routes/import');
const adminRouter = require('./routes/admin');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // VULNERABILITY: Permissive wildcard CORS
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    next();
  });

  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/health', (req, res) => {
    res.json({ ok: true, service: 'nodepulse-vuln-node' });
  });

  app.use('/api/users', usersRouter);
  app.use('/profile', profileRouter);
  app.use('/api/ping', toolsRouter);
  app.use('/api/files', filesRouter);
  app.use('/api/import', importRouter);
  app.use('/api/admin', adminRouter);

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(config.PORT, '0.0.0.0', () => {
    console.log(`NodePulse vulnerable target listening on port ${config.PORT}`);
  });
}

module.exports = { createApp };
