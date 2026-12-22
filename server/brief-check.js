// Mechanical checks on a generated brief: the voice rules the prompt sets.

export const BANNED_PHRASES = [
  "revolutionary", "game-changing", "unprecedented", "stunning", "incredible", "amazing",
  "seamless", "best-in-class", "transformative", "cutting-edge", "groundbreaking",
  "leverage", "synergy", "next-generation", "enhance your employability", "boost your career",
  "stay ahead of the curve", "future-proof your skills", "won't be the last", "all eyes on",
  "watch this space", "the rise of", "the death of", "everything you need to know",
  "thrilled to share", "humbled to announce", "in today's fast-paced world",
];

const BANNED = new RegExp(`\\b(${BANNED_PHRASES.join("|")})\\b`, "i");
const EMOJI = /\p{Extended_Pictographic}/u;

/**
 * Returns a list of rule violations; empty means the brief passes. `sources` are the comments and
 * descriptions the model saw, and `instructions` is the part of the prompt with the style examples.
 */
export function checkBrief(brief, sources = [], instructions = "") {
  const problems = [];
  const stories = (brief.sections || []).flatMap((s) => s.stories || []);

  if (!brief.editor_pick) problems.push("editor_pick is missing or is not the ref of a selected story");

  const written = [
    ["headline", brief.headline],
    ["email_subject", brief.email_subject],
    ["editor_note", brief.editor_note],
    ["pull_quote", brief.pull_quote],
    ["take", brief.take],
    ...stories.flatMap((st) => [
      [`${st.ref} tldr`, st.tldr],
      [`${st.ref} why_it_matters`, st.why_it_matters],
      [`${st.ref} action`, st.action],
    ]),
  ];
  const examples = phrases(instructions);
  for (const [field, value] of written) {
    const text = String(value || "");
    if (copies(text, examples)) problems.push(`${field} copies a style example; write a line about today's stories`);
    if (text.includes("!")) problems.push(`${field} contains an exclamation mark`);
    if (EMOJI.test(text)) problems.push(`${field} contains an emoji`);
    const banned = text.match(BANNED);
    if (banned) problems.push(`${field} uses the banned phrase "${banned[1]}"`);
  }
  if (isLifted(brief.pull_quote, sources)) {
    problems.push("pull_quote is lifted from a comment or a story's own description; write your own line");
  }
  return problems;
}

/** Removes the optional lines that aren't the editor's own: copies of a style example or a source. */
export function dropCopiedLines(brief, sources, instructions) {
  const examples = phrases(instructions);
  if (isLifted(brief.pull_quote, sources)) delete brief.pull_quote;
  for (const field of ["pull_quote", "take"]) if (copies(brief[field], examples)) delete brief[field];
  for (const story of brief.sections.flatMap((s) => s.stories || [])) {
    if (copies(story.why_it_matters, examples)) delete story.why_it_matters;
  }
}

const words = (s) => String(s || "").toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}']+/gu) || [];

const isLifted = (quote, sources) => sources.some((s) => overlap(quote, s) >= 0.9);

const PHRASE_WORDS = 6;

/** Every run of six consecutive words. */
function phrases(text) {
  const w = words(text);
  return new Set(w.slice(PHRASE_WORDS - 1).map((_, i) => w.slice(i, i + PHRASE_WORDS).join(" ")));
}

const copies = (text, examples) => [...phrases(text)].some((p) => examples.has(p));

/** Share of the quote's words that also appear in the source. */
function overlap(quote, source) {
  const quoted = words(quote);
  const said = new Set(words(source));
  return quoted.length ? quoted.filter((w) => said.has(w)).length / quoted.length : 0;
}

/**
 * True when the quote really is that person's comment. The model may tidy typos, so allow a
 * little drift, but a quote attributed to a named user has to come from what they wrote.
 */
export function isRealComment({ text, author }, comments) {
  const source = (comments || []).find((c) => c.startsWith(`[${author}] `));
  return source ? overlap(text, source) >= 0.9 : false;
}
