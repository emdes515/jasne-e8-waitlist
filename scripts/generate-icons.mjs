#!/usr/bin/env node
/**
 * Deterministyczny generator ikon aplikacji JASNE E8 bez zewnętrznych zależności npm.
 * Wykorzystuje lokalnego Chrome/Edge przez CDP do rasteryzacji SVG -> PNG oraz czysty enkoder ICO.
 *
 * Generuje:
 * - app/favicon.ico (wielorozmiarowy ICO: 16x16, 32x32, 48x48 z przezroczystością, sama żarówka bez tła)
 * - app/apple-icon.png (180x180 z pełnym tłem #080C16)
 * - public/icons/icon-192.png (192x192 z przezroczystością)
 * - public/icons/icon-512.png (512x512 z przezroczystością)
 * - public/icons/icon-maskable-512.png (512x512, pełne tło #080C16 + 20% bezpieczny margines maski)
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = resolve(import.meta.dirname, '..');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function findBrowser() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('Nie znaleziono Chrome ani Edge. Ustaw zmienną CHROME_PATH.');
}

// Wariant 16x16 bez tła zoptymalizowany pod mały rozmiar (nieco grubszy kontur dla czytelności w karcie)
const SVG_16 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="g16" x1="16" y1="4" x2="48" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F7D74C" />
      <stop offset="50%" stop-color="#F2CA24" />
      <stop offset="100%" stop-color="#E8C440" />
    </linearGradient>
  </defs>
  <path
    d="M 32 4.05 C 41.61 4.05, 49.36 11.8, 49.36 21.41 C 49.36 27.02, 46.95 30.93, 44.37 34.49 C 42.15 37.61, 41.08 39.65, 40.81 41.7 C 40.63 43.04, 39.83 43.93, 38.41 43.93 L 35.74 43.93 C 34.85 43.93, 34.49 43.48, 34.49 42.59 L 34.49 37.7 C 34.49 34.67, 36.63 30.4, 38.67 25.24 C 39.21 23.99, 38.23 23.1, 37.07 24.08 L 32.8 27.91 C 32.27 28.35, 31.73 28.35, 31.2 27.91 L 26.93 24.08 C 25.77 23.1, 24.79 23.99, 25.32 25.24 C 27.37 30.4, 29.51 34.67, 29.51 37.7 L 29.51 42.59 C 29.51 43.48, 29.15 43.93, 28.26 43.93 L 25.59 43.93 C 24.17 43.93, 23.37 43.04, 23.19 41.7 C 22.92 39.65, 21.85 37.61, 19.63 34.49 C 17.05 30.93, 14.64 27.02, 14.64 21.41 C 14.64 11.8, 22.39 4.05, 32 4.05 Z"
    stroke="url(#g16)"
    stroke-width="3.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M 19.98 22.92 A 12.1 11.93 0 1 1 44.02 22.92"
    stroke="url(#g16)"
    stroke-width="3.4"
    stroke-linecap="round"
  />
  <line x1="23.99" y1="49.36" x2="40.01" y2="47.49" stroke="url(#g16)" stroke-width="3.5" stroke-linecap="round" />
  <line x1="24.43" y1="54.07" x2="39.56" y2="52.2" stroke="url(#g16)" stroke-width="3.5" stroke-linecap="round" />
  <path
    d="M 27.37 56.92 L 36.63 56.92 C 36.27 58.88, 34.31 59.95, 32 59.95 C 29.69 59.95, 27.73 58.88, 27.37 56.92 Z"
    fill="url(#g16)"
  />
</svg>`;

function buildOpaqueSquareSvg(innerSvg, safeScale = 0.86) {
  const innerClean = innerSvg
    .replace(/^<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
    .replace(/<rect x="2" y="2"[^>]*\/>/, '');
  const offset = ((1 - safeScale) * 64) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
    <rect width="64" height="64" fill="#080C16"/>
    <g transform="translate(${offset.toFixed(2)}, ${offset.toFixed(2)}) scale(${safeScale})">
      ${innerClean}
    </g>
  </svg>`;
}

class Cdp {
  #ws;
  #nextId = 1;
  #pending = new Map();

  constructor(ws) {
    this.#ws = ws;
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (typeof msg.id === 'number' && this.#pending.has(msg.id)) {
        const { resolve: res, reject: rej, method } = this.#pending.get(msg.id);
        this.#pending.delete(msg.id);
        if (msg.error) rej(new Error(`${msg.error.message} (${method})`));
        else res(msg.result);
      }
    });
  }

  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', () => rej(new Error('Nie udało się połączyć z CDP.')), { once: true });
    });
    return new Cdp(ws);
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.#nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((res, rej) => {
      this.#pending.set(id, { resolve: res, reject: rej, method });
      this.#ws.send(JSON.stringify(payload));
    });
  }

  close() {
    try {
      this.#ws.close();
    } catch {
      /* ignore */
    }
  }
}

async function waitForPort(port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return await r.json();
    } catch {
      /* wait */
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Przeglądarka nie uruchomiła portu CDP.');
}

async function renderSvgToPngBuffer(cdp, sessionId, svgContent, size, transparentBg) {
  await cdp.send(
    'Emulation.setDeviceMetricsOverride',
    { width: size, height: size, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  await cdp.send(
    'Emulation.setDefaultBackgroundColorOverride',
    { color: transparentBg ? { r: 0, g: 0, b: 0, a: 0 } : { r: 8, g: 12, b: 22, a: 1 } },
    sessionId,
  );

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; width: ${size}px; height: ${size}px; overflow: hidden; background: transparent; }
  svg { display: block; width: ${size}px; height: ${size}px; }
</style></head>
<body>${svgContent}</body>
</html>`;

  const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
  await cdp.send('Page.navigate', { url: dataUrl }, sessionId);
  await new Promise((r) => setTimeout(r, 80));

  const shot = await cdp.send(
    'Page.captureScreenshot',
    { format: 'png', fromSurface: true, omitBackground: transparentBg },
    sessionId,
  );
  return Buffer.from(shot.data, 'base64');
}

/**
 * Pakuje bufor PNG w wielorozmiarowy plik .ico (standard Vista+ PNG-in-ICO).
 */
function encodeMultiSizeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const dirSize = 16 * entries.length;
  let offset = 6 + dirSize;
  const dirEntries = [];

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

async function main() {
  const iconSvgPath = resolve(ROOT, 'app', 'icon.svg');
  const iconSvg = readFileSync(iconSvgPath, 'utf8');
  const appleSvg = buildOpaqueSquareSvg(iconSvg, 0.80);
  const maskableSvg = buildOpaqueSquareSvg(iconSvg, 0.68); // bezpieczny 20%+ margines maski Android Adaptive

  const browserPath = findBrowser();
  const port = 9400 + Math.floor(Math.random() * 500);
  const profileDir = resolve(tmpdir(), `icon-gen-${Date.now()}`);

  const child = spawn(
    browserPath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  let cdp;
  try {
    const version = await waitForPort(port);
    cdp = await Cdp.connect(version.webSocketDebuggerUrl);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);

    const png16 = await renderSvgToPngBuffer(cdp, sessionId, SVG_16, 16, true);
    const png32 = await renderSvgToPngBuffer(cdp, sessionId, iconSvg, 32, true);
    const png48 = await renderSvgToPngBuffer(cdp, sessionId, iconSvg, 48, true);
    const png180 = await renderSvgToPngBuffer(cdp, sessionId, appleSvg, 180, false);
    const png192 = await renderSvgToPngBuffer(cdp, sessionId, iconSvg, 192, true);
    const png512 = await renderSvgToPngBuffer(cdp, sessionId, iconSvg, 512, true);
    const pngMaskable512 = await renderSvgToPngBuffer(cdp, sessionId, maskableSvg, 512, false);

    const icoBuffer = encodeMultiSizeIco([
      { size: 16, png: png16 },
      { size: 32, png: png32 },
      { size: 48, png: png48 },
    ]);

    const targets = [
      { path: resolve(ROOT, 'app', 'favicon.ico'), data: icoBuffer },
      { path: resolve(ROOT, 'app', 'apple-icon.png'), data: png180 },
      { path: resolve(ROOT, 'public', 'icons', 'icon-192.png'), data: png192 },
      { path: resolve(ROOT, 'public', 'icons', 'icon-512.png'), data: png512 },
      { path: resolve(ROOT, 'public', 'icons', 'icon-maskable-512.png'), data: pngMaskable512 },
    ];

    for (const target of targets) {
      mkdirSync(dirname(target.path), { recursive: true });
      writeFileSync(target.path, target.data);
      console.log(`Wygenerowano: ${target.path} (${target.data.length} B)`);
    }
  } finally {
    cdp?.close();
    child.kill();
  }
}

main().catch((err) => {
  console.error(`Błąd generatora ikon: ${err.message}`);
  process.exitCode = 1;
});
