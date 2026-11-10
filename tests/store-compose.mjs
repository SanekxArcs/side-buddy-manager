// Composes Chrome Web Store images from .artifacts/store-raw/<lang> (see store-assets.mjs):
//   node tests/store-compose.mjs [--lang en|uk|pl ...]   (default: every captured language)
// Writes screenshots (1280x800) and promo tiles (440x280, 1400x560) to assets/<lang>/ and the
// 128x128 store icon to assets/.
import { chromium } from 'playwright';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LANGS } from './store-i18n.mjs';
import { COPY } from './store-copy.mjs';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'docs/chrome-web-store/assets');
let lang = 'en';
const raw = (f) => pathToFileURL(path.join(root, '.artifacts/store-raw', lang, f)).href;
const font = (f) => pathToFileURL(path.join(root, 'public/fonts', f)).href;
const icon = await readFile(path.join(root, 'public/icons/icon.svg'), 'utf8');
const iconData = `data:image/svg+xml;base64,${Buffer.from(icon).toString('base64')}`;
await mkdir(assets, { recursive: true });

const base = `
@font-face{font-family:Inter;src:url(${font('inter-latin.woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:Inter;src:url(${font('inter-latin-ext.woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:Inter;src:url(${font('inter-cyrillic.woff2')}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
html,body{width:100%;height:100%}
body{font-family:Inter,system-ui,sans-serif;color:#eef6f3;overflow:hidden;position:relative;
  background:radial-gradient(1200px 700px at 85% -10%,#1f5a4c 0%,transparent 60%),
             radial-gradient(900px 600px at -10% 110%,#173d36 0%,transparent 60%),#0c1513}
.grid{position:absolute;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:40px 40px;mask-image:radial-gradient(circle at 70% 40%,#000 0%,transparent 75%)}
.panel{position:absolute;width:380px;height:720px;border-radius:22px;overflow:hidden;
  box-shadow:0 0 0 1px #ffffff1f,0 30px 80px #0009,0 8px 24px #0006;background:#0c1210}
.panel img{width:380px;height:720px;display:block}
.panel.light{box-shadow:0 0 0 1px #00000014,0 30px 80px #0008}
.copy{position:absolute;left:72px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:500px}
.brand{display:flex;align-items:center;gap:14px;font-weight:700;font-size:22px;letter-spacing:-.01em;color:#cfeee4}
.brand img{width:48px;height:48px}
.eyebrow{font-size:15px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6fd8ba;margin-bottom:18px}
h1{font-size:var(--h1,54px);text-wrap:balance;line-height:1.05;letter-spacing:-.035em;font-weight:800;margin:0 0 22px}
h1 em{font-style:normal;color:#6fd8ba}
p.lead{font-size:20px;line-height:1.5;color:#b6cbc4;margin-bottom:28px}
ul{list-style:none;padding:0;display:grid;gap:12px}
li{font-size:18px;color:#dbe9e4;display:flex;gap:12px;align-items:flex-start;line-height:1.4}
li::before{content:"";flex:none;width:22px;height:22px;margin-top:1px;border-radius:7px;background:#55BFA3 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23172326' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/15px no-repeat}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chip{padding:9px 15px;border-radius:999px;background:#ffffff0d;border:1px solid #ffffff1c;font-size:16px;font-weight:600;color:#d5e8e1}
.label{position:absolute;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8fb3a8}
`;

const page = (body, extra = '') =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${base}${extra}</style></head><body><div class="grid"></div>${body}</body></html>`;
const panel = (file, x, y, { rot = 0, scale = 1, light = false, z = 1, opacity = 1 } = {}) =>
  `<div class="panel${light ? ' light' : ''}" style="left:${x}px;top:${y}px;z-index:${z};filter:brightness(${0.35 + opacity * 0.65});transform:rotate(${rot}deg) scale(${scale});transform-origin:center"><img src="${raw(file)}"></div>`;

const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const copy = (c, { width, brand } = {}) => `
      <div class="copy"${width ? ` style="width:${width}px"` : ''}>
        ${brand ? `<div class="brand" style="margin-bottom:40px"><img src="${iconData}">Side Buddy Manager</div>` : `<div class="eyebrow">${c.eyebrow}</div>`}
        <h1>${c.h1}</h1>
        <p class="lead">${c.lead}</p>
        ${c.chips ? `<div class="chips">${c.chips.map((x) => `<span class="chip">${x}</span>`).join('')}</div>` : list(c.items)}
      </div>`;

const build = (C) => {
  const h1 = C.h1Size ? `h1{--h1:${C.h1Size}px}` : '';
  const shots = [
    [
      '01-workspace.png',
      page(
        `${copy(C.workspace, { brand: true })}
      ${panel('tree-light.png', 700, 70, { rot: -5, scale: 0.92, light: true, opacity: 0.55 })}
      ${panel('tree-dark.png', 820, 40, { z: 2 })}`,
        h1,
      ),
    ],
    [
      '02-save-and-resume.png',
      page(
        `${copy(C.save)}
      ${panel('pinned-folder-open.png', 660, 60, { rot: -5, scale: 0.9, opacity: 0.6 })}
      ${panel('search.png', 860, 40, { z: 2 })}`,
        h1,
      ),
    ],
    [
      '03-bookmarks.png',
      page(
        `${copy(C.bookmarks)}
      ${panel('bookmarks-site-check.png', 660, 60, { rot: -5, scale: 0.9, opacity: 0.6 })}
      ${panel('bookmarks.png', 860, 40, { z: 2 })}`,
        h1,
      ),
    ],
    [
      '04-activity.png',
      page(
        `${copy(C.activity)}
      ${panel('tracker-timeline.png', 660, 60, { rot: -5, scale: 0.9, opacity: 0.6 })}
      ${panel('tracker-map.png', 860, 40, { z: 2 })}`,
        h1,
      ),
    ],
    [
      '05-make-it-yours.png',
      page(
        `${copy(C.yours, { width: 420 })}
      ${panel('settings-appearance.png', 560, 70, { rot: -7, scale: 0.86, opacity: 0.5 })}
      ${panel('tree-amoled.png', 690, 55, { rot: -3, scale: 0.93, opacity: 0.75, z: 2 })}
      ${panel('settings-ai.png', 840, 40, { z: 3 })}`,
        `.panel{width:380px}${h1}`,
      ),
    ],
  ];

  const promoSmall = page(
    `
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 34px">
    <img src="${iconData}" style="width:72px;height:72px;margin-bottom:16px">
    <div style="font-size:34px;font-weight:800;letter-spacing:-.03em;line-height:1.05">Side Buddy<br>Manager</div>
    <div style="font-size:15px;color:#9fd9c7;margin-top:10px;font-weight:600;line-height:1.4">${C.small}</div>
  </div>
  <div class="panel" style="left:282px;top:34px;transform:rotate(8deg) scale(.56);transform-origin:top left"><img src="${raw('tree-dark.png')}"></div>
`,
    'body{background:radial-gradient(400px 300px at 100% 0%,#2a7a64 0%,transparent 70%),#0c1513}',
  );

  const marquee = page(`
  <div class="copy" style="left:90px;width:620px">
    <div class="brand" style="margin-bottom:30px;font-size:26px"><img src="${iconData}" style="width:64px;height:64px">Side Buddy Manager</div>
    <h1 style="font-size:${C.marqueeSize ?? 58}px">${C.marquee.h1}</h1>
    <p class="lead" style="margin:0">${C.marquee.lead}</p>
  </div>
  ${panel('tracker-map.png', 790, 40, { rot: -7, scale: 0.78, opacity: 0.55 })}
  ${panel('tree-dark.png', 960, 10, { z: 3, scale: 0.86 })}
`);
  return { shots, promoSmall, marquee };
};

const storeIcon = `<!doctype html><html><head><style>*{margin:0}html,body{width:128px;height:128px;background:transparent}</style></head>
<body><img src="${iconData}" style="position:absolute;left:16px;top:16px;width:96px;height:96px"></body></html>`;

const browser = await chromium.launch({ channel: 'chromium' });
// file:// images need a file:// document origin.
const html = async (dir, name, content, w, h, opts) => {
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.${name}.html`);
  await writeFile(tmp, content);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(tmp).href);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  const overflow = await p.evaluate(() =>
    [...document.querySelectorAll('h1,p,li,.chip,.brand')]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().bottom > innerHeight)
      .map((e) => e.textContent.trim().slice(0, 40)),
  );
  if (overflow.length) console.warn(`  overflow in ${name}:`, overflow);
  await p.screenshot({ path: path.join(dir, name), omitBackground: opts?.transparent });
  await ctx.close();
  await rm(tmp);
  console.log(`wrote ${path.relative(assets, path.join(dir, name))} (${w}x${h})`);
};
const args = process.argv.slice(2);
const requested = args.flatMap((a, i) => (args[i - 1] === '--lang' ? [a] : []));
const langs = (requested.length ? requested : LANGS).filter((l) => {
  const ok = existsSync(path.join(root, '.artifacts/store-raw', l, 'tree-dark.png'));
  if (!ok) console.warn(`skip ${l}: run node tests/store-assets.mjs --lang ${l} first`);
  return ok;
});
try {
  for (lang of langs) {
    const dir = path.join(assets, lang);
    const { shots, promoSmall, marquee } = build(COPY[lang]);
    for (const [name, content] of shots) await html(dir, `screenshot-${name}`, content, 1280, 800);
    await html(dir, 'promo-small-440x280.png', promoSmall, 440, 280);
    await html(dir, 'promo-marquee-1400x560.png', marquee, 1400, 560);
  }
  await html(assets, 'store-icon-128.png', storeIcon, 128, 128, { transparent: true });
} finally {
  await browser.close();
}
