# BookNest — Deploy to Hostinger (Node.js + MySQL)

> **This app is INTENTIONALLY VULNERABLE** (SQL injection: login bypass + UNION).
> Host it only for the workshop, keep a password gate / obscure URL, and **take it
> down afterwards.** The vulnerability is in the raw SQL queries, so it works the
> same locally and after deployment — do **not** "fix" the queries.

---

## ⚠️ First: does your Hostinger plan support Node.js?

NovaKart is PHP, which runs on **any** Hostinger plan. **Node.js is different** —
it needs a plan with the **"Setup Node.js App"** feature in hPanel:

- ✅ **Business / Cloud shared plans, or a VPS** → have Node.js. Use the steps below.
- ❌ **Single / Premium shared plans** → PHP only, **cannot run Node.js**. Either
  upgrade, or deploy this one to a free Node host instead (see *Plan B* at the bottom).

Check hPanel: **Advanced → Setup Node.js App** (sometimes **Website → Node.js**).
If that menu isn't there, your plan can't run it — go to Plan B.

---

## STEP 1 — Create the MySQL database
hPanel → **Databases → MySQL Databases**
1. Create database → note the full name, e.g. `u123456789_booknest`
2. Create a DB user → note the full name, e.g. `u123456789_bn` + a strong password
3. Add the user to the database with **ALL PRIVILEGES**
4. **phpMyAdmin** → open that database → **Import** → choose **`db/import.sql`** → **Go**
   - Seeds `users` (encrypted passwords) and `books`. The flag is **not** in the DB.
   - You may delete `import.sql` from the server afterwards.

## STEP 2 — Upload the app files
hPanel → **File Manager**. Create a folder for the app, e.g. `booknest` (NOT inside
`public_html` is fine — Node apps run from an application root you choose next).
Upload everything **except** `node_modules/` and `.env`:
```
server.js  package.json  db/  public/  .env.example  README.md
```
(Upload the ZIP and Extract is easiest.)

## STEP 3 — Create the Node.js application
hPanel → **Advanced → Setup Node.js App → Create application**
- **Node.js version:** 18 or 20 (anything ≥ 16)
- **Application mode:** Production
- **Application root:** the folder you uploaded to, e.g. `booknest`
- **Application URL:** pick the domain/subdomain (e.g. `ctf.yourdomain.com`)
- **Application startup file:** `server.js`
- Click **Create**.

## STEP 4 — Set the database environment variables
Still in the Node.js App screen, add **Environment variables** (this is how the app
gets its DB credentials — it reads `process.env.*`):

| Variable  | Value                         |
|-----------|-------------------------------|
| `DB_HOST` | `localhost`                   |
| `DB_PORT` | `3306`                        |
| `DB_USER` | `u123456789_bn` (your real user) |
| `DB_PASS` | your real DB password         |
| `DB_NAME` | `u123456789_booknest` (your real db) |

> **Do NOT set `DB_PASS` to empty.** The app falls back to a built-in default when a
> value is blank, which will break the DB connection. Always give the real password.
>
> Do **not** set `PORT` — Hostinger/Passenger provides it automatically.

## STEP 5 — Install dependencies & start
On the Node.js App screen:
1. Click **Run NPM Install** (installs express, mysql2, cookie-parser).
2. Click **Restart** (or Start).
3. Open the Application URL. The home page should list books from the database.

## STEP 6 — Gate it (so it isn't publicly indexed)
Node apps can't use `.htpasswd` the way PHP does. Easiest options:
- Use an **obscure subdomain** and only share it with the class, **or**
- Put Cloudflare / an auth proxy in front, **or**
- Only start the app during the workshop and **Stop** it (hPanel → Node.js App →
  Stop) the rest of the time.

## STEP 7 — Smoke test (solve path)
- `/` → books load → DB is connected.
- `/search?q=the` → real results.
- **UNION dump:** `/search?q=zzz%' UNION SELECT group_concat(username,0x3a,password),2,3 FROM users-- -`
  → the staff rows appear (admin + an encrypted password blob).
- **Decrypt** the admin blob `base64 -> XOR key "shm"` → `L1br4ryK3y_2026`.
- **Login:** `/login` as `admin` / `L1br4ryK3y_2026` → dashboard prints the flag
  `SHM{d3crypt3d_4dm1n_l0g1n}`.

(There is no login bypass and no flag in the database by design — see `SOLUTION.md`.)

## AFTER THE WORKSHOP
hPanel → **Setup Node.js App** → delete the application; **Databases** → drop the DB;
File Manager → delete the folder.

---

## Plan B — if Hostinger can't run Node.js (free alternatives)
The project is host-agnostic (reads `DB_*` and `PORT` from the environment). Any of
these run it in minutes with a free MySQL:
- **Render.com** (Web Service) + a free MySQL (e.g. Railway, Aiven, or Render's DB).
- **Railway.app** — deploy the repo, add a MySQL plugin, import `db/import.sql`,
  set the `DB_*` vars. One-click-ish.
- **A small VPS** (Hostinger VPS, Oracle Cloud free tier): install Node + MySQL,
  `npm install`, import the SQL, `npm start` behind nginx.

In every case: import `db/import.sql`, set the five `DB_*` env vars, start `server.js`.
The injection works identically because the queries are built by string concatenation.
