/**
 * Store screenshots, in English and Japanese, five each, with a caption
 * above the app screen.
 *
 * App Store:
 *   iPhone 6.3" 1206×2622  (required: "Dynamic Island, medium display")
 *   iPhone 6.9" 1320×2868  (optional: "Dynamic Island, large display")
 *   iPad 13"    2064×2752  (required when the app supports iPad)
 * Google Play (9:16; scripts/play.ts uploads them):
 *   phone       1242×2208
 *   tablet      1440×2560  (both the 7" and the 10" slots)
 *   feature graphic 1024×500, icon 512×512
 *
 *   deno task screenshots              # all of them
 *   deno task screenshots ios          # App Store sizes only
 *   deno task screenshots android      # Google Play sizes and graphics
 *   deno task screenshots phone63-ja   # one device/language
 *                                      # (phone63, phone, ipad, play,
 *                                      #  tablet × en, ja; or graphics)
 *
 * Builds the web app, plays the games shown in the shots with the engine
 * (seeded, so the result is the same every time), serves dist/, drives the
 * page in Chromium as it runs inside the app shell (a fake gawa host keeps
 * the records) and writes PNGs to store-screenshots/.
 *
 * Needs Chromium for the Playwright version in deno.json
 * (`deno run -A npm:playwright@1.63.0 install chromium`) and, for the Japanese captions, a Noto CJK font
 * (e.g. `apt-get install fonts-noto-cjk`).
 */
import { chromium, type Page } from "playwright";
import { serveDir } from "@std/http/file-server";
import { type Move, Position } from "../src/engine/position.ts";
import { chooseMove } from "../src/engine/search.ts";

const OUT = "store-screenshots";
const RAW = `${OUT}/_raw`; // not a dot folder: serveDir hides those
const PORT = 8137;
const ONLY = Deno.args[0];

type Dev = keyof typeof DEVICES;
type Lang = "en" | "ja";

const CAPTIONS: Record<string, Record<Lang, [string, string]>> = {
  "1-play": {
    en: [
      "The chess of the Abbasid court",
      "Medieval shatranj from 9th-century Baghdad",
    ],
    ja: ["アッバース朝の宮廷のチェス", "9世紀バグダードのシャトランジを、いま"],
  },
  "2-opponents": {
    en: [
      "Five opponents from the Arabian Nights",
      "From Aladdin to the Jinn of the lamp",
    ],
    ja: ["千夜一夜の5人と対戦", "アラジンからランプの魔神まで"],
  },
  "3-review": {
    en: ["Learn from every move", "Mistakes, better moves and accuracy"],
    ja: ["一手ずつ振り返る", "悪手と最善手、正確さを分析"],
  },
  "4-records": {
    en: ["Every game, kept", "Saved on your device · share as a link or PGN"],
    ja: ["対局はすべて棋譜に", "端末に自動保存、リンクやPGNで共有"],
  },
  "5-pieces": {
    en: ["Six piece designs, 12 languages", "Offline · no ads · no account"],
    ja: ["6種類の駒、12の言語", "オフライン・広告なし・登録不要"],
  },
};

const DEVICES = {
  // The required iPhone size ("iPhone with Dynamic Island (medium display)",
  // iPhone 17 Pro and similar): 1206×2622.
  phone63: {
    folder: "iPhone-6.3",
    viewport: { width: 402, height: 874 },
    dpr: 3,
    top: 180,
    frameW: 351,
    h1: 28.5,
    p: 14.2,
    padTop: 53,
    radius: 24,
    keep: 874,
    // Phone layout: the board and the review card are far apart, so the
    // review shot stitches the two together.
    stitch: true,
  },
  // Optional larger iPhone ("large display", iPhone 17 Pro Max): 1320×2868.
  phone: {
    folder: "iPhone-6.9",
    viewport: { width: 440, height: 956 },
    dpr: 3,
    // Caption layout (CSS px at this viewport).
    top: 196,
    frameW: 384,
    h1: 31,
    p: 15.5,
    padTop: 58,
    radius: 26,
    // Height of the app screen to keep (the iPad page ends above the fold).
    keep: 956,
    stitch: true,
  },
  ipad: {
    folder: "iPad-13",
    viewport: { width: 1032, height: 1376 },
    dpr: 2,
    top: 204,
    frameW: 968,
    h1: 44,
    p: 21,
    padTop: 62,
    radius: 28,
    keep: 1120,
    stitch: false,
  },
  // Google Play phone, 9:16: 1242×2208.
  play: {
    folder: "Play-phone",
    viewport: { width: 414, height: 736 },
    dpr: 3,
    top: 168,
    frameW: 362,
    h1: 27,
    p: 13.6,
    padTop: 44,
    radius: 22,
    keep: 736,
    stitch: true,
  },
  // Google Play tablet, 9:16: 1440×2560 (fits the 7" and 10" slots).
  tablet: {
    folder: "Play-tablet",
    viewport: { width: 720, height: 1280 },
    dpr: 2,
    top: 200,
    frameW: 640,
    h1: 38,
    p: 18.5,
    padTop: 60,
    radius: 26,
    keep: 1280,
    stitch: true,
  },
} as const;

const GROUPS: Record<string, readonly Dev[]> = {
  ios: ["phone63", "phone", "ipad"],
  android: ["play", "tablet"],
};

// ------------------------------------------------------------ games

/** Plays a game between two engine levels with a seeded random source. */
function playGame(
  seed: number,
  white: number,
  black: number,
  maxPlies: number,
) {
  let s = seed;
  const random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pos = Position.initial();
  const moves: Move[] = [];
  for (let ply = 0; ply < maxPlies && !pos.result().over; ply++) {
    const r = chooseMove(pos, ply % 2 === 0 ? white : black, random);
    pos.makeMove(r.move);
    moves.push(r.move);
  }
  const res = pos.result();
  return {
    moves,
    winner: res.over ? res.winner : null,
    reason: res.over ? res.reason : null,
  };
}

console.log("Playing the games…");
// A 20-move loss to Jaʿfar with a clear mistake to review.
const main = playGame(7, 2, 3, 90);
const others = [
  { ...playGame(3, 3, 1, 140), level: 1 },
  { ...playGame(5, 3, 2, 140), level: 2 },
  { ...playGame(9, 2, 2, 140), level: 2 },
];

const DAY = 86400000;
const now = Date.now();
const records: Record<string, string> = {};
const addRecord = (
  id: string,
  game: { moves: Move[]; winner: unknown; reason: unknown },
  level: number,
  ago: number,
) => {
  records[id] = JSON.stringify({
    id,
    createdAt: now - ago,
    updatedAt: now - ago + 1200000,
    moves: game.moves,
    source: "played",
    player: 1,
    level,
    winner: game.winner,
    reason: game.reason,
    owner: "me",
  });
};
addRecord("g-jafar", main, 3, 0.2 * DAY);
others.forEach((g, i) =>
  addRecord(`g-${i}`, g, g.level, (1.3 + 1.4 * i) * DAY)
);
const live = {
  moves: main.moves.slice(0, 16),
  player: 1,
  level: 3,
  flipped: false,
  colorChoice: "white",
  gameId: "live-1",
  createdAt: now - 600000,
};

// ------------------------------------------------------------ server

console.log("Building…");
const build = await new Deno.Command(Deno.execPath(), {
  args: ["task", "build"],
  stdout: "null",
}).output();
if (!build.success) throw new Error("deno task build failed");

await Deno.remove(OUT, { recursive: true }).catch(() => {});
await Deno.mkdir(RAW, { recursive: true });
const server = Deno.serve(
  { port: PORT, onListen: () => {} },
  (req) =>
    new URL(req.url).pathname.startsWith("/_raw/")
      ? serveDir(req, { fsRoot: OUT, quiet: true })
      : serveDir(req, { fsRoot: "dist", quiet: true }),
);
const ORIGIN = `http://localhost:${PORT}`;

// ------------------------------------------------------------ capture

/** Runs in the page before its scripts: seed storage, fake the app shell. */
function init(
  { lang, records, live, pieces }: {
    lang: string;
    records: Record<string, string>;
    live: unknown;
    pieces: string;
  },
) {
  if (!sessionStorage.getItem("__seeded")) {
    localStorage.setItem("shatranj:lang", lang);
    localStorage.setItem("shatranj:game", JSON.stringify(live));
    localStorage.setItem("shatranj:pieces", pieces);
    localStorage.setItem("__native", JSON.stringify(records));
    sessionStorage.setItem("__seeded", "1");
  }
  const load = () => JSON.parse(localStorage.getItem("__native") || "{}");
  const save = (o: unknown) =>
    localStorage.setItem("__native", JSON.stringify(o));
  const handle = (m: string, p: { id: string; json: string }) => {
    const st = load();
    if (m === "records.list") return Object.values(st);
    if (m === "records.get") return st[p.id] ?? null;
    if (m === "records.put") {
      st[p.id] = p.json;
      save(st);
      return null;
    }
    if (m === "records.delete") {
      delete st[p.id];
      save(st);
      return null;
    }
    if (m === "files.takeOpened") return [];
    return null;
  };
  // deno-lint-ignore no-explicit-any
  (globalThis as any).webkit = {
    messageHandlers: {
      gawa: {
        postMessage: (raw: string) => {
          const r = JSON.parse(raw);
          return Promise.resolve(
            JSON.stringify({
              gawa: 1,
              id: r.id,
              result: handle(r.method, r.params),
            }),
          );
        },
      },
    },
  };
}

const browser = await chromium.launch();
const sleep = (p: Page, ms: number) => p.waitForTimeout(ms);

async function capture(dev: Dev, lang: Lang) {
  const d = DEVICES[dev];
  const tag = `${dev}-${lang}`;
  const raw = (name: string) => `${RAW}/${tag}-${name}.png`;
  const shot = (p: Page, name: string) =>
    p.screenshot({
      path: raw(name),
      clip: { x: 0, y: 0, width: d.viewport.width, height: d.keep },
    });
  const open = async (pieces = "classic") => {
    const ctx = await browser.newContext({
      viewport: d.viewport,
      deviceScaleFactor: d.dpr,
      isMobile: true,
      hasTouch: true,
      colorScheme: "light",
      locale: lang,
    });
    await ctx.addInitScript(init, { lang, records, live, pieces });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => console.error(`  ${tag}: ${e.message}`));
    await p.goto(`${ORIGIN}/`);
    await sleep(p, 900);
    return p;
  };

  // 1. The live game, with a piece picked up to show where it can go.
  let p = await open();
  for (const sq of await p.locator(".square.clickable").all()) {
    await sq.click();
    await sleep(p, 150);
    if ((await p.locator(".square.target").count()) >= 2) break;
  }
  await p.evaluate(() => scrollTo(0, 0));
  await sleep(p, 200);
  await shot(p, "1-play");
  // 2. Choosing an opponent.
  await p.keyboard.press("Escape");
  await p.click("#new-game-btn");
  await sleep(p, 500);
  await shot(p, "2-opponents");
  await p.context().close();

  // 3. The lost game under review, at its first serious mistake.
  p = await open();
  await p.click("#library-btn");
  await sleep(p, 500);
  await p.locator(".library-item").first().locator("[data-act=open]").click();
  await sleep(p, 800);
  await p.click("#review-start-btn");
  for (let i = 0; i < 240; i++) {
    await sleep(p, 500);
    const busy = await p.evaluate(() =>
      !!document.getElementById("review-cancel-btn") ||
      !!document.querySelector(".review-table.opacity-60")
    );
    if (!busy) break;
  }
  const bad = p.locator("#moves .mv.cls-blunder, #moves .mv.cls-mistake")
    .first();
  if (await bad.count()) {
    await bad.click();
    await sleep(p, 600);
  }
  if (d.stitch) {
    // The board and the review card are far apart on a phone: keep both.
    const top = await p.locator("#top-player").boundingBox();
    const bottom = await p.locator("#bottom-player").boundingBox();
    const col = await p.locator(".board-col").boundingBox();
    if (!top || !bottom || !col) throw new Error("board not found");
    const y = top.y + (await p.evaluate(() => scrollY));
    await p.screenshot({
      path: raw("3-review-board"),
      fullPage: true,
      clip: {
        x: col.x,
        y,
        width: col.width,
        height: bottom.y + bottom.height - top.y,
      },
    });
    await p.locator("#review-card").screenshot({ path: raw("3-review-card") });
  } else {
    await shot(p, "3-review");
  }
  // 4. The records.
  await p.click("#library-btn");
  await sleep(p, 600);
  await shot(p, "4-records");
  await p.context().close();

  // 5. Piece designs: lustre tiles on the board, the picker open.
  p = await open("lustre");
  await p.click("#settings-btn");
  await sleep(p, 500);
  await shot(p, "5-pieces");
  await p.context().close();
}

// ------------------------------------------------------------ compose

const STAR =
  "M50 4 L64 22 L83 17 L78 36 L96 50 L78 64 L83 83 L64 78 L50 96 L36 78 L17 83 L22 64 L4 50 L22 36 L17 17 L36 22Z";

/** Width and height of a PNG file. */
async function pngSize(path: string) {
  const b = await Deno.readFile(path);
  const v = new DataView(b.buffer);
  return { w: v.getUint32(16), h: v.getUint32(20) };
}

async function compose(dev: Dev, lang: Lang) {
  const d = DEVICES[dev];
  const tag = `${dev}-${lang}`;
  const ctx = await browser.newContext({
    viewport: d.viewport,
    deviceScaleFactor: d.dpr,
  });
  const page = await ctx.newPage();
  await Deno.mkdir(`${OUT}/${d.folder}`, { recursive: true });
  for (const [name, caps] of Object.entries(CAPTIONS)) {
    const [title, sub] = caps[lang];
    const parts = d.stitch && name === "3-review"
      ? ["3-review-board", "3-review-card"]
      : [name];
    // Fit the screen(s) into the frame: full width, or smaller when stacked
    // pieces would run past the bottom.
    const sizes = await Promise.all(
      parts.map((n) => pngSize(`${RAW}/${tag}-${n}.png`)),
    );
    const gap = parts.length > 1 ? 16 : 0;
    const avail = d.viewport.height - d.top - 30;
    const ratio = sizes.reduce((sum, s) => sum + s.h / s.w, 0);
    const width = parts.length > 1
      ? Math.min(d.frameW, (avail - gap) / ratio)
      : d.frameW;
    const font = lang === "ja"
      ? '"Noto Serif CJK JP", serif'
      : "Marcellus, serif";
    const subFont = lang === "ja"
      ? '"Noto Sans CJK JP", sans-serif'
      : "Inter, sans-serif";
    const imgs = parts.map((n) =>
      `<img src="${ORIGIN}/_raw/${tag}-${n}.png" style="width:${width}px">`
    ).join(`<div style="height:${gap}px;background:#faf5eb"></div>`);
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${ORIGIN}/fonts.css">
<style>
  html,body{margin:0;width:${d.viewport.width}px;height:${d.viewport.height}px;overflow:hidden}
  body{background:radial-gradient(120% 70% at 50% 0%,#22407f 0%,#0d1a3a 55%,#070b16 100%);position:relative;font-family:${subFont}}
  .star{position:absolute;fill:#d19936;opacity:.1}
  .cap{position:absolute;left:0;right:0;top:${d.padTop}px;text-align:center;padding:0 24px}
  h1{margin:0;color:#fbf6ea;font-family:${font};font-weight:${
        lang === "ja" ? 600 : 400
      };font-size:${d.h1}px;line-height:1.2;text-wrap:balance;word-break:auto-phrase;letter-spacing:${
        lang === "ja" ? "0.04em" : "0.01em"
      }}
  p{margin:${
        Math.round(d.h1 * 0.38)
      }px 0 0;color:#e8b85a;font-size:${d.p}px;letter-spacing:.02em}
  .rule{width:${Math.round(d.h1 * 1.6)}px;height:2px;margin:${
        Math.round(d.h1 * 0.42)
      }px auto 0;background:linear-gradient(90deg,transparent,#d19936,transparent)}
  .frame{position:absolute;left:50%;top:${d.top}px;transform:translateX(-50%);border-radius:${d.radius}px;overflow:hidden;
    border:2px solid rgba(232,184,90,.75);box-shadow:0 24px 60px rgba(0,0,0,.55);background:#faf5eb;line-height:0}
  .frame img{display:block;height:auto}
</style></head><body>
<svg class="star" style="width:${d.viewport.width * 0.55}px;right:-${
        d.viewport.width * 0.18
      }px;top:-${
        d.viewport.width * 0.16
      }px" viewBox="0 0 100 100"><path d="${STAR}"/></svg>
<svg class="star" style="width:${d.viewport.width * 0.32}px;left:-${
        d.viewport.width * 0.12
      }px;top:${
        d.viewport.height * 0.06
      }px;opacity:.06" viewBox="0 0 100 100"><path d="${STAR}"/></svg>
<div class="cap"><h1>${title}</h1><div class="rule"></div><p>${sub}</p></div>
<div class="frame">${imgs}</div>
</body></html>`,
      { waitUntil: "networkidle" },
    );
    await page.evaluate(() => document.fonts.ready);
    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)
    );
    if (broken.length) throw new Error(`images did not load: ${broken}`);
    await sleep(page, 150);
    const file = `${OUT}/${d.folder}/${d.folder}_${lang}_${name}.png`;
    await page.screenshot({ path: file });
    console.log(`  ${file}`);
  }
  await ctx.close();
}

// ------------------------------------------------------------ Play graphics

const TITLES: Record<Lang, [string, string]> = {
  en: ["Shatranj", "The chess of the Abbasid court"],
  ja: ["シャトランジ", "アッバース朝の宮廷のチェス"],
};

/** Google Play's feature graphic (1024×500, per language) and icon (512). */
async function graphics() {
  const dir = `${OUT}/Play-graphics`;
  await Deno.mkdir(dir, { recursive: true });
  await Deno.copyFile(
    "app/ios/Sources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png",
    `${RAW}/icon.png`,
  );
  const icon = `${ORIGIN}/_raw/icon.png`;
  const ctx = await browser.newContext({
    viewport: { width: 512, height: 512 },
  });
  const page = await ctx.newPage();
  await page.setContent(
    `<!doctype html><body style="margin:0"><img src="${icon}" style="display:block;width:512px;height:512px">`,
    { waitUntil: "networkidle" },
  );
  await page.screenshot({ path: `${dir}/icon-512.png` });
  console.log(`  ${dir}/icon-512.png`);

  await page.setViewportSize({ width: 1024, height: 500 });
  for (const lang of ["en", "ja"] as const) {
    const [title, sub] = TITLES[lang];
    const font = lang === "ja"
      ? '"Noto Serif CJK JP", serif'
      : "Marcellus, serif";
    const subFont = lang === "ja"
      ? '"Noto Sans CJK JP", sans-serif'
      : "Inter, sans-serif";
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${ORIGIN}/fonts.css">
<style>
  html,body{margin:0;width:1024px;height:500px;overflow:hidden}
  body{background:radial-gradient(90% 120% at 30% 0%,#22407f 0%,#0d1a3a 55%,#070b16 100%);position:relative;
    display:flex;align-items:center;gap:56px;padding:0 0 0 120px;box-sizing:border-box}
  .star{position:absolute;fill:#d19936}
  img{width:220px;height:220px;border-radius:48px;box-shadow:0 18px 50px rgba(0,0,0,.55);border:2px solid rgba(232,184,90,.6)}
  h1{margin:0;color:#fbf6ea;font-family:${font};font-weight:${
        lang === "ja" ? 600 : 400
      };font-size:${lang === "ja" ? 64 : 76}px;line-height:1.1;letter-spacing:${
        lang === "ja" ? "0.06em" : "0.02em"
      }}
  .rule{width:96px;height:2px;margin:22px 0;background:linear-gradient(90deg,#d19936,transparent)}
  p{margin:0;color:#e8b85a;font-family:${subFont};font-size:26px;letter-spacing:.02em}
</style></head><body>
<svg class="star" style="width:520px;right:-140px;top:-170px;opacity:.1" viewBox="0 0 100 100"><path d="${STAR}"/></svg>
<svg class="star" style="width:260px;right:150px;bottom:-150px;opacity:.06" viewBox="0 0 100 100"><path d="${STAR}"/></svg>
<img src="${icon}">
<div><h1>${title}</h1><div class="rule"></div><p>${sub}</p></div>
</body></html>`,
      { waitUntil: "networkidle" },
    );
    await page.evaluate(() => document.fonts.ready);
    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)
    );
    if (broken.length) throw new Error(`images did not load: ${broken}`);
    const file = `${dir}/feature-graphic_${lang}.png`;
    await page.screenshot({ path: file });
    console.log(`  ${file}`);
  }
  await ctx.close();
}

// ------------------------------------------------------------ main

const devs = ONLY && GROUPS[ONLY]
  ? GROUPS[ONLY]
  : Object.keys(DEVICES) as Dev[];
for (const dev of devs) {
  for (const lang of ["en", "ja"] as const) {
    if (ONLY && !GROUPS[ONLY] && ONLY !== `${dev}-${lang}`) continue;
    console.log(`Capturing ${dev}-${lang}…`);
    await capture(dev, lang);
    await compose(dev, lang);
  }
}
if (!ONLY || ONLY === "android" || ONLY === "graphics") {
  console.log("Play graphics…");
  await graphics();
}
await browser.close();
await server.shutdown();
await Deno.remove(RAW, { recursive: true });
console.log(`Done: ${OUT}/`);
