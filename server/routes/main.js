const router = require('express').Router();
const bcrypt = require('bcryptjs');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const { User, Field, Scan, Notification, Feedback } = require('../models');
const { sign, auth } = require('../middleware/auth');
const { ml, ML, cropInfo, fuse, alert, log } = require('../services/core');
const advisory = require('../data/advisory.json');

const UP = path.join(__dirname, '..', 'uploads');
const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (req, f, cb) => { const ok = /\.(jpe?g|png|webp)$/i.test(f.originalname) && /^image\//.test(f.mimetype); cb(ok ? null : new Error('unsupported_file_type'), ok); },
});
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, language: u.language, prefs: u.prefs, phone: u.phone });

// ---- auth
router.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password, phone, language } = req.body;
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8) return res.status(400).json({ error: 'validation_failed' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ error: 'email_in_use' });
  const u = await User.create({ name, email, phone, language: language === 'mr' ? 'mr' : 'en', passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(u), user: pub(u) });
}));
router.post('/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !u.active || !(await bcrypt.compare(req.body.password || '', u.passwordHash))) return res.status(401).json({ error: 'bad_credentials' });
  res.json({ token: sign(u), user: pub(u) });
}));
router.get('/auth/me', auth, (req, res) => res.json({ user: pub(req.user) }));
router.patch('/auth/me', auth, wrap(async (req, res) => {
  const { name, phone, language, prefs } = req.body;
  if (name) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (['en', 'mr'].includes(language)) req.user.language = language;
  if (prefs) req.user.prefs = { ...req.user.prefs.toObject?.(), ...prefs };
  await req.user.save(); res.json({ user: pub(req.user) });
}));

router.get('/advisory', (req, res) => res.json(advisory));

// ---- fields (owner-scoped)
const ownField = (req) => Field.findOne({ _id: req.params.id, owner: req.user._id });
router.get('/fields', auth, wrap(async (req, res) => {
  const fields = await Field.find({ owner: req.user._id }).sort('-createdAt');
  res.json(await Promise.all(fields.map(async (f) => ({ ...f.toObject(), crop: await cropInfo(f) }))));
}));
router.post('/fields', auth, wrap(async (req, res) => {
  const b = req.body;
  if (!b.name || !b.sowingDate || isNaN(new Date(b.sowingDate))) return res.status(400).json({ error: 'validation_failed' });
  const loc = b.location || {};
  if (loc.lat != null && (loc.lat < -90 || loc.lat > 90 || loc.lon < -180 || loc.lon > 180)) return res.status(400).json({ error: 'bad_coordinates' });
  const f = await Field.create({ ...b, owner: req.user._id, location: { ...loc, consent: loc.lat != null } });
  res.status(201).json({ ...f.toObject(), crop: await cropInfo(f) });
}));
router.get('/fields/:id', auth, wrap(async (req, res) => {
  const f = await ownField(req); if (!f) return res.status(404).json({ error: 'not_found' });
  res.json({ ...f.toObject(), crop: await cropInfo(f) });
}));
router.patch('/fields/:id', auth, wrap(async (req, res) => {
  const f = await ownField(req); if (!f) return res.status(404).json({ error: 'not_found' });
  for (const k of ['name', 'farmerName', 'location', 'areaAcres', 'sowingDate', 'variety', 'irrigation', 'stageOverride']) if (k in req.body) f[k] = req.body[k] || undefined;
  await f.save(); res.json({ ...f.toObject(), crop: await cropInfo(f) });
}));
router.post('/fields/:id/history', auth, wrap(async (req, res) => {
  const f = await ownField(req); if (!f) return res.status(404).json({ error: 'not_found' });
  f.history.push({ date: req.body.date || new Date(), kind: req.body.kind, note: req.body.note }); await f.save(); res.json(f);
}));
router.delete('/fields/:id', auth, wrap(async (req, res) => {
  const f = await ownField(req); if (!f) return res.status(404).json({ error: 'not_found' });
  await f.deleteOne(); res.json({ ok: true });
}));

// ---- weather / prediction
async function weatherFor(field) {
  const { lat, lon } = field.location || {};
  if (lat == null || lon == null) return { weather: null, suitability: null, error: 'no_location' };
  try {
    const crop = await cropInfo(field);
    const [w, s] = await Promise.all([
      ml.get(`${ML()}/weather`, { params: { lat, lon } }),
      ml.get(`${ML()}/risk/suitability`, { params: { lat, lon, crop_stage: crop.stage } }),
    ]);
    return { weather: w.data, suitability: s.data };
  } catch (e) { log('warn', 'weather_failed', { msg: e.message }); return { weather: null, suitability: null, error: 'weather_unavailable' }; }
}
router.get('/weather', auth, wrap(async (req, res) => {
  const { lat, lon } = req.query;
  try { res.json((await ml.get(`${ML()}/weather`, { params: { lat, lon } })).data); }
  catch (e) { res.status(e.response?.status || 503).json({ error: 'weather_unavailable' }); }
}));
router.get('/fields/:id/prediction', auth, wrap(async (req, res) => {
  const f = await ownField(req); if (!f) return res.status(404).json({ error: 'not_found' });
  const r = await weatherFor(f);
  const crop = await cropInfo(f);
  const risk = r.suitability ? await fuse(null, r.suitability) : { level: 'unknown', reasons: ['missing_input'] };
  res.json({ ...r, crop, kind: 'environmental_suitability_fallback', trainedModel: null, risk });
}));

// ---- scans
router.post('/scans', auth, upload.single('image'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'image_required' });
  let field = null;
  if (req.body.fieldId) { field = await Field.findOne({ _id: req.body.fieldId, owner: req.user._id }); if (!field) return res.status(404).json({ error: 'not_found' }); }
  const fd = new FormData(); fd.append('image', req.file.buffer, { filename: req.file.originalname, contentType: req.file.mimetype });
  let result;
  try { result = (await ml.post(`${ML()}/detect`, fd, { headers: fd.getHeaders(), maxBodyLength: Infinity })).data; }
  catch (e) {
    if (e.response) return res.status(e.response.status === 500 ? 502 : e.response.status).json({ error: e.response.data?.detail || 'detection_failed' });
    log('error', 'ml_down', { msg: e.message }); return res.status(503).json({ error: 'ml_service_unavailable' });
  }
  const id = crypto.randomBytes(12).toString('hex');
  const imageFile = `${id}${path.extname(req.file.originalname).toLowerCase()}`;
  fs.writeFileSync(path.join(UP, imageFile), req.file.buffer);
  const annotatedFile = `${id}_ann.jpg`;
  fs.writeFileSync(path.join(UP, annotatedFile), Buffer.from(result.annotated_jpeg_b64, 'base64'));
  delete result.annotated_jpeg_b64;
  const wx = field ? await weatherFor(field) : { weather: null, suitability: null };
  const crop = field ? await cropInfo(field) : {};
  const risk = await fuse(result, wx.suitability);
  const scan = await Scan.create({ owner: req.user._id, field: field?._id, imageFile, annotatedFile, result, weather: wx.weather && { source: wx.weather.source, fetched_at: wx.weather.fetched_at, current: wx.weather.current, daily: wx.weather.daily, cached: wx.weather.cached, stale: wx.weather.stale }, suitability: wx.suitability, risk, cropAgeDays: crop.ageDays, cropStage: crop.stage, reviewStatus: ['uncertain_more_photos_needed', 'image_quality_insufficient', 'unsupported_image'].includes(result.verdict) ? 'flagged' : 'none' });
  const fid = field?._id; const p = { field: field?.name };
  if (result.verdict === 'faw_larva_detected') await alert(req.user._id, fid, 'larva_detected', 'critical', p, 6);
  else if (['suspected_faw_infestation', 'leaf_damage_cause_uncertain'].includes(result.verdict)) await alert(req.user._id, fid, 'suspected_infestation', 'warning', p, 12);
  if (risk.level === 'high') await alert(req.user._id, fid, 'high_risk', 'critical', p, 12);
  res.status(201).json(scan);
}));
router.get('/scans', auth, wrap(async (req, res) => {
  const q = { owner: req.user._id }; if (req.query.field) q.field = req.query.field;
  res.json(await Scan.find(q).sort('-createdAt').limit(+req.query.limit || 100).populate('field', 'name'));
}));
async function scanFor(req) {
  const s = await Scan.findById(req.params.id).populate('field', 'name farmerName location sowingDate');
  return s && (String(s.owner) === String(req.user._id) || req.user.role === 'admin') ? s : null;
}
router.get('/scans/:id', auth, wrap(async (req, res) => { const s = await scanFor(req); s ? res.json(s) : res.status(404).json({ error: 'not_found' }); }));
router.get('/scans/:id/image', auth, wrap(async (req, res) => {
  const s = await scanFor(req); if (!s) return res.status(404).json({ error: 'not_found' });
  res.sendFile(path.join(UP, req.query.type === 'annotated' ? s.annotatedFile : s.imageFile));
}));
router.post('/scans/:id/feedback', auth, wrap(async (req, res) => {
  const s = await scanFor(req); if (!s) return res.status(404).json({ error: 'not_found' });
  await Feedback.create({ scan: s._id, user: req.user._id, correctLabel: req.body.correctLabel, note: req.body.note });
  s.reviewStatus = 'flagged'; await s.save(); res.status(201).json({ ok: true });
}));
router.get('/scans.csv', auth, wrap(async (req, res) => {
  const rows = await Scan.find({ owner: req.user._id }).sort('-createdAt').populate('field', 'name');
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const out = ['date,field,verdict,larva_count,risk,crop_stage,model_version', ...rows.map((s) => [s.createdAt.toISOString(), s.field?.name, s.result?.verdict, s.result?.larva_count, s.risk?.level, s.cropStage, s.result?.model_version].map(esc).join(','))];
  res.type('text/csv').attachment('scans.csv').send(out.join('\n'));
}));

// ---- notifications
router.get('/notifications', auth, wrap(async (req, res) => res.json(await Notification.find({ owner: req.user._id }).sort('-createdAt').limit(200))));
router.post('/notifications/read', auth, wrap(async (req, res) => {
  await Notification.updateMany({ owner: req.user._id, ...(req.body.id ? { _id: req.body.id } : {}) }, { read: true }); res.json({ ok: true });
}));

// ---- dashboard
router.get('/dashboard', auth, wrap(async (req, res) => {
  const owner = req.user._id;
  const [fields, scans, latest, unread, recent] = await Promise.all([
    Field.countDocuments({ owner }), Scan.countDocuments({ owner }),
    Scan.findOne({ owner }).sort('-createdAt').populate('field', 'name'),
    Notification.countDocuments({ owner, read: false }), Scan.find({ owner }).sort('-createdAt').limit(30).select('createdAt risk result.verdict'),
  ]);
  const highRiskFields = await Scan.aggregate([{ $match: { owner } }, { $sort: { createdAt: -1 } }, { $group: { _id: '$field', level: { $first: '$risk.level' } } }, { $match: { level: 'high' } }, { $count: 'n' }]);
  res.json({ fields, scans, unread, latest, highRiskFields: highRiskFields[0]?.n || 0, trend: recent.reverse() });
}));

module.exports = router;
