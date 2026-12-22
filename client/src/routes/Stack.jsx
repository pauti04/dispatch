import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { formatDay, localToday } from "../lib/dates.js";
import { takeSharedStack } from "../lib/shared-stack.js";
import { checkStack, formatStack, longDate, MAX_TOOLS, parseStack } from "../lib/stack.js";

const EXAMPLE = `next@15.2.0
node 22
php 8.2
laravel 12.10.0
postgres 15.3
kubernetes 1.35`;

const count = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

function Item({ item, label }) {
  return (
    <article className="story">
      <p className="story-label">
        {label}
        {item.by && <span className="story-tone"> · by {longDate(item.by)}</span>}
        {item.after.length > 0 && <span className="story-tone"> · after {listed(item.after)}</span>}
      </p>
      <h3 className="story-title">{item.do}</h3>
      <div className="story-body">
        <p>{item.why.join(" ")}</p>
      </div>
      <div className="story-foot">
        {item.links.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="alt-source-link">
            {l.text}
          </a>
        ))}
      </div>
    </article>
  );
}

function Quiet({ title, children }) {
  return (
    <section className="mt-10">
      <h3 className="rail-head">{title}</h3>
      <ul className="mt-3 space-y-2 font-serif-body text-ink-dim">{children}</ul>
    </section>
  );
}

function Results({ result, checked, onCopy, copied }) {
  const { now, soon, fine, unknown, failed, compared } = result;
  const todo = now.length + soon.length;
  const answered = todo + fine.length;
  if (!answered && failed.length) {
    return (
      <section className="banner" role="status">
        <h2 className="banner-headline">The public records didn't answer.</h2>
        <p className="banner-deck">Nothing was checked. Try again in a minute.</p>
      </section>
    );
  }
  const headline = todo
    ? `${count(todo, "thing")} to do${now.length ? `, ${now.length === todo ? (todo === 1 ? "and it can't wait" : "and none can wait") : `${now.length} of them now`}` : ", none of them urgent"}.`
    : answered
      ? "Nothing needs your attention today."
      : "None of those could be checked.";
  return (
    <>
      <section className="banner" role="status">
        <h2 className="banner-headline">{headline}</h2>
        <p className="banner-deck">
          {count(answered, "tool")} checked against public records on {formatDay(localToday())}.
        </p>
        {answered > 0 && (
          <p className="mt-4 no-print">
            <button type="button" className="btn-ghost" onClick={onCopy}>
              {copied ? "Link copied" : "Copy a link to this check"}
            </button>
          </p>
        )}
      </section>

      {todo > 0 && (
        <div className="fold">
          {now.map((item) => <Item key={`${item.label}${item.version}`} item={item} label="Do now" />)}
          {soon.map((item) => <Item key={`${item.label}${item.version}`} item={item} label="Plan for it" />)}
        </div>
      )}

      {fine.length > 0 && (
        <Quiet title="No action needed">
          {fine.map((item) => (
            <li key={`${item.label}${item.version}`}>
              <strong className="text-ink">{item.label} {item.version}.</strong> {item.why.join(" ")}
            </li>
          ))}
        </Quiet>
      )}
      {(unknown.length > 0 || failed.length > 0 || checked.skipped.length > 0) && (
        <Quiet title="Not checked">
          {unknown.map((t) => (
            <li key={`${t.name}${t.version}`}>
              <strong className="text-ink">{t.name} {t.version}.</strong> {t.reason}
            </li>
          ))}
          {failed.map((t) => (
            <li key={`${t.name}${t.version}`}>
              <strong className="text-ink">{t.name} {t.version}.</strong> Its records didn't load. Try again in a minute.
            </li>
          ))}
          {checked.skipped.length > 0 && (
            <li>
              <strong className="text-ink">{checked.skipped.slice(0, 8).join(", ")}{checked.skipped.length > 8 && ", and more"}.</strong>{" "}
              No version number to go on.
            </li>
          )}
        </Quiet>
      )}

      <p className="mt-10 font-serif-body text-muted text-sm leading-relaxed">
        {compared.length > 0 &&
          `We compared the versions these say they support: ${compared.map((c) => `${c.label} with ${c.users.length > 4 ? `${c.users.length} others` : listed(c.users)}`).join("; ")}. `}
        {todo > 1 && `${compared.length ? "Anything else" : "Each tool"} was checked on its own, so make sure the new versions work together before you move. `}
        {checked.isRange && "This file gives version ranges, so each package was checked at the lowest version it allows; use the lockfile for what is installed. "}
        {checked.tools.length > MAX_TOOLS && `Only the first ${MAX_TOOLS} were checked. `}
        This covers the tools you list, not the packages they pull in. An issue may not affect the way you use a tool, and a
        clean result means nothing has been reported, not that nothing exists.
      </p>
    </>
  );
}

export default function Stack() {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(null);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const run = useRef(0);

  const check = async (input) => {
    setProblem("");
    setCopied(false);
    let parsed;
    try {
      parsed = parseStack(input);
    } catch {
      return setProblem("That looks like a JSON file, but it doesn't parse. Paste the whole file.");
    }
    if (!parsed.tools.length) return setProblem("Add at least one tool with its version, like “node 22”.");
    const id = ++run.current;
    setBusy(true);
    const found = await checkStack(parsed.tools);
    if (id !== run.current) return;
    setChecked(parsed);
    setResult(found);
    setBusy(false);
  };

  useEffect(() => {
    const openShared = () => {
      const shared = takeSharedStack();
      if (!shared) return;
      setText(shared.split(",").join("\n"));
      check(shared);
    };
    openShared();
    window.addEventListener("hashchange", openShared);
    return () => window.removeEventListener("hashchange", openShared);
  }, []);

  const openFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const content = await file.text();
    // A lockfile is too long to be worth showing; the list read from it is.
    let list = content;
    try {
      const { tools, isRange } = parseStack(content);
      if (tools.length && !isRange) list = formatStack(tools).split(",").join("\n");
    } catch {}
    setText(list);
    check(list);
  };

  const copyLink = async () => {
    const link = `${window.location.origin}/stack#${encodeURIComponent(formatStack(checked.tools))}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt("Copy this link:", link);
    }
  };

  return (
    <>
      <PageMeta
        title="The stack check"
        description="Paste the tools and versions you run. See which ones have known security issues or are about to lose support, the one thing to do about each, and which goes first."
      />
      <Masthead subscript="The stack check" />
      <main id="main" tabIndex={-1} className="max-w-5xl mx-auto px-6 pt-8 pb-12">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-display text-4xl md:text-5xl text-ink leading-tight mb-3">
            What do you run?
          </h2>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed mb-5">
            List your tools and versions, or paste a package.json or composer.json. You get one
            instruction for each tool that needs one, in an order that works, with the records behind it.
          </p>
          <form
            className="no-print"
            onSubmit={(e) => {
              e.preventDefault();
              check(text);
            }}
          >
            <label htmlFor="stack" className="eyebrow block mb-2">One tool per line</label>
            <textarea
              id="stack"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              spellCheck={false}
              autoCapitalize="off"
              placeholder={EXAMPLE}
              aria-describedby="stack-note"
              className="letter-textarea"
            />
            <div className="flex items-center gap-3 flex-wrap mt-3">
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Checking…" : "Check my stack"}
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={busy}
                onClick={() => {
                  setText(EXAMPLE);
                  check(EXAMPLE);
                }}
              >
                Try an example
              </button>
              <label className="btn-ghost cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
                Open a file
                <input type="file" accept=".json,.lock,.txt" onChange={openFile} className="sr-only" />
              </label>
            </div>
            {problem && <p role="alert" className="mt-3 font-serif-body text-spot">{problem}</p>}
            <p id="stack-note" className="mt-4 font-serif-body text-muted text-sm leading-relaxed">
              Your list isn't sent to Dispatch or stored. Your browser looks up each name and version on endoflife.date,
              OSV.dev, npm, PyPI and Packagist, so leave out private packages.
            </p>
          </form>
        </div>

        {result && !busy && <Results result={result} checked={checked} onCopy={copyLink} copied={copied} />}

        <hr className="rule-double mt-12 mb-4" />
        <p className="text-center font-serif-body text-muted text-sm">
          Support dates from <a href="https://endoflife.date" className="text-spot">endoflife.date</a>. Security records from{" "}
          <a href="https://osv.dev" className="text-spot">OSV.dev</a>, including the{" "}
          <a href="https://github.com/advisories" className="text-spot">GitHub Advisory Database</a>. For the news,{" "}
          <Link to="/today" className="text-spot">read the latest edition</Link>.
        </p>
      </main>
    </>
  );
}
