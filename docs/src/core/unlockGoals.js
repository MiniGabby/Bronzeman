// Unlock goals: items nobody in the group has unlocked yet, ranked by how many methods they hold back.
// One unlock opens GE buying for all six of us, so these are the best "first ones" to go and get.
import METHODS from "../../data/methods/index.js";
import GUIDES from "../../data/skill-guides.js";
import { REQS, GATES, MATERIALS } from "../../data/unlock-tips.js";
import { tipFor } from "./unlockTips.js";
import * as unlocks from "./unlocks.js";
import * as group from "./players.js";

const reqsByName = Object.fromEntries(Object.entries(REQS).map(([k, v]) => [k.toLowerCase(), v]));
const gatesByName = Object.fromEntries(Object.entries(GATES).map(([k, v]) => [k.toLowerCase(), v]));
const materialsByName = Object.fromEntries(Object.entries(MATERIALS).map(([k, v]) => [k.toLowerCase(), v]));
// Does the player have one of a gate's quests or diaries? Unknown (no WikiSync data) counts as no.
const passes = (p, gate) => gate.any.some(x => {
  const [kind, name] = [x.slice(0, x.indexOf(":")), x.slice(x.indexOf(":") + 1)];
  return kind === "quest" ? group.questDone(p, name) === true : group.diaryDone(p, name) === true;
});

/**
 * Skill levels needed to get one, or null when unknown. Unfinished potions use their herb.
 * Skills that only serve to gather a material are left out once that material is unlocked.
 */
export function reqsFor(name) {
  const key = String(name).toLowerCase();
  if (reqsByName[key]) {
    const skip = new Set(Object.entries(materialsByName[key] || {}).filter(([m]) => unlocks.hasName(m)).flatMap(([, skills]) => skills));
    return Object.fromEntries(Object.entries(reqsByName[key]).filter(([s]) => !skip.has(s)));
  }
  const unf = key.match(/^(.+) potion \(unf\)$/);
  if (unf) return reqsByName[unf[1]] || null;
  return null;
}

/** Route steps (skill, level range) that recommend a method. */
function routeSteps(methodId) {
  const out = [];
  for (const [skill, g] of Object.entries(GUIDES)) {
    for (const r of g.routes || [{ route: g.route }]) for (const st of r.route || []) if (st.method === methodId) out.push({ skill, from: st.from, to: st.to });
  }
  return out;
}

/**
 * [{ name, id, methods: [method], steps: n, tip, reqs, who: [{ p, gap, need }] }], most useful first.
 * who is sorted closest first; gap 0 = can get it now.
 */
export function goals() {
  if (!unlocks.loaded()) return null;
  const byItem = new Map();
  for (const m of METHODS) {
    for (const x of unlocks.lockedInputs(m) || []) {
      const k = x.name;
      if (!byItem.has(k)) byItem.set(k, { name: k, id: x.id, methods: [], steps: 0 });
      const e = byItem.get(k);
      e.methods.push(m);
      e.steps += routeSteps(m.id).length;
    }
  }
  const list = [...byItem.values()].map(e => {
    const reqs = reqsFor(e.name);
    const gate = gatesByName[e.name.toLowerCase()] || null;
    const who = reqs && group.loaded() ? group.all().filter(p => p.skills).map(p => {
      const need = Object.entries(reqs).filter(([s, l]) => group.level(p, s) < l).map(([s, l]) => ({ s, have: group.level(p, s), l }));
      // A missing quest or diary counts as "not now": a gap of 1, with a text instead of levels.
      const blocked = gate && !passes(p, gate);
      if (blocked) need.push({ text: gate.label });
      return { p, gap: Math.max(blocked ? 1 : 0, ...need.filter(n => !n.text).map(n => n.l - n.have)), need };
    }).sort((a, b) => a.gap - b.gap) : [];
    return { ...e, tip: tipFor(e.name), reqs, gate, who };
  });
  // Most methods first, then route steps, then the easiest to get.
  return list.sort((a, b) => (b.methods.length - a.methods.length) || (b.steps - a.steps) || ((a.who[0]?.gap ?? 99) - (b.who[0]?.gap ?? 99)));
}
