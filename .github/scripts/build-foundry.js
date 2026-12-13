// Used by .github/workflows/sync-foundry.yml.
// Reads every issue labelled "foundry-save" (opened by the Giants' Foundry page, template foundry-save.yml),
// keeps the newest save per account and writes docs/data/foundry.json. Then closes the open ones with a comment.
// Only names in docs/data/players.js are accepted, and the data is checked field by field.
const fs = require('fs');

const FILE = 'docs/data/foundry.json';

function players() {
  const src = fs.readFileSync('docs/data/players.js', 'utf8');
  return [...src.matchAll(/^\s*"([^"]+)"/gm)].map(m => m[1]);
}

// The "Saved rewards" field of the issue form, as JSON (inside a ```json block).
function parse(body) {
  const part = (body || '').split(/^### /m).find(p => p.startsWith('Saved rewards'));
  if (!part) throw new Error('No "Saved rewards" field.');
  const text = part.slice(part.indexOf('\n') + 1).replace(/```(json)?/g, '').trim();
  return JSON.parse(text);
}

const str = (v, max) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error('Bad text field.'); return v.trim(); };

function clean(d, allowed) {
  const account = allowed.find(n => n.toLowerCase() === String(d.account || '').toLowerCase());
  if (!account) throw new Error(`"${d.account}" isn't in docs/data/players.js.`);
  if (!Array.isArray(d.owned) || d.owned.length > 60) throw new Error('Bad reward list.');
  const have = Number(d.have ?? 0);
  if (!(Number.isInteger(have) && have >= 0 && have <= 100_000_000)) throw new Error('Bad reputation.');
  if (isNaN(Date.parse(d.savedAt))) throw new Error('Bad date.');
  return { account, savedAt: new Date(d.savedAt).toISOString(), owned: [...new Set(d.owned.map(n => str(n, 80)))], have };
}

module.exports = async ({ github, context }) => {
  const { owner, repo } = context.repo;
  // The template's label is only added when it exists in the repository: create it and add it if needed.
  const issue = context.payload.issue;
  if (issue && /^\[Foundry\]/.test(issue.title) && !issue.labels.some(l => l.name === 'foundry-save')) {
    try { await github.rest.issues.createLabel({ owner, repo, name: 'foundry-save', color: 'aaaaaa', description: "Giants' Foundry rewards saved from the site" }); } catch {}
    await github.rest.issues.addLabels({ owner, repo, issue_number: issue.number, labels: ['foundry-save'] });
  }
  const issues = (await github.paginate(github.rest.issues.listForRepo, { owner, repo, labels: 'foundry-save', state: 'all', per_page: 100 }))
    .filter(i => !i.pull_request)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const allowed = players();
  const accounts = {}, results = [];
  for (const i of issues) {
    try {
      const d = clean(parse(i.body), allowed);
      const k = d.account.toLowerCase();
      if (!accounts[k] || accounts[k].savedAt <= d.savedAt) accounts[k] = { ...d, by: i.user?.login || '', issue: i.number };
      results.push({ i, ok: true, d });
    } catch (e) {
      results.push({ i, ok: false, error: e.message });
    }
  }

  const previous = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
  if (!previous || JSON.stringify(previous.accounts) !== JSON.stringify(accounts)) {
    fs.writeFileSync(FILE, JSON.stringify({ updatedAt: new Date().toISOString(), accounts }, null, 1) + '\n');
  }

  // Close what's handled, so the issue list stays clean.
  for (const r of results.filter(r => r.i.state === 'open')) {
    const body = r.ok
      ? `Saved the Giants' Foundry rewards of **${r.d.account}** (${r.d.owned.length} bought). The site shows them within a minute or two.`
      : `Couldn't save this: ${r.error} Open the Giants' Foundry page and press "Save to GitHub" again.`;
    await github.rest.issues.createComment({ owner, repo, issue_number: r.i.number, body });
    await github.rest.issues.update({ owner, repo, issue_number: r.i.number, state: 'closed', state_reason: r.ok ? 'completed' : 'not_planned' });
  }
};
