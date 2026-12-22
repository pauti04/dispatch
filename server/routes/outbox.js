// The local mailbox: every message the app would have emailed. Mounted only when MAIL_DIR is set.
import express, { Router } from "express";
import { readdirSync } from "node:fs";
import { MAIL_DIR } from "../email.js";

const router = Router();

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

router.get("/", (_req, res) => {
  let files = [];
  try {
    files = readdirSync(MAIL_DIR).filter((f) => f.endsWith(".html")).sort().reverse();
  } catch {} // no mail yet
  const rows = files.map((f) => {
    const [, at, to, subject] = f.match(/^(\d+) (\S+) (.*)\.html$/) || [null, "0", "", f];
    return `<li><a href="/api/outbox/${encodeURIComponent(f)}">${esc(subject)}</a><br><small>to ${esc(to)}, ${new Date(Number(at)).toLocaleString("en-US")}</small></li>`;
  });
  res.type("html").send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Local mailbox</title>
<style>body{font:18px/1.5 Georgia,serif;max-width:40rem;margin:3rem auto;padding:0 1.5rem;background:#fdfaf2;color:#1a1a1a}li{margin:1rem 0}a{color:#1a1a1a}small{color:#5a4a1a}</style>
<h1>Local mailbox</h1><p>Email Dispatch would have sent. Nothing left this machine.</p>${rows.length ? `<ul>${rows.join("")}</ul>` : "<p>No mail yet.</p>"}</html>`);
});

if (MAIL_DIR) router.use(express.static(MAIL_DIR, { index: false }));

export default router;
