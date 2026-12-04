const express = require('express');
const { pool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/', async (req, res) => {
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const body = req.body ?? {};
  const name = text(body.name);
  const email = text(body.email);
  const subject = text(body.subject);
  const message = text(body.message);
  if (!name || !email || !message) {
    return res.status(400).json({ message: 'Name, email and message are required.' });
  }
  // Limits match the contact_messages columns, so long input gets a clear message instead of a 500.
  if (name.length > 120) return res.status(400).json({ message: 'Keep your name under 120 characters.' });
  if (email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  if (subject.length > 200) return res.status(400).json({ message: 'Keep the subject under 200 characters.' });
  if (message.length > 5000) return res.status(400).json({ message: 'Keep the message under 5000 characters.' });
  await pool.query(
    'INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)',
    [name, email, subject || null, message],
  );
  res.status(201).json({ message: 'Thanks! Our team will get back to you shortly.' });
});

router.get('/', requireAuth, requireRole('admin'), async (_req, res) => {
  const [messages] = await pool.query(
    'SELECT id, name, email, subject, message, created_at AS createdAt FROM contact_messages ORDER BY id DESC',
  );
  res.json({ messages });
});

module.exports = router;
