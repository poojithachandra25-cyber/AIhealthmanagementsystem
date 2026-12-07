# Deploying MedPoint on a Hostinger VPS (alternative to Cloud Hosting)

> The live site uses Hostinger Cloud Hosting: see ../DEPLOYMENT.md. Keep this guide in case you move to a VPS.

How the live site works:

```
Visitor ──https──▶ Nginx (port 443)
                    ├─ /           → Angular files in /var/www/medpoint
                    └─ /api/*      → Express API on 127.0.0.1:3000 (kept alive by PM2)
                                          └─ MySQL (localhost:3306, database hospitalmanagement)
```

> MedPoint needs Node.js and MySQL running together, so use a **Hostinger VPS** (KVM 1 or KVM 2 is enough),
> not shared web hosting. Pick the **Ubuntu 26.04 LTS** (or 24.04 LTS) template when you set it up.

---

## 1. Point the domain at the VPS

hPanel → **Domains → medpointhms.com → DNS / Nameservers → DNS records**:

| Type | Name | Points to | TTL |
|---|---|---|---|
| A | `@` | your VPS IP (hPanel → VPS → Overview) | 3600 |
| A | `www` | the same IP | 3600 |

Delete any old `A`/`CNAME` records for `@` and `www` (Hostinger adds parking records). DNS can take
from a few minutes to a few hours. Check with `nslookup medpointhms.com`.

## 2. Prepare the server (once)

Connect from your PC: `ssh root@YOUR_VPS_IP` (the root password is in hPanel → VPS).

```bash
# A normal user for the app
adduser medpoint && usermod -aG sudo medpoint
su - medpoint

# System packages
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx mysql-server git rsync ufw certbot python3-certbot-nginx

# Node.js 24 + PM2
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2

# Firewall: SSH + web only (MySQL stays private)
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

## 3. Create the database

```bash
sudo mysql
```
```sql
CREATE DATABASE hospitalmanagement CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'medpoint'@'localhost' IDENTIFIED BY 'A-LONG-STRONG-PASSWORD';
GRANT ALL PRIVILEGES ON hospitalmanagement.* TO 'medpoint'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Let `mysqldump` (used for backups) log in without typing the password:

```bash
printf "[client]\nuser=medpoint\npassword=A-LONG-STRONG-PASSWORD\n" > ~/.my.cnf && chmod 600 ~/.my.cnf
```

### Moving your existing data (optional)

To start fresh, skip this: the API creates every table and seeds departments and doctors on first start.
To bring your local doctors, patients and appointments over:

**Export from Navicat (on your PC)**

1. In the left panel, open your connection and **right-click the database** the app uses
   (the API's default is `hospitalmanagement`; use whatever `DB_NAME` your local `server/.env` sets).
2. Choose **Dump SQL File → Structure and Data…**
3. Save it as `medpoint.sql` (for example on the Desktop) and wait for "Finished successfully", then **Close**.

**Copy it to the VPS** (PowerShell, from the folder that holds the file):

```powershell
scp medpoint.sql medpoint@YOUR_VPS_IP:~
```

**Import it on the VPS:**

```bash
mysql hospitalmanagement < ~/medpoint.sql && rm ~/medpoint.sql
```

If the dump starts with `CREATE DATABASE`/`USE` lines for another name, the data lands in that database:
either delete those two lines first or set `DB_NAME` in `server/.env` to that name.

Before going live, delete the test accounts (`patient@medpoint.com`, `doctor@medpoint.com`, `admin@medpoint.com`)
or change their passwords.

## 4. Get the code and configure the API

```bash
cd ~ && git clone https://github.com/poojithachandra25-cyber/AIhealthmanagementsystem.git medpoint
cd medpoint
cp server/.env.example server/.env && nano server/.env
```

Fill in `server/.env`:

```ini
NODE_ENV=production
TRUST_PROXY=1
DB_USER=medpoint
DB_PASSWORD=A-LONG-STRONG-PASSWORD
JWT_SECRET=        # node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
ADMIN_SIGNUP_CODE= # a new secret code, or leave empty to close admin sign-up
ANTHROPIC_API_KEY= # only if you use the chatbot
```

Never use your local `JWT_SECRET` or admin code on the live site.

## 5. Build and start

```bash
npm ci && npm --prefix server ci --omit=dev
npm run build
sudo mkdir -p /var/www/medpoint && sudo chown medpoint /var/www/medpoint
rsync -a --delete dist/hospital-management-system/browser/ /var/www/medpoint/

pm2 start deploy/ecosystem.config.js
pm2 save
pm2 startup        # run the sudo command it prints, so the API starts after a reboot
pm2 logs medpoint-api --lines 30   # expect "MedPoint API listening"
```

## 6. Nginx and HTTPS

```bash
sudo cp deploy/nginx-medpointhms.conf /etc/nginx/sites-available/medpointhms
sudo ln -s /etc/nginx/sites-available/medpointhms /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Free SSL certificate (once DNS points at the VPS); choose "redirect" to force https
sudo certbot --nginx -d medpointhms.com -d www.medpointhms.com
```

Open https://medpointhms.com. The certificate renews automatically.

## 7. After going live

- **EmailJS:** dashboard → Account → Security → add `https://medpointhms.com` to allowed origins.
- **Email address:** Contact messages go to the inbox in `EMAILJS.toEmail` (`src/app/core/emailjs.config.ts`);
  the EmailJS template's "To Email" must be `{{to_email}}`. The address shown on the site is in `app.html`,
  `contact.ts`, `pdf.ts` and the chatbot files in `server/src/chat/`.
- **Nightly backup:** `crontab -e`, then add:
  ```
  0 2 * * * mysqldump --single-transaction hospitalmanagement | gzip > ~/backups/db-$(date +\%F).sql.gz && find ~/backups -name 'db-*.gz' -mtime +14 -delete
  ```
  (run `mkdir -p ~/backups` first). Also turn on hPanel → VPS → **Snapshots/Backups**.

---

## Updating the site after changes

On your PC, test, then push:

```powershell
npm test -- --watch=false
git add -A; git commit -m "Describe the change"; git push
```

On the VPS:

```bash
ssh medpoint@YOUR_VPS_IP
cd ~/medpoint && bash deploy/deploy.sh
```

`deploy.sh` backs up the database, pulls the code, installs packages, rebuilds the frontend, copies it
to Nginx and restarts the API. Database changes need nothing extra: new tables and columns are added
when the API starts.

### Automatic: update the live site on every `git push` (recommended)

A GitHub Actions workflow (not included any more; the old `deploy.yml` is in git history, commit 05f476a) connects to the VPS and runs `deploy.sh` whenever `main` changes. Set it up once:

1. **On the VPS**, create a key that GitHub will use to log in:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C "github-deploy"
   cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys
   cat ~/.ssh/github_deploy        # copy the whole private key, including the BEGIN/END lines
   ```
2. **On GitHub:** repository → **Settings → Secrets and variables → Actions → New repository secret**. Add:

   | Name | Value |
   |---|---|
   | `VPS_HOST` | the VPS IP address |
   | `VPS_USER` | `medpoint` |
   | `VPS_SSH_KEY` | the private key from step 1 |

3. Push any change. Watch it under the repository's **Actions** tab: green means the site is updated.
   It can also be started by hand there (**Deploy to Hostinger → Run workflow**).

If the GitHub repository is **private**, the VPS also needs read access to pull: run
`ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""`, add `~/.ssh/id_ed25519.pub` under repository
**Settings → Deploy keys**, and switch the clone to SSH:
`git remote set-url origin git@github.com:poojithachandra25-cyber/AIhealthmanagementsystem.git`.

**Rolling back:** `git log --oneline`, then `git checkout <previous-commit>` and run `bash deploy/deploy.sh`
again (skip its `git pull` step by running the build/rsync/pm2 lines by hand). Restore data with
`gunzip -c ~/backups/<file>.sql.gz | mysql hospitalmanagement`.

## Troubleshooting

| Symptom | Check |
|---|---|
| 502 Bad Gateway | API is down: `pm2 logs medpoint-api` (often a wrong `DB_PASSWORD` or missing `JWT_SECRET`) |
| Page refresh gives 404 | Nginx `try_files ... /index.html` line missing |
| Upload fails with 413 | `client_max_body_size 10m;` in the Nginx site |
| Everyone gets "Too many attempts" | `TRUST_PROXY=1` missing in `server/.env` |
| Contact form email fails | domain not in EmailJS allowed origins |
| Site not found | DNS not updated yet: `nslookup medpointhms.com` |
