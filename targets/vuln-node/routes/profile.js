const express = require('express');
const router = express.Router();

// VULNERABILITY: Reflected XSS via unescaped template interpolation (CWE-79)
router.get('/', (req, res) => {
  const bio = req.query.bio || 'Security Engineer';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html><html><body><h2>User Profile</h2><div id="bio">${bio}</div></body></html>`);
});

module.exports = router;
