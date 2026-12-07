# Deploying MedPoint to medpointhms.com (Hostinger Cloud Hosting)

On Hostinger the whole project runs as **one Node.js app**: `server.js` starts the Express API, and
the API also serves the built Angular site. Hostinger pulls the code from GitHub and redeploys on
every push to `main`.

```
Visitor ──https──▶ Hostinger ──▶ Node.js app (server.js)
                                    ├─ /api/*  → Express routes
                                    └─ /*      → Angular site from dist/
                                    └──────────▶ Hostinger MySQL database
```

> Hostinger changes its panel from time to time, so a button may be named a little differently.
> The values to enter stay the same.

---

## 1. Create the database

hPanel → **Websites → (your site) → Databases → MySQL Databases** (or **Databases** in the left menu):

1. Create a database, e.g. `hospital`. Hostinger adds a prefix, giving something like `u123456789_hospital`.
2. Create a user, e.g. `medpoint` (becomes `u123456789_medpoint`), with a strong password.
3. Write down the **database name**, **username**, **password** and the **MySQL host** shown there.

### Import your data

Use `hospitalmanagement.sql` (the cleaned export without test accounts), not the full backup.

- **phpMyAdmin:** Databases → **phpMyAdmin** → pick the new database → **Import** → choose the file → **Go**.
- **Or Navicat:** hPanel → Databases → **Remote MySQL** → allow your IP. In Navicat, create a MySQL
  connection to that host (port 3306) with the user above, open the database, right-click →
  **Execute SQL File…**

To start empty instead, skip the import: the app creates every table and the departments and
doctors the first time it starts.

## 2. Create the Node.js app from GitHub

hPanel → **Websites → Add website → Node.js app** (it may be called **Node.js Apps** or **Web app**):

1. Choose **Import Git repository** and connect your GitHub account.
2. Repository: `AIhealthmanagementsystem`, branch: **`main`**.
3. Domain: **medpointhms.com**.
4. Build settings:

| Setting | Value |
|---|---|
| Framework preset | **Express** (Hostinger may detect "Angular": change it) |
| Branch | `main` |
| Node.js version | **22.x** or **24.x** |
| Runtime | Node.js |
| Root directory | `./` |
| Build and output settings | Package manager **npm**, entry file **`server.js`** |

With the Express preset Hostinger hides the build field but still runs `npm install` and then the
`build` script from package.json (`scripts/build.cjs`): it installs the API packages in `server/` and
builds the Angular site into `dist/`. `server.js` then serves both.

5. **Environment variables** (add each one):

| Name | Value |
|---|---|
| `DB_HOST` | the MySQL host from step 1 (often `localhost`) |
| `DB_PORT` | `3306` |
| `DB_USER` | `u123456789_medpoint` (yours) |
| `DB_PASSWORD` | the database password |
| `DB_NAME` | `u123456789_hospital` (yours) |
| `JWT_SECRET` | a new long random string: run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` on your PC |
| `ADMIN_SIGNUP_CODE` | a new secret code for creating admin accounts |
| `TRUST_PROXY` | `1` |
| `ANTHROPIC_API_KEY` | only if you use the AI chatbot |

Do **not** add `NODE_ENV=production` here: it can make the install skip the packages the
Angular build needs. Never reuse your local `JWT_SECRET` or admin code.

6. **Deploy.** The first build takes a few minutes. The log should end with
   `Serving the website from …` and `MedPoint API listening`.

## 3. Check the live site

1. Open https://medpointhms.com (hPanel → Security → **SSL** should show it active; it is free).
2. Open https://medpointhms.com/api/health: it should show `{"status":"ok"}`.
3. Go to **Sign up → Admin**, enter your `ADMIN_SIGNUP_CODE`, and create your admin account.
4. Sign in as a doctor and a patient, book an appointment, pay with test card `4242 4242 4242 4242`,
   and upload a small PDF report.
5. **EmailJS:** dashboard → Account → Security → add `https://medpointhms.com` to allowed origins,
   then send a test message from the Contact page.

---

## Updating the site

```powershell
npm test -- --watch=false        # check first: whatever reaches main goes live
git add -A; git commit -m "Describe the change"; git push
```

Hostinger rebuilds and redeploys `main` automatically (a few minutes). GitHub also runs the tests
and a build on every push (**Actions** tab, "Tests and build"); a red ❌ there means that push
will not work live either.

- **Database changes:** new tables and columns are added automatically when the app restarts.
- **Data** (patients, appointments, bills) is never touched by a deploy.
- **Undo a bad update:** `git revert HEAD` then `git push`, and the previous version is redeployed.
- **Backups:** Hostinger takes daily backups. Before big changes, also export the live database
  (phpMyAdmin → Export, or Navicat → Dump SQL File → Structure and Data) and keep it off GitHub.

## Troubleshooting

| Symptom | Check |
|---|---|
| Build fails at `ng build` / "ng: not found" | the install skipped dev packages: remove any `NODE_ENV=production` variable and redeploy |
| App crashes with "Missing JWT_SECRET" or "Missing DB_PASSWORD" | an environment variable is missing or misspelled |
| "Could not initialise MySQL" in the log | wrong `DB_HOST`/`DB_USER`/`DB_PASSWORD`/`DB_NAME`; copy them again from hPanel |
| Everyone gets "Too many attempts" at login | `TRUST_PROXY=1` is missing |
| Report or photo upload fails | try a smaller file; send the error from the browser console |
| Contact form email fails | `https://medpointhms.com` not in EmailJS allowed origins |

Moving to a VPS later: see [deploy/VPS-DEPLOYMENT.md](deploy/VPS-DEPLOYMENT.md).
