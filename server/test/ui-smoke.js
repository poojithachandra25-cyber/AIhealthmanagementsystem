// MedPoint UI test: drives headless Chrome over the DevTools protocol (Node's built-in WebSocket,
// no extra packages). For every page at six screen sizes (small phone, iPhone, iPad portrait,
// iPad landscape, laptop, large desktop) it checks: the page renders, no JavaScript errors, no
// failed API calls, no broken images, no on-page error message, no sideways scrolling, route
// guards; then it exercises the interactive pieces (phone menu, departments dropdown, user menu,
// chatbot, admin invite-code field). Dashboards use temporary @medpoint-e2e.test accounts that
// are deleted at the end.
//
//   npm run test:ui        (API on :3000 and the Angular dev server on :4200 must be running)
//
// Options (env): UI_SITE (default http://127.0.0.1:4200), CHROME (path to chrome.exe),
// UI_OUT (folder for screenshots and ui-results.json; default test/ui-output, git-ignored).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const SITE = process.env.UI_SITE ?? 'http://127.0.0.1:4200';
const API = process.env.E2E_API ?? 'http://localhost:3000/api';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.UI_OUT ?? path.join(__dirname, 'ui-output');
const MARK = '@medpoint-e2e.test';
const PASS = 'e2e-pass-123';
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });

const VIEWPORTS = [
  { label: 'phone-small', width: 360, height: 740, mobile: true, touch: true },
  { label: 'iphone', width: 390, height: 844, mobile: true, touch: true },
  { label: 'ipad-portrait', width: 768, height: 1024, mobile: true, touch: true },
  { label: 'ipad-landscape', width: 1024, height: 768, mobile: true, touch: true },
  { label: 'laptop', width: 1366, height: 768, mobile: false, touch: false },
  { label: 'desktop', width: 1920, height: 1080, mobile: false, touch: false },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = async (p, body, token) => {
  const r = await fetch(API + p, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return r.json();
};

(async () => {
  const profile = fs.mkdtempSync(path.join(OUT, 'chrome-'));
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--remote-debugging-port=9333',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const results = [];
  try {
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      try {
        target = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(
          (t) => t.type === 'page',
        );
      } catch {
        await sleep(250);
      }
    }
    if (!target) throw new Error(`Chrome did not start (CHROME=${CHROME})`);
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        pending.get(m.id)(m);
        pending.delete(m.id);
      } else if (m.method) events.push(m);
    };
    const send = (method, params = {}) =>
      new Promise((resolve) => {
        const i = ++id;
        pending.set(i, resolve);
        ws.send(JSON.stringify({ id: i, method, params }));
      });
    const evaluate = async (expr) =>
      (
        await send('Runtime.evaluate', {
          expression: expr,
          returnByValue: true,
          awaitPromise: true,
        })
      ).result?.result?.value;
    const waitFor = async (expr, ms = 4000) => {
      for (let t = 0; t < ms; t += 100) {
        if (await evaluate(expr)) return true;
        await sleep(100);
      }
      return false;
    };
    const center = (sel) =>
      evaluate(
        `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
      );
    const tap = async (sel, touch) => {
      const p = await center(sel);
      if (!p) return false;
      if (touch) {
        await send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: p.x, y: p.y }],
        });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
        await send('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          x: p.x,
          y: p.y,
          button: 'left',
          clickCount: 1,
        });
        await send('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          x: p.x,
          y: p.y,
          button: 'left',
          clickCount: 1,
        });
      }
      return true;
    };
    const hover = async (sel) => {
      const p = await center(sel);
      if (p) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
      return !!p;
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Log.enable');

    // Temporary accounts for the dashboards.
    const patient = await post('/auth/register', {
      name: 'E2E UI Patient',
      email: `uipatient${MARK}`,
      password: PASS,
      role: 'patient',
    });
    const admin = await post('/auth/register', {
      name: 'E2E UI Admin',
      email: `uiadmin${MARK}`,
      password: PASS,
      role: 'admin',
      adminCode: process.env.ADMIN_SIGNUP_CODE,
    });
    if (!patient.token || !admin.token)
      throw new Error(
        `Could not create test accounts: ${patient.message ?? ''} ${admin.message ?? ''}`,
      );
    const depts = await (
      await fetch(API + '/admin/departments', {
        headers: { Authorization: `Bearer ${admin.token}` },
      })
    ).json();
    await post(
      '/admin/doctors',
      {
        name: 'Dr. E2E UI Doctor',
        title: 'Test Physician',
        departmentId: depts[0].id,
        experience: 5,
        qualifications: '',
        registrationNo: '',
        email: `uidoctor${MARK}`,
        intro: '',
        image: '',
      },
      admin.token,
    );
    const doctor = await post('/auth/register', {
      name: 'Dr. E2E UI Doctor',
      email: `uidoctor${MARK}`,
      password: PASS,
      role: 'doctor',
    });

    const asUser = (s) =>
      s &&
      `localStorage.setItem('mp_token', ${JSON.stringify(s.token)}); localStorage.setItem('mp_user', ${JSON.stringify(JSON.stringify(s.user))});`;

    /** Interaction checks; each returns a problem string or ''. */
    const interactions = {
      async phoneMenu(vp) {
        if (vp.width > 860) {
          return (await evaluate(
            `getComputedStyle(document.querySelector('.menu-toggle')).display`,
          )) === 'none'
            ? ''
            : 'phone menu button visible on a wide screen';
        }
        if (!(await waitFor(`!!document.querySelector('app-mobile-menu .menu-toggle')`, 6000)))
          return 'phone menu never finished loading';
        await tap('app-mobile-menu .menu-toggle', vp.touch);
        if (
          !(await waitFor(
            `[...document.querySelectorAll('.mat-mdc-menu-panel')].some(p => p.innerText.includes('Our Departments'))`,
          ))
        )
          return 'phone menu did not open';
        await send('Input.dispatchKeyEvent', {
          type: 'keyDown',
          key: 'Escape',
          code: 'Escape',
          windowsVirtualKeyCode: 27,
        });
        await send('Input.dispatchKeyEvent', {
          type: 'keyUp',
          key: 'Escape',
          code: 'Escape',
          windowsVirtualKeyCode: 27,
        });
        // Let the menu finish closing (its backdrop would swallow the next tap).
        if (!(await waitFor(`!document.querySelector('.cdk-overlay-backdrop')`, 3000)))
          return 'phone menu did not close with Escape';
        return '';
      },
      async deptDropdown(vp) {
        if (vp.width <= 860) return '';
        if (vp.touch) await tap('app-dept-dropdown .trigger', true);
        else await hover('app-dept-dropdown .trigger');
        const opened = await waitFor(
          `document.querySelectorAll('app-dept-dropdown .item').length === 6`,
          3000,
        );
        return opened ? '' : `departments dropdown did not open on ${vp.touch ? 'tap' : 'hover'}`;
      },
      async chatbot(vp) {
        if (!(await waitFor(`!!document.querySelector('app-chatbot .fab')`, 6000)))
          return 'chatbot never loaded';
        await tap('app-chatbot .fab', vp.touch);
        if (!(await waitFor(`!!document.querySelector('app-chatbot .panel')`)))
          return 'chatbot did not open';
        const fits = await evaluate(
          `(() => { const r = document.querySelector('app-chatbot .panel').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1; })()`,
        );
        await tap('app-chatbot .fab', vp.touch);
        return fits ? '' : 'chatbot panel does not fit on screen';
      },
      async userMenu(vp) {
        if (!(await waitFor(`!!document.querySelector('app-user-menu .user-button')`, 6000)))
          return 'user menu never loaded';
        await tap('app-user-menu .user-button', vp.touch);
        return (await waitFor(
          `[...document.querySelectorAll('.mat-mdc-menu-panel')].some(p => p.innerText.includes('Dashboard'))`,
        ))
          ? ''
          : 'user menu did not open';
      },
      async adminCodeField(vp) {
        const ok = await evaluate(
          `(() => { const b = [...document.querySelectorAll('.role-option')].find(x => x.textContent.includes('Admin')); if (!b) return false; b.click(); return true; })()`,
        );
        if (!ok) return 'Admin role option missing';
        return (await waitFor(`!!document.querySelector('input[formControlName=adminCode]')`))
          ? ''
          : 'admin invite code field did not appear';
      },
    };

    const pages = [
      { name: 'Home', url: '/', check: ['phoneMenu', 'deptDropdown', 'chatbot'] },
      { name: 'Our Departments', url: '/departments' },
      { name: 'Department: Cardiology', url: '/departments/cardiology' },
      {
        name: 'Department: unknown slug',
        url: '/departments/not-a-dept',
        expect: 'Department not found',
      },
      { name: 'Contact', url: '/contact' },
      { name: 'Login', url: '/login' },
      {
        name: 'Login (from Book button)',
        url: '/login?doctor=Dr.%20Michael%20Kim&department=Cardiology',
      },
      { name: 'Sign up', url: '/signup', check: ['adminCodeField'] },
      { name: 'Forgot password', url: '/forgot-password' },
      { name: 'Unknown address (404 page)', url: '/no-such-page', expect: 'Page not found' },
      { name: 'Dashboard while signed out (guard)', url: '/dashboard', expectPath: '/login' },
      {
        name: 'Signed in: site header user menu',
        url: '/departments',
        user: patient,
        check: ['userMenu'],
      },
      { name: 'Patient: overview', url: '/dashboard', user: patient },
      { name: 'Patient: book appointment', url: '/dashboard?view=book', user: patient },
      { name: 'Patient: my appointments', url: '/dashboard?view=myappointments', user: patient },
      { name: 'Patient: medical records', url: '/dashboard?view=records', user: patient },
      { name: 'Patient: billing', url: '/dashboard?view=billing', user: patient },
      { name: 'Patient: profile', url: '/dashboard?view=profile', user: patient },
      {
        name: 'Signed-in patient opening /login (guest guard)',
        url: '/login',
        user: patient,
        expectPath: '/dashboard',
      },
      { name: 'Doctor: overview', url: '/dashboard', user: doctor },
      { name: 'Doctor: my appointments', url: '/dashboard?view=myappointments', user: doctor },
      { name: 'Doctor: patients', url: '/dashboard?view=patients', user: doctor },
      { name: 'Doctor: availability', url: '/dashboard?view=availability', user: doctor },
      { name: 'Doctor: profile', url: '/dashboard?view=profile', user: doctor },
      { name: 'Admin: overview', url: '/dashboard', user: admin },
      { name: 'Admin: doctors', url: '/dashboard?view=doctors', user: admin },
      { name: 'Admin: add doctor form', url: '/dashboard?view=doctors&add=1', user: admin },
      { name: 'Admin: patients', url: '/dashboard?view=patients', user: admin },
      { name: 'Admin: revenue', url: '/dashboard?view=revenue', user: admin },
    ];

    for (const vp of VIEWPORTS) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });
      await send('Emulation.setTouchEmulationEnabled', {
        enabled: vp.touch,
        maxTouchPoints: vp.touch ? 5 : 0,
      });
      for (const pg of pages) {
        await send('Page.navigate', { url: SITE + '/favicon.ico' });
        await sleep(250);
        await evaluate(`localStorage.clear(); ${asUser(pg.user) ?? ''} true`);
        events.length = 0;
        const t0 = Date.now();
        await send('Page.navigate', { url: SITE + pg.url });
        let rendered = false;
        for (let i = 0; i < 40; i++) {
          await sleep(150);
          rendered = await evaluate(
            `!!document.querySelector('app-root') && document.querySelector('app-root').children.length > 0 && document.readyState === 'complete'`,
          );
          if (rendered && i > 6) break;
        }
        await sleep(700);
        const settleMs = Date.now() - t0;
        const info = await evaluate(`(() => {
          const h = document.querySelector('h1, h2');
          const over = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map(e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : ''));
          const small = [...document.querySelectorAll('a, button, input, select, textarea, [role=button]')].filter(e => { const r = e.getBoundingClientRect(); return e.offsetParent && r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24); }).length;
          return {
            path: location.pathname,
            heading: h ? h.textContent.trim().slice(0, 70) : '',
            text: document.body.innerText.slice(0, 5000),
            hScroll: document.documentElement.scrollWidth > innerWidth + 1,
            scrollWidth: document.documentElement.scrollWidth,
            overflowing: over,
            brokenImages: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.src).map(i => i.src.slice(0, 60)),
            smallTargets: small,
          };
        })()`);
        const problems = [];
        for (const name of pg.check ?? []) {
          const p = await interactions[name](vp);
          if (p) problems.push(p);
        }
        const errors = events
          .filter(
            (e) =>
              e.method === 'Runtime.exceptionThrown' ||
              (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
              (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'),
          )
          .map((e) =>
            e.method === 'Runtime.exceptionThrown'
              ? (e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text)
              : e.method === 'Log.entryAdded'
                ? `${e.params.entry.text} ${e.params.entry.url ?? ''}`
                : e.params.args.map((a) => a.value ?? a.description).join(' '),
          )
          .map((s) => String(s).split('\n')[0].slice(0, 200));
        const failedApi = events
          .filter(
            (e) =>
              e.method === 'Network.responseReceived' &&
              e.params.response.url.includes('/api/') &&
              e.params.response.status >= 400,
          )
          .map(
            (e) =>
              `${e.params.response.status} ${e.params.response.url.replace(/^.*\/api/, '/api')}`,
          );
        const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 55 });
        const file = `${vp.label}-${pg.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.jpg`;
        fs.writeFileSync(path.join(OUT, 'shots', file), Buffer.from(shot.result.data, 'base64'));

        if (!rendered) problems.push('page did not render');
        if (pg.expect && !info.text.includes(pg.expect)) problems.push(`expected "${pg.expect}"`);
        if (pg.expectPath && info.path !== pg.expectPath)
          problems.push(`expected redirect to ${pg.expectPath}, got ${info.path}`);
        if (/couldn't load|something went wrong|not linked to a doctor profile/i.test(info.text))
          problems.push('error message shown on page');
        if (errors.length) problems.push(`${errors.length} console error(s): ${errors[0]}`);
        if (failedApi.length) problems.push(`failed API call: ${failedApi[0]}`);
        if (info.hScroll)
          problems.push(
            `horizontal scroll (${info.scrollWidth}px > ${vp.width}px; ${info.overflowing.join(', ')})`,
          );
        if (info.brokenImages.length) problems.push(`${info.brokenImages.length} broken image(s)`);
        results.push({
          viewport: vp.label,
          width: vp.width,
          page: pg.name,
          url: pg.url,
          ok: problems.length === 0,
          problems,
          settleMs,
          heading: info.heading,
          path: info.path,
          smallTargets: info.smallTargets,
          interactions: pg.check ?? [],
          shot: file,
        });
        console.log(
          `${problems.length ? 'FAIL' : 'ok  '} ${vp.label.padEnd(15)} ${pg.name.padEnd(48)} ${problems.join('; ')}`,
        );
      }
    }
    ws.close();
  } catch (err) {
    console.error('UI runner error:', err);
    results.push({
      viewport: '-',
      page: 'UI runner',
      ok: false,
      problems: [String(err.stack).slice(0, 300)],
    });
  } finally {
    chrome.kill();
    const db = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'hospitalmanagement',
    });
    const like = `%${MARK}`;
    const [docs] = await db.query('SELECT id FROM doctors WHERE email LIKE ?', [like]);
    const dIds = docs.length ? docs.map((d) => d.id) : [0];
    await db.query('DELETE FROM doctor_availability WHERE doctor_id IN (?)', [dIds]);
    await db.query('DELETE FROM doctors WHERE id IN (?)', [dIds]);
    await db.query('DELETE FROM users WHERE email LIKE ?', [like]);
    const [[left]] = await db.query(
      'SELECT (SELECT COUNT(*) FROM users WHERE email LIKE ?) + (SELECT COUNT(*) FROM doctors WHERE email LIKE ?) AS n',
      [like, like],
    );
    await db.end();
    const passed = results.filter((r) => r.ok).length;
    console.log(
      `\n${passed}/${results.length} page checks passed; cleanup: ${left.n} test rows left`,
    );
    fs.writeFileSync(
      path.join(OUT, 'ui-results.json'),
      JSON.stringify({ cleanupLeft: Number(left.n), viewports: VIEWPORTS, results }, null, 2),
    );
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
    process.exitCode = passed === results.length && Number(left.n) === 0 ? 0 : 1;
  }
})();
