// Run with the ML service up (port 8001) and MongoDB running:  npm test
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const { User } = require('../models');

const sample = path.join(__dirname, '..', '..', 'models', 'downloads', 'sambaguard_v2', 'training_samples', 'train_batch0.jpg');
const email = `t${Date.now()}@example.com`;
let token, other, fieldId, scanId;

test.before(async () => { await mongoose.connect('mongodb://127.0.0.1:27017/faw_test'); });
test.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

test('register validates and logs in', async () => {
  await request(app).post('/api/auth/register').send({ name: 'x', email: 'bad', password: '1' }).expect(400);
  const r = await request(app).post('/api/auth/register').send({ name: 'Farmer', email, password: 'password123' }).expect(201);
  token = r.body.token;
  await request(app).post('/api/auth/register').send({ name: 'Farmer', email, password: 'password123' }).expect(409);
  await request(app).post('/api/auth/login').send({ email, password: 'wrongpass' }).expect(401);
  other = (await request(app).post('/api/auth/register').send({ name: 'Other', email: 'o' + email, password: 'password123' })).body.token;
});

test('field CRUD and crop stage', async () => {
  const sow = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  const r = await request(app).post('/api/fields').set('Authorization', 'Bearer ' + token)
    .send({ name: 'A', sowingDate: sow, location: { district: 'Pune', lat: 18.5, lon: 73.8 } }).expect(201);
  fieldId = r.body._id;
  assert.equal(r.body.crop.stage, 'whorl');
  await request(app).post('/api/fields').set('Authorization', 'Bearer ' + token).send({ name: 'bad', sowingDate: 'nope' }).expect(400);
  const o = await request(app).patch('/api/fields/' + fieldId).set('Authorization', 'Bearer ' + token).send({ stageOverride: 'silking' }).expect(200);
  assert.equal(o.body.crop.stage, 'silking');
});

test('scan runs real detection, saves, and is private', async () => {
  const r = await request(app).post('/api/scans').set('Authorization', 'Bearer ' + token).field('fieldId', fieldId).attach('image', sample).expect(201);
  scanId = r.body._id;
  assert.ok(r.body.result.verdict);
  assert.ok(['low', 'medium', 'high', 'unknown'].includes(r.body.risk.level));
  assert.equal(r.body.result.damage_percentage, null);
  await request(app).get('/api/scans/' + scanId).set('Authorization', 'Bearer ' + other).expect(404);
  await request(app).post('/api/scans').set('Authorization', 'Bearer ' + other).field('fieldId', fieldId).attach('image', sample).expect(404);
});

test('session checks are not rate limited (only password attempts are)', async () => {
  for (let i = 0; i < 120; i++) await request(app).get('/api/auth/me').set('Authorization', 'Bearer ' + token).expect(200);
});

test('invalid uploads rejected', async () => {
  await request(app).post('/api/scans').set('Authorization', 'Bearer ' + token).attach('image', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' }).expect(415);
  await request(app).post('/api/scans').set('Authorization', 'Bearer ' + token).attach('image', Buffer.from('hello'), { filename: 'a.jpg', contentType: 'image/jpeg' }).expect(422);
});

test('PDF reports in both languages; alerts deduplicated; admin guarded', async () => {
  for (const lang of ['en', 'mr']) {
    const r = await request(app).get(`/api/reports/${scanId}.pdf?lang=${lang}`).set('Authorization', 'Bearer ' + token).buffer().parse((res, cb) => { const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); }).expect(200);
    assert.equal(r.body.slice(0, 4).toString(), '%PDF');
  }
  await request(app).post('/api/scans').set('Authorization', 'Bearer ' + token).field('fieldId', fieldId).attach('image', sample).expect(201);
  const n = await request(app).get('/api/notifications').set('Authorization', 'Bearer ' + token).expect(200);
  const keys = n.body.map((x) => x.dedupeKey);
  assert.equal(new Set(keys).size, keys.length, 'duplicate alerts created');
  await request(app).get('/api/admin/users').set('Authorization', 'Bearer ' + token).expect(403);
  await request(app).get('/api/admin/users').expect(401);
});
