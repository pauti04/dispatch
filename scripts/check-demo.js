// Walks the running demo the way a visitor would, with the real model: compose a brief, sign up,
// write a personal edition, save, search, share, read mail, open the admin page, delete the account.
//
//   scripts/demo.sh                   in one terminal
//   node scripts/check-demo.js        in another; takes about a minute and a half
//
// Set SHOTS=<folder> to keep a screenshot of each step.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const URL = process.env.URL || "http://localhost:5173";
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: URL });
// Chrome's own share sheet can't be driven from here, so test the copy-link path instead.
await context.addInitScript(() => delete Navigator.prototype.share);
const page = await context.newPage();
page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "friend@dispatch.test" : undefined));

const problems = [];
page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
page.on("response", (r) => r.status() >= 500 && problems.push(`${r.status()} from ${r.url()}`));

let n = 0;
async function step(name, run) {
  const started = Date.now();
  try {
    const note = await run();
    console.log(`✓ ${name.padEnd(46)} ${((Date.now() - started) / 1000).toFixed(1)}s  ${note || ""}`);
  } catch (err) {
    problems.push(name);
    console.log(`✗ ${name.padEnd(46)} ${err.message.split("\n")[0]}`);
  }
  n++;
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${String(n).padStart(2, "0")}.png`) });
}
const go = (path) => page.goto(URL + path, { waitUntil: "networkidle" });
const see = (text, timeout = 10_000) => page.getByText(text).first().waitFor({ timeout });

async function signIn(email, path = "/signup") {
  await go(path);
  await page.getByPlaceholder("you@domain.com").fill(email);
  await page.getByRole("button", { name: /link/i }).click();
  await page.locator('a[href*="/verify?token="]').click();
  await page.waitForURL(/\/account/);
}

const reader = `reader-${Date.now()}@dispatch.test`;
let story;

await step("Today's public edition loads", async () => {
  await go("/today");
  return page.locator(".banner-headline").innerText();
});

await step("The RSS feed is a feed", async () => {
  const feed = await (await page.request.get(`${URL}/feed.xml`)).text();
  if (!feed.includes("<rss")) throw new Error("not RSS");
  return `${feed.match(/<item>/g).length} items`;
});

await step("A visitor composes a brief for their role", async () => {
  await go("/try");
  await page.getByRole("button", { name: /Data Engineer/ }).click();
  for (let i = 0; i < 5 && !(await page.getByRole("button", { name: /Show me today's brief/ }).isVisible()); i++) {
    await page.getByRole("button", { name: /next|continue/i }).click();
  }
  const asked = Date.now();
  await page.getByRole("button", { name: /Show me today's brief/ }).click();
  await see("Get this every morning", 60_000);
  return `${await page.locator("article").count()} stories, ${((Date.now() - asked) / 1000).toFixed(1)}s to compose`;
});

await step("They sign up with a magic link", () => signIn(reader));

await step("Their own edition is written on the spot", async () => {
  await page.getByRole("button", { name: "Read today's edition now" }).click();
  await page.waitForURL(/\/edition\//, { timeout: 90_000 });
  await page.locator("article").first().waitFor();
  story = await page.locator("article h3").first().innerText();
  const scrolled = await page.evaluate(() => window.scrollY);
  if (scrolled) throw new Error(`opened ${scrolled}px down the page`);
  return `${await page.locator("article").count()} stories`;
});

await step("Listening falls back to the browser's voice", async () => {
  await page.getByRole("button", { name: "Listen" }).click();
  await Promise.race([
    page.getByRole("button", { name: "Read aloud" }).waitFor({ timeout: 45_000 }),
    page.waitForFunction(() => document.querySelector("audio")?.readyState > 0, null, { timeout: 45_000 }),
  ]);
});
// The missing audio is expected when the key has no speech model.
const audio = problems.findIndex((p) => p.includes("audio.mp3"));
if (audio !== -1) problems.splice(audio, 1);

await step("A story can be saved", async () => {
  await page.getByRole("button", { name: "Save story" }).first().click();
  await page.getByRole("button", { name: "Remove bookmark" }).first().waitFor();
  await go("/saved");
  await page.locator(".saved-card").first().waitFor();
});

await step("Search finds it", async () => {
  const word = story.split(/\W+/).sort((a, b) => b.length - a.length)[0];
  await go(`/search?q=${encodeURIComponent(word)}`);
  await page.locator(".search-result").first().waitFor();
  return `"${word}"`;
});

await step("The archive lists the edition", async () => {
  await go("/archive");
  await see("Every edition written for you.");
  await page.locator(".archive-card").first().click();
  await page.waitForURL(/\/edition\//);
});

await step("A shared link opens without an account", async () => {
  await page.getByRole("button", { name: "Share edition" }).click();
  await see(/Link copied/);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(link, { waitUntil: "networkidle" });
  if (!stranger.url().includes("/edition/")) await stranger.locator('a[href*="/edition/"]').first().click();
  await stranger.locator("article").first().waitFor();
});

await step("A test edition lands in the mailbox", async () => {
  await go("/account");
  await page.getByRole("button", { name: "Send me a test edition now" }).click();
  await page.getByRole("link", { name: "Open the local mailbox" }).waitFor({ timeout: 90_000 });
  await go("/api/outbox");
  await page.locator("li a").first().click();
  await see("Dispatch");
});

await step("The email's unsubscribe link works", async () => {
  const link = await page.locator('a[href*="/unsubscribe"]').first().getAttribute("href");
  await page.goto(link, { waitUntil: "networkidle" });
  await see("You're unsubscribed");
});

await step("The stack check answers", async () => {
  await go("/stack");
  await page.getByRole("button", { name: "Try an example" }).click();
  await see(/to do|Nothing needs your attention/, 30_000);
  if (await page.getByText("records didn't load").count()) throw new Error("some records didn't load");
  return page.locator(".banner-headline").innerText();
});

await step("The other pages load", async () => {
  const pages = ["/discover", "/streak", "/referrals", "/early", "/beats", "/reports"];
  for (const path of pages) {
    const res = await go(path);
    if (!res.ok()) throw new Error(`${path} returned ${res.status()}`);
    const body = await page.locator("body").innerText();
    if (/couldn't load|went wrong|page not found/i.test(body)) throw new Error(`${path} shows an error`);
    if (body.length < 100) throw new Error(`${path} is nearly empty`);
  }
  return `${pages.length} pages`;
});

await step("The admin page has scores and usage", async () => {
  await context.clearCookies();
  await signIn("editor@dispatch.test", "/login");
  await go("/admin");
  await page.getByRole("tab", { name: "Brief scores" }).click();
  await page.waitForTimeout(1000);
  await page.getByText("Couldn't load").waitFor({ state: "detached", timeout: 1000 });
});

await step("An account can be deleted", async () => {
  await context.clearCookies();
  await signIn(reader, "/login");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForURL(`${URL}/`);
});

await browser.close();
if (problems.length) {
  console.log(`\nProblems:\n${problems.map((p) => `  ${p}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("\nReady to show.");
}
