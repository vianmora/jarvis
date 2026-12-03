# Contributing

Thanks for helping. Jarvis has no dependencies: Node.js and Windows are all you need.

## Setup

```powershell
npm start                 # runs the server, open http://localhost:47821 in Chrome
npm run check             # syntax check of the server files
npm run build:installer   # builds dist\Jarvis-Setup.exe
```

Never commit `MES_CLES.txt` or anything from your data folder.

## Code style

- Code, names and comments are in English. User-facing text and AI prompts stay in French.
- Comments are rare. A clear name beats a comment.
- Comment only a non-obvious *why*: an external constraint, a workaround, a trap, a required order.
  - Good: `// Chrome drops queued utterances it holds no reference to.`
  - Bad: `// Check if the key is valid` (restates the code)
- One line, plain English, present tense; three lines at most.
- No section banners, no history ("now", "used to"), no issue numbers, no emojis.

## Commits

`type(scope): summary`, imperative, lowercase, 72 characters at most, for example
`fix(server): accept dotted gemini keys`. The body, if any, explains why in short prose.

## Pull requests

Describe the problem, its cause and the fix in one or two paragraphs, then tick the checks you actually ran.
