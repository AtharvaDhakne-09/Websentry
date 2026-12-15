const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const TARGET_DIR = process.env.SANDBOX_WORK_DIR || __dirname;
let child = null;
let lastSig = '';
let restarting = false;

function computeSignature(dir) {
  const parts = [];
  for (const sub of ['', 'routes', 'config', 'public']) {
    const full = path.join(dir, sub);
    if (!fs.existsSync(full)) continue;
    for (const entry of fs.readdirSync(full).sort()) {
      if (!entry.endsWith('.js') && !entry.endsWith('.json')) continue;
      const p = path.join(full, entry);
      try {
        const st = fs.statSync(p);
        parts.push(`${sub}/${entry}:${st.mtimeMs}:${st.size}`);
      } catch {}
    }
  }
  return parts.join('|');
}

function startChild() {
  lastSig = computeSignature(TARGET_DIR);
  child = spawn('node', [path.join(TARGET_DIR, 'server.js')], {
    cwd: TARGET_DIR,
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', () => {
    if (restarting) {
      restarting = false;
      startChild();
    }
  });
}

startChild();

setInterval(() => {
  const sig = computeSignature(TARGET_DIR);
  if (sig !== lastSig && child && !restarting) {
    restarting = true;
    console.log('[supervisor] Detected sandbox code change, restarting Node target...');
    child.kill('SIGTERM');
    setTimeout(() => {
      if (restarting) {
        try { child.kill('SIGKILL'); } catch {}
        restarting = false;
        startChild();
      }
    }, 1000);
  }
}, 300);
