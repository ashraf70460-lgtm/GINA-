// Weekly guideline watch: looks for a newer GINA Strategy Report on ginasthma.org.
// If one is found it records it in version.json (the app then shows a banner) and tells the workflow to open a review issue.
// It never changes clinical content: that is updated only after clinician review.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const year = new Date().getUTCFullYear();
const PAGES = ['https://ginasthma.org/', 'https://ginasthma.org/reports/', `https://ginasthma.org/${year}-gina-strategy-report/`, `https://ginasthma.org/${year + 1}-gina-strategy-report/`];
const v = JSON.parse(readFileSync('version.json', 'utf8'));
const known = v.latestKnownGuideline || { year: v.guideline.year };

const found = [];
for (const url of PAGES) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'gina-asthma-app-guideline-watch (github actions)' }, redirect: 'follow' });
    if (!r.ok) { console.log(`${url}: HTTP ${r.status}`); continue; }
    const html = await r.text();
    // PDF links such as .../GINA-2027-Strategy-Report-....pdf
    for (const m of html.matchAll(/href="([^"]*GINA[^"]*?(?:Strategy|Report|Main)[^"]*?\.pdf)"/gi)) {
      const href = m[1], file = decodeURIComponent(href.split('/').pop());
      const ym = file.match(/GINA[-_ ]*(20\d\d)/i) || file.match(/(20\d\d)[-_ ]*GINA/i);
      if (ym) found.push({ year: Number(ym[1]), url: href.startsWith('http') ? href : new URL(href, url).href });
    }
    // Titles such as "2027 GINA Strategy Report" or "GINA 2027 Strategy Report"
    for (const m of html.matchAll(/(20\d\d)\s+GINA\s+(?:Strategy\s+)?Report|GINA\s+(20\d\d)\s+(?:Strategy\s+)?Report/gi)) found.push({ year: Number(m[1] || m[2]), url });
  } catch (e) { console.log(`${url}: ${e.message}`); }
}

found.sort((a, b) => a.year - b.year);
const best = found[found.length - 1];
console.log('known', known, 'best found', best);
const out = process.env.GITHUB_OUTPUT;
if (best && best.year > known.year && best.year <= year + 1) {
  v.latestKnownGuideline = { year: best.year, version: null, title: `GINA ${best.year} Strategy Report`, url: best.url, detectedAt: new Date().toISOString() };
  v.guidelineCheckedAt = new Date().toISOString();
  writeFileSync('version.json', JSON.stringify(v, null, 2) + '\n');
  if (out) appendFileSync(out, `found=true\ntitle=${v.latestKnownGuideline.title}\nurl=${best.url}\n`);
  console.log('NEW GUIDELINE DETECTED:', v.latestKnownGuideline.title);
} else {
  if (out) appendFileSync(out, 'found=false\n');
  console.log('No newer GINA report found.');
}
