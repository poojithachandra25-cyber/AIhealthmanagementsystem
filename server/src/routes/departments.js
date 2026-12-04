// Public department data for the website (Specs/departments.md): the navbar dropdown, the
// Our Departments page and each department page. Doctors come live from the `doctors` table,
// so what the admin adds or edits shows up straight away, whether or not the doctor has
// signed up yet. No sign-in needed; only public profile fields are returned.
const express = require('express');
const { pool } = require('../db');
const { doctorImageSql } = require('../utils/doctor-photo');

const router = express.Router();

router.get('/', async (_req, res) => {
  const [departments] = await pool.query(
    `SELECT id, slug, name AS title, tagline, description, icon, hours, accent_from AS accentFrom,
            accent_to AS accentTo
       FROM departments ORDER BY id`,
  );
  const [services] = await pool.query(
    'SELECT department_id AS departmentId, name FROM department_services ORDER BY id',
  );
  const [doctors] = await pool.query(
    `SELECT d.id, d.department_id AS departmentId, d.name, d.title, d.experience_years AS experience,
            d.intro, ${doctorImageSql('d')} AS image
       FROM doctors d ORDER BY d.department_id, d.experience_years DESC, d.name`,
  );

  const byDept = new Map(
    departments.map(({ id, accentFrom, accentTo, ...dept }) => [
      id,
      { ...dept, accent: [accentFrom, accentTo], services: [], doctors: [] },
    ]),
  );
  for (const s of services) byDept.get(s.departmentId)?.services.push(s.name);
  for (const { departmentId, ...doc } of doctors) byDept.get(departmentId)?.doctors.push(doc);

  // Short browser cache: admin changes still appear within seconds.
  res.set('Cache-Control', 'public, max-age=10');
  res.json([...byDept.values()]);
});

/** A photo the admin uploaded for a doctor. */
router.get('/doctors/:id/photo', async (req, res) => {
  const [[row]] = await pool.query(
    'SELECT photo_mime AS mime, photo_data AS data FROM doctors WHERE id = ? AND photo_data IS NOT NULL',
    [req.params.id],
  );
  if (!row) return res.status(404).json({ message: 'No photo for this doctor.' });
  res.set({
    'Content-Type': row.mime,
    'X-Content-Type-Options': 'nosniff',
    // The URL carries ?v=<upload time>, so a new upload gets a new URL.
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
  res.send(row.data);
});

module.exports = router;
