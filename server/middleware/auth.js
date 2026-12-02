const jwt = require('jsonwebtoken');
const { User } = require('../models');

const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

async function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'auth_required' });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(p.id).select('-passwordHash');
    if (!user || !user.active) return res.status(401).json({ error: 'auth_invalid' });
    req.user = user;
    next();
  } catch { res.status(401).json({ error: 'auth_invalid' }); }
}
const admin = (req, res, next) => (req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'forbidden' }));

module.exports = { sign, auth, admin };
