import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(process.argv[2]).href);
const workDir = await mkdtemp(join(tmpdir(), 'google-maps-button-'));
const extensionPath = join(workDir, 'dist');
let browser;

const search = 'Łódź & Warszawa / kawa #1';
const tabs = [
  'AI Mode',
  'All',
  'Images',
  'Videos',
  'News',
  'Short videos',
  'Web',
];

function tab(label, ariaLabel = label) {
  return `<div role="listitem">
    <a href="/search?tab=${encodeURIComponent(label)}" aria-label="${ariaLabel}">
      <div><span>${label}</span></div>
    </a>
  </div>`;
}

try {
  execFileSync('unzip', ['-q', 'chrome.zip', '-d', workDir]);
  browser = await chromium.launchPersistentContext(join(workDir, 'profile'), {
    channel: 'chromium',
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
    permissions: ['geolocation'],
    geolocation: { latitude: 52.23, longitude: 21.01 },
  });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('chrome://extensions');
  const extension = page
    .locator('extensions-item')
    .filter({ hasText: 'Google Maps Button' });
  const extensionId = await extension.evaluate((item) => item.data.id);
  await page.goto(`chrome-extension://${extensionId}/index.html`);
  const logoToggle = page.getByAltText('google-maps-button-icon');
  await logoToggle.waitFor();
  await logoToggle.click();
  await page.waitForFunction(() => document.querySelector('.logo-enabled'));

  for (const [locale, domain, label, nativeMap] of [
    ['en', 'com', 'Maps', ''],
    ['pl', 'pl', 'Mapy', tab('Mapa', 'Dodaj Mapę')],
  ]) {
    const url = `https://www.google.${domain}/search?q=Warszawa`;
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="${locale}">
          <textarea name="q">${search}</textarea>
          <div class="beZ0tf" role="list">
            ${tabs.map((name) => tab(name)).join('')}
            ${nativeMap}
            <div role="listitem"><button>More</button>
              <div id="more">${tab('Books')}${tab('Finance')}</div>
            </div>
          </div></html>`,
      })
    );
    await page.goto(url);
    const maps = page.getByRole('link', { name: label, exact: true });
    await maps.locator('img').waitFor();
    const href = await maps.getAttribute('href');
    const target = new URL(href);
    assert.equal(target.origin, 'https://www.google.com');
    assert.equal(decodeURIComponent(target.pathname.split('/')[3]), search);
    assert.equal(target.pathname.split('/')[4], '@52.23,21.01');
    assert.deepEqual(
      (
        await page.locator('.beZ0tf > [role=listitem] > a').allTextContents()
      ).map((text) => text.trim()),
      [tabs[0], label, ...tabs.slice(1)]
    );
    assert.deepEqual(
      (await page.locator('#more a').allTextContents()).map((text) =>
        text.trim()
      ),
      ['Books', 'Finance']
    );
    await page.route('https://www.google.com/maps/search/**', (route) =>
      route.fulfill({ contentType: 'text/plain', body: 'Maps destination' })
    );
    await maps.click();
    await page.waitForURL(target.href);
    await page.unrouteAll();
    console.log(`Verified ${label} link and tab order on google.${domain}`);
  }
  assert.deepEqual(pageErrors, []);
} finally {
  await browser?.close();
  await rm(workDir, { recursive: true, force: true });
}
