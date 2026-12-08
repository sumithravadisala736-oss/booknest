/*
 * BookNest - a small library catalog
 * =====================================================================
 * !! INTENTIONALLY VULNERABLE - SHM workshop CTF target (authorized use only) !!
 *
 * Two deliberate SQL-injection points, both built with raw string
 * concatenation so the vulnerability behaves IDENTICALLY on localhost and
 * after deployment to Hostinger (MySQL). Do NOT "fix" these queries.
 *
 *   1. Staff login   (POST /login)  -> authentication bypass  ' OR '1'='1' --
 *   2. Book search    (GET  /search) -> UNION-based injection  -> leaks the flag
 *
 * Keep it behind a password gate and take it down after the workshop.
 */

const express = require('express');
const cookieParser = require('cookie-parser');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// ---- CTF secrets ------------------------------------------------------
// The flag is NOT in the database. It is printed on the librarian dashboard
// only after a genuine admin login (see POST /login + GET /members).
const FLAG = 'SHM{d3crypt3d_4dm1n_l0g1n}';

// Staff passwords are stored with a REVERSIBLE cipher: base64( XOR(pw, KEY) ).
// A player who dumps the users table via SQLi gets the encrypted blob and must
// reverse it to recover the real password, then log in. (CyberChef recipe:
// From Base64 -> XOR key 'shm' UTF8.)
const PW_KEY = 'shm';
function xorB64(buf) {
  const k = Buffer.from(PW_KEY, 'utf8');
  const o = Buffer.alloc(buf.length);
  for (let i = 0; i < buf.length; i++) o[i] = buf[i] ^ k[i % k.length];
  return o;
}
const encryptPw = (plain) => xorB64(Buffer.from(String(plain), 'utf8')).toString('base64');

// Cookies are SIGNED so a player cannot forge an admin session and skip the
// password crack. Source is never web-served, so this secret stays private.
const COOKIE_SECRET = process.env.COOKIE_SECRET || 'booknest-6f2a9c13d84b-sign';

// ---- Database ---------------------------------------------------------
// Credentials come from the environment. On Hostinger set these in the
// Node.js app's "Environment variables" (or a .env the host loads).
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'booknest',
  password: process.env.DB_PASS || 'booknestpass',
  database: process.env.DB_NAME || 'booknest',
  waitForConnections: true,
  connectionLimit: 5,
  // multipleStatements stays FALSE (default) - UNION needs only one statement.
});

app.use(express.urlencoded({ extended: false }));
app.use(cookieParser(COOKIE_SECRET));
app.use('/public', express.static(__dirname + '/public'));

// ---- Tiny HTML layout helper -----------------------------------------
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(title, body, user) {
  const nav = user
    ? `<span class="who">Signed in as <b>${esc(user)}</b></span> <a href="/logout">Logout</a>`
    : `<a href="/login">Staff login</a>`;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} &middot; BookNest</title>
<link rel="stylesheet" href="/public/css/style.css">
</head><body>
<header>
  <div class="bar">
    <a class="brand" href="/">&#128218; BookNest</a>
    <nav>
      <a href="/">Home</a>
      <a href="/search">Search</a>
      ${nav}
    </nav>
  </div>
</header>
<main>${body}</main>
<footer>BookNest Community Library &middot; Est. 2026 &middot; <span class="muted">for the love of reading</span></footer>
</body></html>`;
}

// ---- Home -------------------------------------------------------------
app.get('/', async (req, res) => {
  let rows = [];
  try {
    const [r] = await pool.query(
      'SELECT title, author, year FROM books ORDER BY year DESC LIMIT 6'
    );
    rows = r;
  } catch (e) { /* show empty shelf if db not ready */ }

  const cards = rows.map(b => `
    <div class="card">
      <div class="cover">${esc(b.title.slice(0, 1))}</div>
      <div class="meta"><b>${esc(b.title)}</b><span>${esc(b.author)}</span><em>${esc(b.year)}</em></div>
    </div>`).join('');

  const body = `
    <section class="hero">
      <h1>Welcome to BookNest</h1>
      <p>Your neighbourhood library catalogue. Browse thousands of titles, reserve a read, and lose yourself in a good book.</p>
      <form action="/search" method="get" class="searchbar">
        <input name="q" placeholder="Search by title&hellip;" autofocus>
        <button>Search</button>
      </form>
    </section>
    <h2>Fresh on the shelf</h2>
    <div class="grid">${cards || '<p class="muted">The shelf is being restocked&hellip;</p>'}</div>`;
  res.send(layout('Home', body, req.signedCookies.staff));
});

// ---- Book search  (VULNERABLE: UNION-based SQL injection) --------------
app.get('/search', async (req, res) => {
  const q = req.query.q;
  let resultsHtml = '';

  if (q !== undefined) {
    // VULNERABLE ON PURPOSE: user input concatenated straight into the query.
    const sql =
      `SELECT title, author, year FROM books WHERE title LIKE '%${q}%' ORDER BY year DESC`;
    try {
      const [rows] = await pool.query(sql);
      if (rows.length === 0) {
        resultsHtml = `<p class="muted">No books matched &ldquo;${esc(q)}&rdquo;.</p>`;
      } else {
        resultsHtml = `<table class="results"><thead><tr><th>Title</th><th>Author</th><th>Year</th></tr></thead><tbody>` +
          rows.map(r => `<tr><td><b>${esc(r.title)}</b></td><td>${esc(r.author)}</td><td>${esc(r.year)}</td></tr>`).join('') +
          `</tbody></table>`;
      }
    } catch (e) {
      // Verbose DB error left on as a hint (column counting, syntax, etc.)
      resultsHtml = `<div class="dberr"><b>Catalogue query failed:</b><br><code>${esc(e.message)}</code></div>`;
    }
  }

  const body = `
    <h1>Search the catalogue</h1>
    <form action="/search" method="get" class="searchbar wide">
      <input name="q" value="${esc(q || '')}" placeholder="Search by title&hellip;" autofocus>
      <button>Search</button>
    </form>
    ${resultsHtml}`;
  res.send(layout('Search', body, req.signedCookies.staff));
});

// ---- Staff login ------------------------------------------------------
app.get('/login', (req, res) => {
  const body = `
    <div class="loginbox">
      <h1>Staff sign in</h1>
      <p class="muted">Librarian accounts only. Members do not need to sign in to search.</p>
      <form method="post" action="/login">
        <label>Username <input name="username" autofocus></label>
        <label>Password <input name="password" type="password"></label>
        <button>Sign in</button>
      </form>
    </div>`;
  res.send(layout('Staff login', body));
});

// POST /login
// NOTE: this login is deliberately SAFE (parameterised) and NOT injectable.
// The submitted password is encrypted the same way the stored one is, so only
// the REAL plaintext password authenticates. Players must dump the users table
// via the search UNION, decrypt the admin blob, and log in here for real.
app.post('/login', async (req, res) => {
  const username = req.body.username || '';
  const password = req.body.password || '';

  try {
    const [rows] = await pool.query(
      'SELECT id, username, role FROM users WHERE username = ? AND password = ?',
      [username, encryptPw(password)]
    );
    if (rows.length > 0) {
      res.cookie('staff', rows[0].username, { httpOnly: true, signed: true });
      res.cookie('role', rows[0].role, { httpOnly: true, signed: true });
      return res.redirect('/members');
    }
    const body = `
      <div class="loginbox">
        <h1>Staff sign in</h1>
        <div class="flash err">Invalid username or password.</div>
        <form method="post" action="/login">
          <label>Username <input name="username" value="${esc(username)}"></label>
          <label>Password <input name="password" type="password"></label>
          <button>Sign in</button>
        </form>
      </div>`;
    res.status(401).send(layout('Staff login', body));
  } catch (e) {
    const body = `
      <div class="loginbox">
        <h1>Staff sign in</h1>
        <div class="dberr"><b>Login query failed:</b><br><code>${esc(e.message)}</code></div>
        <form method="post" action="/login">
          <label>Username <input name="username" value="${esc(username)}"></label>
          <label>Password <input name="password" type="password"></label>
          <button>Sign in</button>
        </form>
      </div>`;
    res.status(500).send(layout('Staff login', body));
  }
});

// ---- Staff members area (gated by the SIGNED login cookie) ------------
app.get('/members', (req, res) => {
  const user = req.signedCookies.staff;
  const role = req.signedCookies.role;
  if (!user) return res.redirect('/login');

  // The flag is shown ONLY to a genuinely authenticated admin.
  const flagBanner = role === 'admin'
    ? `<div class="flagbox"><h3>&#127881; Admin access granted</h3>
         <p>You cracked the stored credential and signed in as the administrator.</p>
         <p class="flag">${esc(FLAG)}</p></div>`
    : `<div class="note"><h3>&#128274; Not an administrator</h3>
         <p>Your account (role: <b>${esc(role || 'librarian')}</b>) can manage the
         catalogue, but the archive key is shown to the <b>admin</b> account only.</p></div>`;

  const body = `
    <div class="dash">
      <h1>Librarian dashboard</h1>
      <p>Welcome back, <b>${esc(user)}</b>.</p>
      ${flagBanner}
      <ul class="stats">
        <li><b>3,912</b><span>catalogued</span></li>
        <li><b>284</b><span>on loan</span></li>
        <li><b>17</b><span>overdue</span></li>
      </ul>
    </div>`;
  res.send(layout('Dashboard', body, user));
});

app.get('/logout', (req, res) => {
  res.clearCookie('staff'); res.clearCookie('role'); res.redirect('/');
});

app.listen(PORT, () => {
  console.log(`BookNest listening on port ${PORT}`);
});
