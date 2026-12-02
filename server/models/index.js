const mongoose = require('mongoose');
const { Schema } = mongoose;
const oid = { type: Schema.Types.ObjectId };

const User = mongoose.model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['farmer', 'admin'], default: 'farmer', index: true },
  phone: String,
  language: { type: String, enum: ['en', 'mr'], default: 'en' },
  prefs: { browserNotify: { type: Boolean, default: true }, emailNotify: { type: Boolean, default: false } },
  active: { type: Boolean, default: true },
}, { timestamps: true }));

const Field = mongoose.model('Field', new Schema({
  owner: { ...oid, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  farmerName: String,
  location: { state: String, district: String, taluka: String, village: String, lat: Number, lon: Number, consent: { type: Boolean, default: false } },
  areaAcres: Number,
  sowingDate: { type: Date, required: true },
  variety: String,
  irrigation: { type: String, enum: ['rainfed', 'drip', 'sprinkler', 'flood', 'other'], default: 'rainfed' },
  stageOverride: String,
  history: [{ date: Date, kind: { type: String, enum: ['infestation', 'scouting', 'treatment'] }, note: String }],
}, { timestamps: true }));

const Scan = mongoose.model('Scan', new Schema({
  owner: { ...oid, ref: 'User', required: true, index: true },
  field: { ...oid, ref: 'Field', index: true },
  imageFile: String,
  annotatedFile: String,
  result: Schema.Types.Mixed,
  weather: Schema.Types.Mixed,
  suitability: Schema.Types.Mixed,
  risk: Schema.Types.Mixed,
  cropAgeDays: Number,
  cropStage: String,
  reviewStatus: { type: String, enum: ['none', 'flagged', 'confirmed', 'corrected'], default: 'none', index: true },
}, { timestamps: true }));

const Notification = mongoose.model('Notification', new Schema({
  owner: { ...oid, ref: 'User', required: true, index: true },
  field: { ...oid, ref: 'Field' },
  type: String, severity: { type: String, enum: ['info', 'warning', 'critical'] },
  params: Schema.Types.Mixed,
  dedupeKey: { type: String, index: true },
  read: { type: Boolean, default: false },
}, { timestamps: true }));

const Feedback = mongoose.model('Feedback', new Schema({
  scan: { ...oid, ref: 'Scan', required: true }, user: { ...oid, ref: 'User' },
  correctLabel: String, note: String, verified: { type: Boolean, default: false },
}, { timestamps: true }));

const Setting = mongoose.model('Setting', new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }));
const Log = mongoose.model('Log', new Schema({ level: String, message: String, meta: Schema.Types.Mixed }, { timestamps: true }));

module.exports = { User, Field, Scan, Notification, Feedback, Setting, Log };
