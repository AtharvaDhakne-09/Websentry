const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

// VULNERABILITY: Path Traversal via unsanitized path.join (CWE-22)
router.get('/', (req, res) => {
  const name = req.query.name || 'welcome.txt';
  const targetPath = path.join(__dirname, '../data', name);
  if (!fs.existsSync(targetPath)) {
    return res.status(404).json({ ok: false, error: 'File not found' });
  }
  const content = fs.readFileSync(targetPath, 'utf8');
  res.type('text/plain').send(content);
});

module.exports = router;
