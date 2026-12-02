// Browser journey test. Needs the API running and the UI served on :4200. Usage: node e2e/journey.js <screenshot-dir>
const { chromium } = require('playwright');
const SP = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const B = 'http://127.0.0.1:4200';
  const step = async (name, fn) => { try { await fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); await page.screenshot({ path: `${SP}/shots/fail-${name.replace(/\W+/g, '_')}.png` }); } };
  const shot = (n) => page.screenshot({ path: `${SP}/shots/${n}.png`, fullPage: true });

  await step('redirects to login when signed out', async () => { await page.goto(B + '/app/dashboard'); await page.waitForURL(/login/); });
  await step('register', async () => {
    await page.goto(B + '/register');
    await page.fill('#name', 'Demo Owner'); await page.fill('#email', `owner${Date.now()}@example.test`); await page.fill('#pw', 'DemoPassw0rd!');
    await shot('01-register');
    await page.click('button[type=submit]'); await page.waitForURL(/onboarding/);
  });
  await step('onboarding', async () => {
    await page.fill('#n', 'ABC Hospital'); await shot('02-onboarding-1');
    await page.click('text=Continue'); await page.click('text=Continue');
    await page.fill('#pf-about', 'Multi-speciality hospital'); await page.check('#pf-about ~ label input, label:has(+ *) >> nth=0').catch(() => {});
    await page.fill('#pf-contact', '040-0000-0000'); await page.fill('#pf-bookingLink', 'https://example.invalid/book');
    for (const box of await page.locator('label.check input').all()) await box.check();
    await shot('03-onboarding-profile');
    await page.click('text=Create workspace');
    await page.waitForSelector('text=Connect your channels');
    for (let i = 0; i < 2; i++) { await page.locator('button:has-text("Connect")').first().click(); await page.waitForTimeout(700); }
    await shot('04-onboarding-channels');
    await page.click('text=Go to dashboard'); await page.waitForURL(/dashboard/);
  });
  await step('dashboard empty state', async () => { await page.waitForSelector('text=No published posts yet'); await shot('05-dashboard-empty'); });
  await step('studio: create, validate, ready, publish now', async () => {
    await page.click('a:has-text("Content Studio")');
    await page.fill('#t', 'World Heart Day free check-ups');
    await page.fill('#cap', 'Free ECG and BP checks this Sunday. Book your slot! #HeartHealth');
    await page.waitForSelector('text=needs an image or video');
    await page.click('text=Add media');
    await page.waitForSelector('text=Ready for every selected channel');
    await page.click('text=Save draft'); await page.waitForURL(/studio\/post_/);
    await page.click('button:has-text("Mark ready")'); await page.waitForSelector('text=Publish now');
    await shot('06-studio');
    await page.click('button:has-text("Publish now")');
    await page.waitForSelector('mx-status >> text=Published', { timeout: 20000 }).catch(async () => { await page.reload(); await page.waitForSelector('text=Published', { timeout: 15000 }); });
    await page.reload(); await page.waitForSelector('.panel >> text=Publishing');
    await shot('07-studio-published');
  });
  await step('second post (to have data)', async () => {
    await page.click('button:has-text("New post")');
    await page.fill('#t', 'Meet our cardiology team'); await page.fill('#cap', 'Our cardiologists answer your questions every Friday.');
    await page.click('text=Add media'); await page.click('text=Save draft'); await page.waitForURL(/studio\/post_/);
    await page.click('button:has-text("Mark ready")'); await page.click('button:has-text("Publish now")'); await page.waitForTimeout(3000);
  });
  await step('queue', async () => { await page.click('a:has-text("Publishing queue")'); await page.waitForSelector('table tbody tr'); await shot('08-queue'); });
  await step('calendar', async () => { await page.click('a:has-text("Calendar")'); await page.waitForSelector('.cal-ev'); await shot('09-calendar'); });
  await step('inbox: sync, draft, send', async () => {
    await page.click('a:has-text("Engagement inbox")');
    for (let i = 0; i < 6 && !(await page.locator('.list-item').count()); i++) { await page.click('text=Check for new comments'); await page.waitForTimeout(1500); }
    const items = page.locator('.list-item');
    const n = await items.count();
    let picked = false;
    for (let i = 0; i < n && !picked; i++) {
      await items.nth(i).click();
      if (await page.locator('text=Draft from profile').count()) picked = true;
    }
    if (!picked) throw new Error('no non-sensitive comment');
    await page.click('text=Draft from profile'); await page.waitForSelector('text=Approve and send');
    await shot('10-inbox-draft');
    await page.click('text=Approve and send'); await page.waitForSelector('.alert-success >> text=Replied by');
    const sens = page.locator('.list-item:has(.badge-danger)');
    if (await sens.count()) { await page.click('text=Open'); await sens.first().click(); await page.waitForSelector('text=Automatic drafts are switched off'); await shot('11-inbox-sensitive'); }
  });
  await step('dashboard with data', async () => {
    await page.click('a:has-text("Dashboard")'); await page.click('text=Refresh metrics'); await page.waitForTimeout(1500);
    await page.waitForSelector('table >> text=Instagram'); await shot('12-dashboard');
  });
  await step('intelligence', async () => { await page.click('a:has-text("Intelligence")'); await page.waitForSelector('text=Posts by engagement rate'); await shot('13-intelligence'); });
  await step('channels', async () => { await page.click('a:has-text("Channels")'); await page.waitForSelector('text=Coming later'); await shot('14-channels'); });
  await step('settings + audit', async () => {
    await page.click('a:has-text("Settings & team")'); await page.click('role=tab[name="Team & roles"]'); await page.waitForSelector('text=You');
    await page.click('role=tab[name="Audit log"]'); await page.waitForSelector('code'); await shot('15-audit');
  });
  await step('session survives reload (refresh token)', async () => { await page.reload(); await page.waitForSelector('text=Settings & team'); });
  await step('mobile layout', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(B + '/app/dashboard'); await page.waitForSelector('.kpi');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await shot('16-mobile-dashboard');
    if (overflow) throw new Error('horizontal overflow on mobile');
  });
  await step('sign out', async () => { await page.setViewportSize({ width: 1360, height: 900 }); await page.click('text=Sign out'); await page.waitForURL(/login/); });
  console.log('console errors:', errors.length ? errors.slice(0, 8) : 'none');
  await browser.close();
})();
