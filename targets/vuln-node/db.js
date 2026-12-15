const { DatabaseSync } = require('node:sqlite');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT,
      role TEXT,
      email TEXT,
      api_secret TEXT
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      plan TEXT,
      amount REAL,
      billing_email TEXT
    );
  `);

  db.exec(`
    INSERT INTO users (username, role, email, api_secret) VALUES
      ('alice', 'member', 'alice@nodepulse.local', 'sec_alice_101'),
      ('bob', 'member', 'bob@nodepulse.local', 'sec_bob_202'),
      ('charlie', 'admin', 'charlie@nodepulse.local', 'sec_admin_999');

    INSERT INTO orders (user_id, plan, amount, billing_email) VALUES
      (1, 'Starter Cloud', 29.0, 'alice@nodepulse.local'),
      (2, 'Pro Cluster', 99.0, 'bob@nodepulse.local'),
      (3, 'Enterprise Root', 499.0, 'charlie@nodepulse.local');
  `);

  dbInstance = db;
  return dbInstance;
}

module.exports = { getDb };
