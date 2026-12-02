const axios = require('axios');
const { Notification, Setting, Log } = require('../models');

const ML = () => process.env.ML_URL || 'http://127.0.0.1:8001';
const ml = axios.create({ timeout: 30000 });

const DEFAULT_STAGES = [
  ['germination', 0, 9], ['seedling', 10, 24], ['vegetative', 25, 34], ['whorl', 35, 49],
  ['tasseling', 50, 59], ['silking', 60, 69], ['grain_development', 70, 99], ['maturity', 100, 9999],
];
async function getSetting(key, dflt) {
  const s = await Setting.findOne({ key }); return s ? s.value : dflt;
}
async function cropInfo(field) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(field.sowingDate)) / 864e5));
  const stages = await getSetting('stages', DEFAULT_STAGES);
  const auto = (stages.find(([, a, b]) => days >= a && days <= b) || stages[stages.length - 1])[0];
  return { ageDays: days, stage: field.stageOverride || auto, autoStage: auto, overridden: !!field.stageOverride };
}

// Risk fusion (Stage-1 presentation rules + 'unknown'). High is evaluated first.
// The fallback suitability index is NOT a calibrated probability, so it can raise risk to 'medium' at most.
async function fuse(result, suitability) {
  const th = await getSetting('thresholds', { highProb: 0.7, medProb: 0.4 });
  const v = result?.verdict;
  const prob = suitability?.probability; // null unless a validated ML model is deployed
  const reasons = [];
  if (v === 'faw_larva_detected') { reasons.push('larva_detected'); return { level: 'high', reasons }; }
  if (prob != null && prob > th.highProb) { reasons.push('forecast_probability_high'); return { level: 'high', reasons }; }
  if (['suspected_faw_infestation', 'leaf_damage_cause_uncertain'].includes(v)) reasons.push('suspected_damage');
  if (prob != null && prob >= th.medProb) reasons.push('forecast_probability_medium');
  if (suitability?.level === 'high' && prob == null) reasons.push('environment_highly_suitable_fallback');
  if (reasons.length) return { level: 'medium', reasons };
  const unknownImage = ['image_quality_insufficient', 'unsupported_image', 'uncertain_more_photos_needed'].includes(v);
  if (!result || unknownImage || !suitability || suitability.level === 'unknown') {
    return { level: 'unknown', reasons: [unknownImage ? 'image_not_usable' : 'missing_input'] };
  }
  return { level: 'low', reasons: ['no_visible_signs_and_low_suitability'] };
}

async function alert(owner, field, type, severity, params = {}, dedupeHours = 24) {
  const key = `${field || 'x'}:${type}`;
  const since = new Date(Date.now() - dedupeHours * 36e5);
  if (await Notification.findOne({ owner, dedupeKey: key, createdAt: { $gte: since } })) return null;
  return Notification.create({ owner, field, type, severity, params, dedupeKey: key });
}
const log = (level, message, meta) => Log.create({ level, message, meta }).catch(() => {});

module.exports = { ml, ML, cropInfo, fuse, alert, getSetting, log, DEFAULT_STAGES };
