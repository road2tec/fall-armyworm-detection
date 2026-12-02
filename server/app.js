const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(helmet({
  crossOriginResourcePolicy: false,
  // blob: is required for the authenticated scan images and upload previews; unsplash serves the landing photo
  contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com'] } },
}));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
app.use('/api', require('./routes/main'));
app.use('/api', require('./routes/report'));
app.use('/api/admin', require('./routes/admin'));

const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use((err, req, res, next) => {
  const code = err.message === 'unsupported_file_type' ? 415 : err.code === 'LIMIT_FILE_SIZE' ? 413 : err.name === 'CastError' ? 404 : 500;
  if (code === 500) require('./services/core').log('error', err.message, { url: req.originalUrl });
  res.status(code).json({ error: code === 500 ? 'server_error' : err.message });
});
module.exports = app;
