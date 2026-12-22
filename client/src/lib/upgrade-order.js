// Works out which upgrades fit together, and which has to go first, from the versions of each other
// that tools say they support. Each tool arrives with what it needs of the others as it is (`here`),
// after the step it is told to take (`next`), and at the version it should end up on (`there`).
// `goal` is that version, or null if it can stay where it is (`at`).

import { satisfies } from "./versions.js";

const STEPS = ["here", "next", "there"];

/**
 * Settles one tool at a time, after the tools that depend on it. It may change where a tool is
 * going, and adds `notes`, `after` (what has to move first), `forced` (a move only another tool asks
 * for), `waits` (it can't move yet), and `stuck` or `outgrown` (no version fits, or this is the tool
 * in the way). Returns what was compared with what.
 */
export async function arrange(all, { lines, needsAt }) {
  const compared = [];
  const settled = new Set();

  async function settle(tool) {
    if (settled.has(tool)) return;
    settled.add(tool);
    const need = (user, step) => tool.ids.map((id) => user[step][id]).find(Boolean);
    const users = all.filter((u) => u !== tool && STEPS.some((step) => need(u, step)));
    if (!users.length) return;
    for (const user of users) await settle(user);
    compared.push({ label: tool.label, users: users.map((u) => u.label) });

    const accepts = (user, step, version) => !need(user, step) || satisfies(version, need(user, step).range);
    // A pair that doesn't fit today can't be broken by this move, only mended by one of the two.
    const mendsItself = (user) => user.goal && !accepts(user, "here", tool.at);
    const misfit = (user, version) => STEPS.find((step) => !accepts(user, step, version) && !(step === "here" && mendsItself(user)));
    const says = (user, step) => `${tool.label} ${need(user, step).says}`;
    const nameAt = (user, step) => ({ here: user.name, next: user.nextName, there: user.goalName })[step] || user.name;

    const waiting = users.filter((u) => misfit(u, tool.at));
    if (!waiting.length && (!tool.goal || !users.some((u) => misfit(u, tool.goal)))) return;

    // A tool can go ahead of this one if its own step works with the version this one has now.
    const canLead = (u, version) =>
      u.goal && !u.waits && !u.stuck && accepts(u, "next", tool.at) && accepts(u, "there", version) && (accepts(u, "next", version) || accepts(u, "there", tool.at));
    const wanted = tool.goal && { name: tool.goalName, version: tool.goal };
    const options = [...(wanted ? [wanted] : []), ...lines(tool)];
    const find = (test) => options.find((o) => users.every((u) => test(u, o.version)));
    // Best is a version everything accepts before and after its own move. Next, one that works once
    // the tools holding it back have moved. Failing both, a first step that lets some of them move.
    const choice =
      find((u, version) => !misfit(u, version)) ||
      find((u, version) => !misfit(u, version) || canLead(u, version)) ||
      options.find((o) => users.every((u) => misfit(u, o.version) !== "here") && waiting.some((u) => !accepts(u, "next", tool.at) && accepts(u, "next", o.version)));

    for (const u of waiting) {
      const step = misfit(u, tool.at);
      if (!u.goal) continue;
      const ready = choice && accepts(u, step, choice.version);
      u.notes.push(`${nameAt(u, step)} needs ${says(u, step)}, so ${ready ? `move ${tool.label} first` : `it has to wait for a later ${tool.label}`}.`);
      if (step !== "there") u.after.push(tool.label);
      if (step !== "there" && !ready) u.waits = true;
    }
    if (!choice) {
      if (!wanted) return;
      tool.stuck = true;
      for (const u of users.filter((x) => !accepts(x, "here", tool.goal))) {
        tool.notes.push(`${u.label} ${u.name} supports ${says(u, "here")}, so ${u.waits || u.stuck ? "the two have to move together" : `${u.label} has to move first`}.`);
        if (u.goal) continue;
        u.outgrown = true;
        u.notes.push(`It supports ${says(u, "here")}, and nothing newer.`);
        tool.after.push(u.label);
      }
      return;
    }

    const leaders = users.filter((u) => misfit(u, choice.version) && canLead(u, choice.version));
    for (const u of leaders) {
      tool.notes.push(`${u.label} ${u.name} supports ${says(u, "here")}, so move ${u.label} to ${accepts(u, "next", choice.version) ? u.nextName : u.goalName} first.`);
      tool.after.push(u.label);
    }
    if (!wanted) {
      const step = misfit(waiting[0], tool.at);
      tool.notes.push(`${waiting[0].label} ${nameAt(waiting[0], step)} needs ${says(waiting[0], step)}.`);
      tool.forced = true;
    } else if (choice.name !== wanted.name) {
      const stopper = users.find((u) => !leaders.includes(u) && misfit(u, wanted.version));
      const step = stopper && misfit(stopper, wanted.version);
      if (stopper) tool.notes.push(`${stopper.label} ${nameAt(stopper, step)} supports ${says(stopper, step)}, so ${wanted.name} has to wait.`);
    }
    if (users.some((u) => u.waits)) tool.notes.push("That is a first step. Check again after it for the next one.");

    if (choice.release) tool.successor = choice.release;
    tool.goalName = choice.name;
    tool.goal = choice.version;
    tool.there = await needsAt(tool, choice.version);
    if (tool.immediate) Object.assign(tool, { next: tool.there, nextName: tool.goalName });
  }

  for (const tool of all) await settle(tool);
  return compared;
}
