// Takes the screenshots for the README (PNG, in screenshots/) and /showcase (JPEG, in
// client/public/screenshots/).
//
//   cd client && npx vite preview --port 4173 --host 0.0.0.0
//   SCREENSHOT_BASE=http://<your-ip>:4173 APP_BASE=http://localhost:4173 node scripts/take-screenshots.js
//
// APP_BASE is the site as it looks with a backend, which it assumes on localhost.

import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const BASE = process.env.SCREENSHOT_BASE || "https://dispatch-six-rho.vercel.app";
const APP_BASE = process.env.APP_BASE || "http://localhost:4173";
const out = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const shots = [
  { name: "01-landing", path: "/" },
  { name: "02-landing-anatomy", path: "/", scrollTo: "text=Built like a newspaper" },
  { name: "03-demo-annotated", path: "/demo" },
  { name: "04-demo-callout", path: "/demo", scrollTo: "text=The Editor's Pick", site: false },
  { name: "05-try-onboarding", path: "/try", base: APP_BASE },
  { name: "06-manifesto", path: "/manifesto" },
  { name: "07-press-kit", path: "/press" },
  { name: "08-changelog", path: "/changelog" },
  { name: "09-landing-mobile", path: "/", viewport: PHONE },
  { name: "10-demo-mobile", path: "/demo", viewport: PHONE },
  { name: "11-archive", path: "/archive", site: false },
  { name: "00-showcase", path: "/showcase", site: false },
];

const browser = await chromium.launch();
await pool(shots, 4, async ({ name, path, base = BASE, viewport = DESKTOP, scrollTo, site = true }) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  try {
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 30_000 });
    if (scrollTo) {
      await page.locator(scrollTo).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 160));
    }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: out(`screenshots/${name}.png`) });
    if (site) await page.screenshot({ path: out(`client/public/screenshots/${name}.jpg`), type: "jpeg", quality: 72 });
    console.log(`✓ ${name}`);
  } catch (err) {
    console.log(`✗ ${name}  ${err.message.split("\n")[0]}`);
    process.exitCode = 1;
  } finally {
    await ctx.close();
  }
});
await browser.close();
