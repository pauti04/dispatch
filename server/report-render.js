// Server-rendered HTML for /reports/:slug. Crawler-friendly, full content inline.

function esc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function paragraphsHTML(body) {
  return String(body || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => {
      const klass = i === 0 ? "lede-para" : "para";
      return `<p class="${klass}">${esc(p)}</p>`;
    })
    .join("\n");
}

export function renderReportPage({ report, appUrl, ogUrl }) {
  const dateStr = report.published_at
    ? new Date(report.published_at).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const title = `${report.title} — Dispatch Reports`;
  const description =
    report.subtitle || (report.body ? String(report.body).slice(0, 200) + "…" : "");

  return `<!doctype html>
<html lang="en"><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Dispatch" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${esc(ogUrl)}" />
<meta property="og:url" content="${esc(appUrl)}/reports/${esc(report.slug)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${esc(ogUrl)}" />
<link href="https://fonts.googleapis.com/css2?family=Libre+Caslon+Condensed:ital,wght@0,400..700;1,400..700&family=Libre+Franklin:wght@400..800&family=Manufacturing+Consent&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..700&display=swap" rel="stylesheet" />
<style>
  body{margin:0;background:#eeeae0;color:#1b1a17;font-family:'Newsreader',Georgia,serif;line-height:1.65;font-size:18px}
  a{color:inherit}
  .wrap{max-width:680px;margin:0 auto;padding:48px 24px 96px}
  .kicker{font-family:'Libre Franklin',Arial,sans-serif;font-size:12px;color:#5d584d;font-weight:600}
  .masthead{text-align:center;padding-bottom:24px;border-bottom:2px solid #aaa495}
  .masthead h1{font-family:'Libre Caslon Condensed',Georgia,serif;font-weight:700;font-size:64px;line-height:1.05;margin:8px 0 12px;letter-spacing:0.01em}
  .topic-tag{display:inline-block;padding:4px 12px;border:1px solid #8f1d14;color:#8f1d14;font-family:'Libre Franklin',Arial,sans-serif;font-size:12px;margin:36px auto 18px}
  .report-title{font-family:'Libre Caslon Condensed',Georgia,serif;font-weight:700;font-size:52px;line-height:1.08;color:#1b1a17;text-align:center;margin:0 0 16px;letter-spacing:-0.005em}
  .report-subtitle{font-family:'Newsreader',Georgia,serif;font-style:italic;font-size:22px;color:#3a3731;text-align:center;max-width:36rem;margin:0 auto 12px}
  .byline{text-align:center;font-family:'Libre Franklin',Arial,sans-serif;font-size:12px;color:#5d584d;margin-bottom:36px}
  .rule-heavy{border:none;border-top:2px solid #1b1a17;max-width:120px;margin:32px auto}
  .lede-para{font-family:'Newsreader',Georgia,serif;font-size:21px;line-height:1.55;color:#1b1a17;margin:0 0 24px}
  .lede-para::first-letter{font-family:'Libre Caslon Condensed',Georgia,serif;font-weight:700;float:left;font-size:3.4rem;line-height:0.85;padding:0.35rem 0.55rem 0 0;color:#8f1d14}
  .para{margin:0 0 24px;color:#3a3731}
  .pull-quote{text-align:center;margin:48px 0;padding:24px 16px;font-family:'Libre Caslon Condensed',Georgia,serif;font-weight:700;font-style:italic;font-size:30px;line-height:1.3;color:#1b1a17;border-top:1px solid #aaa495;border-bottom:1px solid #aaa495;max-width:540px;margin-left:auto;margin-right:auto}
  .colophon{text-align:center;color:#5d584d;font-size:13px;margin-top:64px;font-style:italic}
  .colophon a{color:#8f1d14;text-decoration:none}
</style>
</head><body>
<div class="wrap">
  <header class="masthead">
    <div class="kicker">Dispatch Reports · ${esc(dateStr)}</div>
    <h1>Dispatch</h1>
    <div class="kicker">A longer read</div>
  </header>

  <div style="text-align:center">
    ${report.topic ? `<span class="topic-tag">${esc(report.topic)}</span>` : ""}
  </div>
  <h2 class="report-title">${esc(report.title)}</h2>
  ${report.subtitle ? `<p class="report-subtitle">${esc(report.subtitle)}</p>` : ""}
  <p class="byline">By the editor</p>

  <hr class="rule-heavy" />

  ${paragraphsHTML(report.body)}

  ${report.pull_quote ? `<div class="pull-quote">"${esc(report.pull_quote)}"</div>` : ""}

  <div class="colophon">
    Synthesized from the past week of Dispatch · Tech editions.<br>
    <a href="${esc(appUrl)}/">Subscribe to the daily brief →</a>
  </div>
</div>
</body></html>`;
}
