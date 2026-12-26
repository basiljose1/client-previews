// Rebuilds assets/wall.webp, assets/wall-small.webp and assets/concepts.json from demos/*/preview.jpg.
// Optional: index.html loads any concept missing from these files on its own, so run this only now and then.
// Needs playwright. Usage, from the repo root: node _tools/build-wall.mjs
import { createRequire } from "node:module";
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const require = createRequire(join(process.env.NODE_PATH || join(process.cwd(), "node_modules"), "x.js"));
const { chromium } = require("playwright");

const COLS = 13;
const slugs = readdirSync("demos").filter(d => existsSync(`demos/${d}/preview.jpg`) && existsSync(`demos/${d}/index.html`)).sort();
const items = slugs.map(slug => ({
  slug,
  title: (readFileSync(`demos/${slug}/index.html`, "utf8").match(/<title>([^<]*)/)?.[1] || slug).trim(),
  src: `data:image/jpeg;base64,${readFileSync(`demos/${slug}/preview.jpg`).toString("base64")}`,
}));

const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", m => console.log(m.text()));
const out = await page.evaluate(async ({ items, COLS }) => {
  const text = html => new DOMParser().parseFromString(html, "text/html").documentElement.textContent;
  // One at a time: decoding every preview at once fails at random.
  const loaded = [];
  for (const item of items) {
    const img = new Image();
    img.src = item.src;
    // A preview that is not a real image is left out; the page falls back to that concept's live frame.
    try { await img.decode(); } catch { console.log(`skipped ${item.slug}`); continue; }
    const c = Object.assign(document.createElement("canvas"), { width: 24, height: 14 });
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, 24, 14);
    const px = g.getImageData(0, 0, 24, 14).data;
    // The ground colour of the page: the most common colour, not the average, which turns to grey.
    const bins = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const k = [px[i] >> 5, px[i + 1] >> 5, px[i + 2] >> 5].join();
      const b = bins.get(k) || [0, 0, 0, 0];
      bins.set(k, [b[0] + 1, b[1] + px[i], b[2] + px[i + 1], b[3] + px[i + 2]]);
    }
    const [n, r, gr, bl] = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
    const [R, G, B] = [r / n / 255, gr / n / 255, bl / n / 255];
    const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
    const hue = !d ? 0 : max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    const light = (max + min) / 2;
    // Pale pages, then colours around the wheel, then near-black ones: the order the wall is hung in.
    const group = light > 0.72 ? 0 : light < 0.13 ? 2 : 1;
    loaded.push({ slug: item.slug, title: text(item.title), img, key: group === 1 ? 10 + ((hue + 5.5) % 6) : group * 10 + (group ? 10 : 0) + (1 - light) });
  }
  loaded.sort((a, b) => a.key - b.key);
  const rows = Math.ceil(loaded.length / COLS);
  // The first 24 rows are the "concept by" strip, which only draws a line across a tile this small.
  const draw = (w, h, q) => {
    const c = Object.assign(document.createElement("canvas"), { width: COLS * w, height: rows * h });
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    loaded.forEach(({ img }, i) => g.drawImage(img, 0, 24, img.width, img.height - 24, (i % COLS) * w, Math.floor(i / COLS) * h, w, h));
    return c.toDataURL("image/webp", q).split(",")[1];
  };
  return { large: draw(216, 120, 0.72), small: draw(126, 70, 0.7), rows, concepts: loaded.map(({ slug, title }) => [slug, title]) };
}, { items, COLS });
await browser.close();

mkdirSync("assets", { recursive: true });
writeFileSync("assets/wall.webp", Buffer.from(out.large, "base64"));
writeFileSync("assets/wall-small.webp", Buffer.from(out.small, "base64"));
writeFileSync("assets/concepts.json", JSON.stringify({ cols: COLS, rows: out.rows, concepts: out.concepts }).replace(/\],\[/g, "],\n["));
console.log(`${out.concepts.length} concepts, ${COLS} x ${out.rows}`);
