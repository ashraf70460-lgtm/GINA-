# GINA Asthma Mastery

Asthma learning, bedside tools, patient follow-up and clinic reports based on the
**GINA 2026** Global Strategy for Asthma Management and Prevention.

Developed by **Dr. Ashraf Ahmed**.

## What's inside

- Clinic dashboard with patient KPIs, attention list and review schedule
- 18 learning modules (GINA 2026 content plus clearly labelled supplementary sources)
- 30 bedside tools: diagnosis, control and risk, step finder, spirometry, PRAM,
  exacerbation grader, action plans, biologics, OCS stewardship, ventilation helper and more
- Patient follow-up with charts and 8 printable reports (Print / Save as PDF)
- Flashcards, MCQs, clinical cases and a "What's new" quiz
- Works offline after the first visit (installable as an app on phones)

Patient records are stored only in the browser of the device that entered them.
Use initials or IDs, never full names. Use **Patients → Backup** to move records.

## Project layout

```
index.html              app code (UI, tools, follow-up, study)
content/config.js       edition list + active edition
content/SCHEMA.md       how the content files are structured
content/gina-2026/      all guideline content for the 2026 edition
sw.js                   offline support
vercel.json             Vercel settings (static site, no build step)
tools/make_standalone.py  builds a single-file offline copy
```

## Deploying on Vercel

This is a static site with no build step.

1. In Vercel, **Add New → Project → Import** this GitHub repository.
2. Framework preset: **Other**. Leave build command and output directory empty.
3. Deploy. Every push to `main` redeploys automatically.

## Updating to a new GINA edition

1. Copy `content/gina-2026/` to `content/gina-2027/` and change `"2026"` to `"2027"`
   in each `GINA.register(...)` call.
2. Update the content from the new report (see `content/SCHEMA.md`).
3. In `content/config.js` add the edition and set `activeEdition: "2027"`.
4. Add the new file paths to the list at the top of `sw.js` and bump `CACHE`.
5. Commit and push: Vercel publishes it. The 2026 edition stays viewable as an archive.

## Single-file offline copy

```
python3 tools/make_standalone.py . GINA-Asthma-Mastery.html
```

## Disclaimer

Educational and decision-support tool. It does not replace clinical judgement,
local guidelines, product information or the official GINA report.
Not affiliated with or endorsed by the Global Initiative for Asthma.
GINA content is copyrighted; keep use personal or educational unless permission is obtained.

## Version 4 (December 2026)

- **Design**: the classic layout (side menu on computers, bottom tabs on phones) with a cleaner, lighter style.
- **Study**:
  - flashcards with spaced repetition (Again / Hard / Good / Easy), a flip animation, stars and keyboard shortcuts
  - practice quizzes with shuffled options and explanations
  - a timed exam mode (40 questions, 60 minutes) with review and a score for each module
  - sets for missed, starred, unseen and "what's new" questions
  - progress by module, a "focus next" list of weak areas and a day streak
  - a "test yourself" box at the end of every topic
  - the expanded bank (`content/gina-2026/studybank.js`), giving 183 flashcards, 112 MCQs and 11 cases in total
- **New GINA editions**:
  - a weekly guideline watch with an in-app banner
  - a folder-based edition update for everyone
  - **edition packs** you can load in Update Centre for immediate use on one device (see `content/SCHEMA.md`)
- **Install**: an *Install app* button on Android, iPhone and desktop; offline use; automatic *Update now* banner after each deploy.

## Automatic updates

`version.json` holds the app build and the latest known GINA report. The app checks it on opening, every 6 hours and when you return to it. The `GINA guideline watch` GitHub Action checks ginasthma.org every Monday, records a new report in `version.json` and opens an issue for review. **When you change `index.html`, set `APP_BUILD` in it and `build` in `version.json` to the same new number.**
