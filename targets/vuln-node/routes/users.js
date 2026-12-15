const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// VULNERABILITY: SQL Injection via string concatenation (CWE-89)
router.get('/', (req, res) => {
  const role = req.query.role || 'member';
  const db = getDb();
  try {
    const sql = "SELECT id, username, role, email FROM users WHERE role = '" + role + "'";
    const rows = db.prepare(sql).all();
    res.json({ ok: true, role, users: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
