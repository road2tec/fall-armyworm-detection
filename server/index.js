require('dotenv').config();
const mongoose = require('mongoose');
const cron = require('node-cron');
const bcrypt = require('bcryptjs');
const app = require('./app');
const { User, Field } = require('./models');
const { ml, ML, cropInfo, alert } = require('./services/core');

async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase();
  if (!email || !process.env.ADMIN_PASSWORD) return;
  if (!(await User.findOne({ email }))) {
    await User.create({ name: 'Administrator', email, role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) });
    console.log('Admin account created for', email);
  }
}

// Daily reassessment of registered fields that have a consented location.
async function reassess() {
  for (const f of await Field.find({ 'location.consent': true, 'location.lat': { $ne: null } })) {
    try {
      const crop = await cropInfo(f);
      const { data } = await ml.get(`${ML()}/risk/suitability`, { params: { lat: f.location.lat, lon: f.location.lon, crop_stage: crop.stage } });
      if (data.level === 'high') await alert(f.owner, f._id, 'elevated_suitability', 'warning', { field: f.name }, 24);
      if (['whorl', 'vegetative', 'seedling'].includes(crop.stage)) await alert(f.owner, f._id, 'scouting_reminder', 'info', { field: f.name }, 72);
    } catch (e) { /* weather unavailable: skip, never invent a value */ }
  }
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/faw_detection');
  await ensureAdmin();
  cron.schedule('0 6 * * *', reassess);
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API + app on http://localhost:${port}`));
})().catch((e) => { console.error(e); process.exit(1); });
