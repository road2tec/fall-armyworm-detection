const router = require('express').Router();
const { User, Field, Scan, Feedback, Setting, Log } = require('../models');
const { auth, admin } = require('../middleware/auth');
const { ml, ML, getSetting, DEFAULT_STAGES } = require('../services/core');
const fs = require('fs');
const path = require('path');

router.use(auth, admin);
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

router.get('/overview', wrap(async (req, res) => {
  const [users, fields, scans, flagged] = await Promise.all([User.countDocuments({ role: 'farmer' }), Field.countDocuments(), Scan.countDocuments(), Scan.countDocuments({ reviewStatus: 'flagged' })]);
  res.json({ users, fields, scans, flagged });
}));
router.get('/users', wrap(async (req, res) => res.json(await User.find().select('-passwordHash').sort('-createdAt'))));
router.patch('/users/:id', wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ error: 'cannot_modify_self' });
  const u = await User.findByIdAndUpdate(req.params.id, { active: !!req.body.active }, { new: true }).select('-passwordHash'); res.json(u);
}));
router.get('/fields', wrap(async (req, res) => res.json(await Field.find().populate('owner', 'name email').sort('-createdAt').limit(500))));
router.get('/scans', wrap(async (req, res) => {
  const q = req.query.status ? { reviewStatus: req.query.status } : {};
  res.json(await Scan.find(q).populate('owner', 'name').populate('field', 'name').sort('-createdAt').limit(300));
}));
router.patch('/scans/:id/review', wrap(async (req, res) => {
  const s = await Scan.findByIdAndUpdate(req.params.id, { reviewStatus: req.body.status }, { new: true }); res.json(s);
}));
router.get('/feedback', wrap(async (req, res) => res.json(await Feedback.find().populate('scan', 'result.verdict').sort('-createdAt').limit(200))));
// Regional analytics from actual observations only; absent districts are "no observations", never "infestation-free".
router.get('/regional', wrap(async (req, res) => {
  res.json(await Scan.aggregate([
    { $lookup: { from: 'fields', localField: 'field', foreignField: '_id', as: 'f' } }, { $unwind: '$f' },
    { $group: { _id: { state: '$f.location.state', district: '$f.location.district' }, observations: { $sum: 1 },
      larva: { $sum: { $cond: [{ $eq: ['$result.verdict', 'faw_larva_detected'] }, 1, 0] } },
      suspected: { $sum: { $cond: [{ $in: ['$result.verdict', ['suspected_faw_infestation', 'leaf_damage_cause_uncertain']] }, 1, 0] } } } },
    { $sort: { observations: -1 } }]));
}));
router.get('/settings', wrap(async (req, res) => res.json({
  thresholds: await getSetting('thresholds', { highProb: 0.7, medProb: 0.4 }), stages: await getSetting('stages', DEFAULT_STAGES) })));
router.put('/settings/:key', wrap(async (req, res) => {
  if (!['thresholds', 'stages'].includes(req.params.key)) return res.status(400).json({ error: 'unknown_setting' });
  await Setting.findOneAndUpdate({ key: req.params.key }, { value: req.body.value }, { upsert: true }); res.json({ ok: true });
}));
router.get('/system', wrap(async (req, res) => {
  let mlStatus = { status: 'down' };
  try { mlStatus = (await ml.get(`${ML()}/health`, { timeout: 3000 })).data; } catch {}
  const card = path.join(__dirname, '..', '..', 'models', 'detection', 'UPSTREAM_MODEL_CARD.md');
  res.json({ ml: mlStatus, modelCard: fs.existsSync(card) ? fs.readFileSync(card, 'utf8') : null,
    note: 'Metrics in the model card are upstream validation figures, not an independent test of this deployment.',
    logs: await Log.find().sort('-createdAt').limit(50) });
}));
module.exports = router;
