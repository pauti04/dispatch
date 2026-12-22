// Records screenshots/streaming.gif: choosing a role, then a brief being written live.
//
//   scripts/demo.sh                        in one terminal
//   node scripts/record-streaming-gif.js   in another; needs ffmpeg
//
// The wait for the model plays at four times its real speed.

import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const URL_ = process.env.CLIENT_URL || "http://localhost:5173";
const OUT = fileURLToPath(new URL("../screenshots/streaming.gif", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "dispatch-gif-"));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
await page.addInitScript(() => localStorage.setItem("dispatch.tour.done.v1", "1")); // no first-visit tour
await page.goto(`${URL_}/try`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);

const frames = [];
let speed = 1;
let recording = true;
const camera = (async () => {
  while (recording) {
    const at = Date.now();
    const path = join(dir, `${String(frames.length).padStart(4, "0")}.png`);
    await page.screenshot({ path });
    frames.push({ path, at, speed });
    await new Promise((r) => setTimeout(r, 120 * speed));
  }
})();

const next = page.getByRole("button", { name: /^Next/ });
await page.waitForTimeout(700);
await page.getByRole("button", { name: /Software Engineer/ }).click();
await page.waitForTimeout(500);
await next.click();
await page.waitForTimeout(700);
await next.click();
await page.waitForTimeout(900);
await page.getByRole("button", { name: /Show me today's brief/ }).click();
speed = 4;
await page.getByText("Get this every morning").waitFor({ timeout: 60_000 });
speed = 1;
await page.waitForTimeout(3500);
recording = false;
await camera;
await browser.close();

const list = frames.map(({ path, at, speed }, i) => {
  const until = frames[i + 1]?.at ?? at + 1500;
  return `file '${path}'\nduration ${((until - at) / 1000 / speed).toFixed(3)}`;
});
writeFileSync(join(dir, "list.txt"), list.join("\n"));
execFileSync("ffmpeg", [
  "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
  "-vf", "fps=8,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
  OUT,
]);
console.log(`${OUT}: ${frames.length} frames, ${(statSync(OUT).size / 1024).toFixed(0)} KB`);
