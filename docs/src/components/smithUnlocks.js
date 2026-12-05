// Smithing training page: items the group could smith or smelt (someone has the level), but that nobody
// has unlocked yet. Making one unlocks it on the GE for the whole group.
// The item list comes from data/smithing-items.js (the wiki's Smithing level up table); only items the
// GE trades are listed, because untradeable items can't be unlocked. Items are hidden when one of their
// materials isn't unlocked and the group can't smith it either (godsword shards, noxious parts and so on).
import ITEMS from "../../data/smithing-items.js";
import * as prices from "../core/prices.js";
import * as unlocks from "../core/unlocks.js";
import * as group from "../core/players.js";
import { esc, gp } from "../core/format.js";

const wiki = name => `https://oldschool.runescape.wiki/w/${encodeURIComponent(name.replace(/ /g, "_"))}`;

export function createSmithUnlocks() {
  const el = document.createElement("section");
  el.className = "section smithunlocks";
  // The section is redrawn on every price refresh; remember whether the list was opened or closed.
  // null = not touched yet: open when the list is short.
  let open = null;
  el.addEventListener("toggle", e => { if (e.target.matches(".smithlist")) open = e.target.open; }, true);

  function update() {
    if (!prices.ready() || !unlocks.loaded() || !group.loaded()) {
      el.innerHTML = `<h2 class="pagetitle small">Not unlocked yet, but you can make it</h2><p class="muted">Loading…</p>`;
      return;
    }
    const players = group.all().filter(p => p.skills);
    const top = Math.max(0, ...players.map(p => group.level(p, "Smithing")));
    const smithable = new Map(ITEMS.map(it => [it.name.toLowerCase(), it]));
    // Can the group get this material? Unlocked on the GE, or someone can smith or smelt it.
    // Anything else (an untradeable drop like a noxious point, or a godsword shard nobody has had) can't be got.
    const canGet = mat => {
      const own = smithable.get(mat.toLowerCase());
      if (own && own.level <= top) return true;
      return unlocks.hasName(mat) === true;
    };
    // Materials worth naming: everything except bars and other things you smith yourself.
    const extras = it => (it.mats || []).filter(m => !smithable.has(m.toLowerCase()));
    const rows = [];
    for (const it of ITEMS) {
      const id = prices.idOf(it.name);
      if (id == null || unlocks.has(id) !== false) continue;   // untradeable, or already unlocked
      if (!(it.mats || []).every(canGet)) continue;              // needs a material nobody has unlocked
      const who = players.filter(p => group.level(p, "Smithing") >= it.level).map(p => {
        const q = it.req ? group.questDone(p, it.req) : true;
        return { p, q };
      }).filter(w => w.q !== false);
      if (!who.length) continue;
      rows.push({ it, id, who, price: prices.item(id).high });
    }
    rows.sort((a, b) => b.it.level - a.it.level || a.it.name.localeCompare(b.it.name));

    el.innerHTML = `
      <div class="sechead"><h2 class="pagetitle small">Not unlocked yet, but you can make it</h2></div>
      <p class="lead">${rows.length
        ? `${rows.length} items that someone in the group has the Smithing level for, but nobody has unlocked yet. Smith or smelt one and everyone can buy them on the GE.`
        : "Everything the group has the Smithing level for is already unlocked."}</p>
      ${rows.length ? `<details class="smithlist"${(open ?? rows.length <= 20) ? " open" : ""}><summary>Show the ${rows.length} items</summary>
      <div class="board"><table>
        <thead><tr><th>Item</th><th class="r">Level</th><th>Also needs</th><th>Who can make it</th><th class="r">GE price</th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <td><a href="${wiki(r.it.name)}" target="_blank" rel="noopener">${esc(r.it.name)}</a>${r.it.how === "Smelt" ? ` <span class="muted">(smelt)</span>` : ""}</td>
          <td class="r num">${r.it.level}</td>
          <td class="wrapcell">${[r.it.req, extras(r.it).join(", ")].filter(Boolean).map(esc).join("; ") || `<span class="muted">–</span>`}</td>
          <td><div class="chips">${r.who.map(w => w.q === null
            ? `<span class="chip maybe" title="Not known yet if ${esc(w.p.name)} has done ${esc(r.it.req)}">${esc(w.p.name)} ?</span>`
            : `<span class="chip yes">${esc(w.p.name)}</span>`).join("")}</div></td>
          <td class="r num">${r.price ? gp(r.price) : "–"}</td>
        </tr>`).join("")}</tbody>
      </table></div></details>` : ""}
      <p class="fine">From the wiki's <a href="https://oldschool.runescape.wiki/w/Smithing/Level_up_table" target="_blank" rel="noopener">Smithing level up table</a>. Only items the GE trades are listed, and only when every material is unlocked or can be smithed. Someone is left out when they're known not to have done the quest an item needs; "?" means it isn't known yet.</p>`;
  }

  return { el, update };
}
