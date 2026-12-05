/**
 * Renders the share card and tab/home-screen icons from HTML, using the site's
 * own fonts and colours, through headless Chrome (no image libraries needed).
 *
 * Writes: public/og-image.jpg (1200x630), public/favicon.ico (16/32/48),
 * public/icon-192.png, public/icon-512.png, public/apple-touch-icon.png (180).
 *
 * Usage:   node scripts/render_brand_images.mjs
 * Needs:   Chrome (set CHROME to its path if it isn't the Windows default) and
 *          network access for Google Fonts.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9333;
const PUBLIC = resolve(import.meta.dirname, "..", "public");

const RAVEN = "#0e0f12";
const POWDER = "#b0e0e6";
const POPPY = "#dc343b";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=Inter:wght@500&family=Playfair+Display:wght@700&display=block";

const page = (body, css) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${FONTS}">
<style>*{margin:0;box-sizing:border-box}html,body{background:transparent}${css}</style>
</head><body>${body}</body></html>`;

const portrait = pathToFileURL(join(PUBLIC, "assets", "hero-top.webp")).href;

const ogCard = page(
  `<div class="card">
    <img class="portrait" src="${portrait}" alt="">
    <div class="copy">
      <div class="first">Andrew</div>
      <div class="last">George</div>
      <div class="bar"></div>
      <div class="role">Full-stack developer</div>
      <div class="stack">React · TypeScript · Next.js · Flutter · Supabase</div>
      <div class="place">Cairo, Egypt</div>
    </div>
  </div>`,
  `.card{position:relative;width:1200px;height:630px;overflow:hidden;background:${RAVEN};
     background-image:radial-gradient(circle,rgba(176,224,230,.07) 1.5px,transparent 1.5px);background-size:36px 36px}
   .card::before{content:"";position:absolute;right:120px;top:40px;width:560px;height:560px;border-radius:50%;
     background:radial-gradient(circle,rgba(176,224,230,.16),transparent 65%)}
   .portrait{position:absolute;right:-30px;bottom:-110px;height:740px}
   .copy{position:absolute;left:76px;top:50%;transform:translateY(-50%);color:${POWDER};text-transform:uppercase}
   .first{font:700 96px/0.9 "Playfair Display",serif;letter-spacing:.005em}
   .last{font:800 120px/0.9 "Barlow Condensed",sans-serif;letter-spacing:-.005em}
   .bar{width:72px;height:6px;margin:26px 0 22px;background:${POPPY};border-radius:3px}
   .role{font:700 38px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;color:${POPPY}}
   .stack{margin-top:18px;font:500 24px/1.3 Inter,sans-serif;text-transform:none;color:rgba(176,224,230,.78)}
   .place{margin-top:30px;font:500 22px/1 Inter,sans-serif;text-transform:none;color:rgba(176,224,230,.55)}`,
);

/**
 * The AG mark: both initials in the header's condensed face, powder blue on
 * raven, over a poppy underline. Drawn at 512px and scaled down for each size.
 * `radius` rounds the tile; the Apple icon stays square because iOS rounds it.
 */
const iconTile = (radius) =>
  page(
    `<div class="tile"><div class="mark"><div class="letters">AG</div><div class="bar"></div></div></div>`,
    `.tile{width:512px;height:512px;border-radius:${radius};background:${RAVEN};
       display:flex;align-items:center;justify-content:center}
     .mark{display:flex;flex-direction:column;align-items:center}
     .letters{font:800 330px/0.72 "Barlow Condensed",sans-serif;letter-spacing:-6px;color:${POWDER};
       padding-top:4px;margin-right:-6px}
     .bar{width:190px;height:26px;margin-top:40px;background:${POPPY};border-radius:13px}`,
  );

/* ---------- Chrome DevTools Protocol, just enough to load a page and capture it ---------- */

async function startChrome() {
  const profile = mkdtempSync(join(tmpdir(), "brand-chrome-"));
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    "--hide-scrollbars", "--no-first-run", "about:blank",
  ]);
  for (let tries = 0; ; tries++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const target = targets.find((t) => t.type === "page");
      if (target) return { chrome, profile, wsUrl: target.webSocketDebuggerUrl };
    } catch (err) {
      if (tries > 50) throw new Error(`Chrome did not open its debugging port ${PORT}: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  const listeners = new Map();
  let nextId = 1;
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve: done, reject, method } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${method} failed: ${JSON.stringify(msg.error)}`));
      else done(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      listeners.get(msg.method)(msg.params);
      listeners.delete(msg.method);
    }
  };
  const send = (method, params = {}) =>
    new Promise((done, reject) => {
      const id = nextId++;
      pending.set(id, { resolve: done, reject, method });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const once = (method) => new Promise((done) => listeners.set(method, done));
  return new Promise((done) => (ws.onopen = () => done({ send, once, close: () => ws.close() })));
}

/** Loads `html` at `width` x `height` and returns PNG/JPEG captures at each output size. */
async function capture(cdp, html, width, height, outputs) {
  const dir = mkdtempSync(join(tmpdir(), "brand-page-"));
  const file = join(dir, "page.html");
  writeFileSync(file, html);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url: pathToFileURL(file).href });
  await loaded;
  const { result } = await cdp.send("Runtime.evaluate", {
    expression: "document.fonts.ready.then(() => [...document.fonts].filter(f => f.status === 'loaded').length)",
    awaitPromise: true,
  });
  if (!result.value) throw new Error("No web fonts loaded; check network access to Google Fonts");
  const shots = [];
  for (const { size, format, quality } of outputs) {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format,
      quality,
      clip: { x: 0, y: 0, width, height, scale: size / width },
    });
    shots.push(Buffer.from(data, "base64"));
  }
  rmSync(dir, { recursive: true, force: true });
  return shots;
}

/** Packs PNG images into one .ico (Windows Vista+ and every browser read PNG entries). */
function packIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry[0] = size % 256;
    entry[1] = size % 256;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

/** Writes the manifest icons, the multi-size favicon and the square Apple icon. */
async function renderIcons(cdp) {
  const icoSizes = [16, 32, 48];
  const [icon512, icon192, ...icoPngs] = await capture(cdp, iconTile("22%"), 512, 512,
    [512, 192, ...icoSizes].map((size) => ({ size, format: "png" })));
  writeFileSync(join(PUBLIC, "icon-512.png"), icon512);
  writeFileSync(join(PUBLIC, "icon-192.png"), icon192);
  const ico = packIco(icoSizes.map((size, i) => ({ size, png: icoPngs[i] })));
  writeFileSync(join(PUBLIC, "favicon.ico"), ico);
  console.log(`icon-512.png ${icon512.length}, icon-192.png ${icon192.length}, favicon.ico ${ico.length} bytes`);

  const [apple] = await capture(cdp, iconTile("0"), 512, 512, [{ size: 180, format: "png" }]);
  writeFileSync(join(PUBLIC, "apple-touch-icon.png"), apple);
  console.log(`apple-touch-icon.png ${apple.length} bytes`);
}

async function main() {
  const { chrome, profile, wsUrl } = await startChrome();
  try {
    const cdp = await connect(wsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });

    const [og] = await capture(cdp, ogCard, 1200, 630, [{ size: 1200, format: "jpeg", quality: 88 }]);
    writeFileSync(join(PUBLIC, "og-image.jpg"), og);
    console.log(`og-image.jpg ${og.length} bytes`);

    await renderIcons(cdp);
    // A clean shutdown lets Chrome's helper processes release the profile; a kill orphans them.
    await cdp.send("Browser.close");
  } finally {
    if (chrome.exitCode === null) {
      const exited = new Promise((done) => chrome.once("exit", done));
      const forceKill = setTimeout(() => chrome.kill(), 5000);
      await exited;
      clearTimeout(forceKill);
    }
    try {
      // Chrome's helper processes can hold the profile briefly after the main one exits.
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (err) {
      console.warn(`Left a temporary Chrome profile behind (${profile}): ${err.code}`);
    }
  }
}

await main();
