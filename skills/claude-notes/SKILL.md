---
name: claude-notes
description: Research notebook grounded in the user's own sources (PDF, text, markdown). Use when the user wants to create a notebook, add documents as sources, ask questions answered with citations from those sources, or generate a summary, study guide, FAQ, briefing, or timeline from them. Talks to a locally running claude-notes app.
license: Apache-2.0
---

# claude-notes

claude-notes is a local, source-grounded research notebook (like a notebook
assistant for your documents). This skill drives it through a small CLI,
`scripts/cn.mjs`, which calls the app's HTTP API.

## Requirements

- The claude-notes app must be running (default `http://localhost:3000`).
  If a command fails with "Tidak bisa terhubung", tell the user to start it
  with `npm run dev` in the claude-notes folder, or set `CLAUDE_NOTES_URL`.
- Node.js 18 or newer.

## Commands

Run from this skill's directory (or use the full path to the script):

```bash
node scripts/cn.mjs list
node scripts/cn.mjs create "Riset energi surya"
node scripts/cn.mjs add <id> laporan.pdf catatan.md
cat artikel.txt | node scripts/cn.mjs add-text <id> "Artikel X"
node scripts/cn.mjs ask <id> "Apa temuan utama?"
node scripts/cn.mjs studio <id> summary   # summary | study-guide | faq | briefing | timeline
node scripts/cn.mjs notes <id>
node scripts/cn.mjs show <id>
```

## How to use it well

1. Find or create the notebook first (`list`, then `create` if needed). Keep
   the returned id for later commands.
2. Add every document the user mentions as a source before asking questions.
3. For questions, use `ask`. Its answer cites sources as `[n]` with a list of
   quoted passages at the end; keep those citations when relaying the answer.
4. For overviews, use `studio`; the result is also saved as a note in the app.
5. Give the user the notebook link that `show` prints, so they can continue
   in the web UI.

Answers come only from the sources in the notebook. If `ask` says something is
not in the sources, report that instead of filling the gap from elsewhere.
