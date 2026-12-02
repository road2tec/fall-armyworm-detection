const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Allow exactly the inline theme script(s) in the built index.html (applies the saved theme before first paint).
// Hashes are computed at startup: restart the server after changing that script.
function inlineScriptHashes() {
  const file = path.join(__dirname, '..', 'client', 'dist', 'index.html');
  if (!fs.existsSync(file)) return [];
  return [...fs.readFileSync(file, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
}

const app = express();
app.use(helmet({
  crossOriginResourcePolicy: false,
  // blob: is required for the authenticated scan images and upload previews
  contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'data:', 'blob:'], scriptSrc: ["'self'", ...inlineScriptHashes()] } },
}));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
// limit password attempts only: /api/auth/me runs on every page load and must not count
app.use(['/api/auth/login', '/api/auth/register'], rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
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
