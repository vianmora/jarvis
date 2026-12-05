# Contributing

Thanks for helping. This page explains how Jarvis works inside, how to run it from source, and the conventions the code follows.

## How Jarvis works

Jarvis has no dependencies to install: a small Windows program, a Node.js server, and a web page shown in Chrome.

```mermaid
flowchart LR
  K["Keyboard<br>Ctrl + Windows"] --> L
  subgraph PC["Your PC"]
    L["Jarvis.exe<br>tray, shortcuts,<br>audio recording"] -- "starts and talks to" --> S["server.js<br>local server<br>127.0.0.1:47821"]
    S -- "events" --> P["Jarvis page<br>in a Chrome app window"]
    P -- "requests" --> S
    S <--> D[("Data folder<br>keys, sessions, notes")]
  end
  P -- "voice recognition" --> G["Google, through Chrome"]
  S -- "questions" --> A["AI provider<br>Gemini by default"]
  S -- "audio to transcribe" --> T["Transcription engine<br>Gemini, an online API<br>or whisper.cpp on this PC"]
```

1. **`Jarvis.exe`** ([installer/Launcher.cs](installer/Launcher.cs)) starts with Windows and sits in the tray.
   It runs `node server.js`, opens the page in a Chrome window with its own profile, and watches the keyboard.
   When you hold Ctrl + Windows, it tells the server, which tells the page.
2. **The page** ([public/](public/)) listens with Chrome's built-in speech recognition, shows the answer, and reads it aloud with Chrome's voices.
3. **The server** ([server.js](server.js)) builds the prompt (your profile, memories, calendar, recent notes),
   calls the AI, and saves the conversation. It only accepts requests from its own page on `127.0.0.1`.
4. **Meetings**: `Jarvis.exe` records the mic and the PC sound (WASAPI loopback) in WAV chunks of 15 to 30 seconds, cut at pauses or when the voice moves from one track to the other;
   on macOS and Linux, [recorder.js](recorder.js) records the same tracks in 60-second chunks with `parec` / `pw-record` or [installer/macos/jarvis-audio.swift](installer/macos/jarvis-audio.swift) (ScreenCaptureKit).
   [transcribe.js](transcribe.js) queues each chunk, hands it to [stt.js](stt.js), adds the text to the note, and deletes the audio.
   If the engine is unavailable, the audio stays on disk and the chunk is retried later.
   [summary.js](summary.js) writes the enhanced notes once the transcript is complete.

| File | Role |
|---|---|
| [server.js](server.js) | HTTP server and API, AI calls, sessions, settings, memory |
| [agenda.js](agenda.js) | Reads Google Calendar through its secret iCal link (time zones and recurrences included) |
| [meetings.js](meetings.js), [transcribe.js](transcribe.js), [summary.js](summary.js) | Meeting notes, live transcription, summaries and their templates |
| [stt.js](stt.js) | Speech-to-text engines for meetings and dictation: Gemini, any OpenAI-compatible `/audio/transcriptions` API, or whisper.cpp run locally |
| [providers.js](providers.js) | Other AI providers: Groq, OpenAI, Claude, Mistral, OpenRouter, Ollama, any OpenAI-compatible service |
| [chain.js](chain.js) | Ordered provider chains (dialog, meeting transcription): checked models per provider, daily request caps and their counters |
| [connector.js](connector.js) | Notion connector, with the user's own integration key |
| [tools.js](tools.js) | Webhooks and Brevo actions the AI may propose, sent only after the user confirms |
| [focus.js](focus.js) | Focus mode: steps, timer, distraction detection |
| [profile-source.js](profile-source.js) | Optional profile read from a local file or a web address (cached) |
| [public/](public/) | The interface: `app.js` (dialog and voice), `notes.js` (meetings), `sphere.js` (the animated sphere), `welcome.js` (guided first launch), `tutorial.js` (5-card mini-tutorial after it), `tips.js` ("Did you know?" banner) |
| [installer/Launcher.cs](installer/Launcher.cs) | `Jarvis.exe`: tray icon, keyboard hook, recording, floating sphere, focus window |
| [installer/Setup.cs](installer/Setup.cs) | `Jarvis-Setup.exe`: per-user installer that embeds every file above and its own `node.exe` |
| [installer/Theme.cs](installer/Theme.cs) | Shared look (light, violet gradient, rounded) of the native installer, uninstall and error windows |
| [installer/node-runtime.txt](installer/node-runtime.txt) | The Node.js version shipped in every installer, with the SHA-256 of each download |
| [installer/build-macos.sh](installer/build-macos.sh), [installer/build-deb.sh](installer/build-deb.sh) | Build `Jarvis-macOS.dmg` (self-contained `Jarvis.app`) and the Debian/Ubuntu packages |

### Where data lives

The installed app keeps everything in `%APPDATA%\Jarvis` (Windows), `~/Library/Application Support/Jarvis/data` (macOS) or `~/.local/share/jarvis/data` (Linux); in dev mode, next to `server.js` (git-ignored).

| File | Content |
|---|---|
| `MES_CLES.txt` | API keys, webhook URLs (secret) |
| `agenda.json` | Secret iCal link of the calendar |
| `reglages.json`, `memoire.json` | Profile, preferences, memories |
| `sessions/`, `reunions/` | Conversations, meeting notes and transcripts (`reunions/` is the default notes folder; `dossier-notes.json` holds the one chosen in Settings > General) |
| `profil-source.json` (cached web profile), `focus.json`, `outils.json`, `notion.json`, `modeles-synthese.json` | Web profile cache, focus history, tools, Notion settings, summary templates |
| `compteurs.json` | Requests sent today to each provider of the chains, reset at local midnight |
| `transcription.log` (+ `transcription.old.log`) | One line per meeting chunk event: `queued`, `start` (tracks, bytes), `done` (call time `ms`, engine/host, segment count), `silent`, `failed`/`gave-up` (code, sanitised error). Rotated past 512 KB. Never a key nor transcribed text |

These names are in French because existing installs rely on them.
The local transcription engine keeps whisper.cpp and its models in `whisper/` inside the data folder.

### Provider chains

`reglages.json` holds two ordered chains: `chain` for the dialog (and summaries when Gemini is not first) and `transcriptionChain` for meeting transcription.
Each entry is `{ provider, baseUrl, models, cap }`: one provider (so one key in `MES_CLES.txt`), its checked models in the order they are tried (empty = automatic), and a daily request cap (0 = none).
[chain.js](chain.js) walks a chain: the checked models of an entry, then the next entry when the service answers 429, 5xx, 404, does not answer in time, has no key, or the entry reached its cap.
Every request is counted in `compteurs.json`. Settings written before the chains get a one-entry chain built from `provider`/`model` and `transcriptionEngine`;
these single-provider fields still exist and always follow the head of each chain, so a preset picked in Settings becomes the head and the rest of the chain is kept.
`GET`/`PUT /api/chain` read and save both chains (with today's counts and new keys), `GET /api/chain/models?kind=&provider=` lists the models to tick.
Each dialog answer carries `via` (`"Groq · openai/gpt-oss-120b"`), saved with the message in the session.

### Transcription engines

`reglages.json` holds `transcriptionEngine` (`gemini`, `openai` or `local`) with `transcriptionBaseUrl` and `transcriptionModel`,
and `dictationEngine` (`chrome`, `openai` or `local`) with `dictationBaseUrl` and `dictationModel`.
Their keys are `TRANSCRIPTION_API_KEY` and `DICTATION_API_KEY` in `MES_CLES.txt`; when one is empty, the chat provider's key is used if its address matches.
`GET`/`PUT /api/engines` read and change these settings, `POST /api/local-engine/install` downloads the local engine, `POST /api/stt/clip` transcribes a short clip.

Every engine returns the same segments (`speaker`, `start_time`, `end_time`, `text`), so notes and summaries never depend on it; `transcribeChunk` also says which engine and host answered, for the note's privacy badge.
Errors are `{ error, code }`: `error` is one of the fixed French sentences of `MSG` in `stt.js` (translated by the page like any interface text) and `code` its stable key; the technical detail goes to the server log only.
Gemini hears both tracks of a chunk at once and tells the voices apart. The other engines transcribe each track on its own:
the mic is "Moi", the PC sound "Les autres", and a mic segment that repeats the PC track at the same moment is dropped as echo.

The local engine downloads the official whisper.cpp build for Windows x64 or Linux x64/arm64. whisper.cpp ships none for macOS:
the manual workflow [whisper-macos.yml](.github/workflows/whisper-macos.yml) builds `whisper-server` into the `whisper-<version>` release, and Homebrew's `whisper-cpp` is used until its SHA-256 are in `stt.js`.
It then downloads a multilingual model chosen by the user (82 MB to 574 MB). Both are checked against the SHA-256 written in `stt.js`, and `whisper-server`
runs on `127.0.0.1` only while it is used. To move to a newer whisper.cpp, change `WHISPER.version` and the sums of the same files.

## Run from source

You need Windows 10 or 11, macOS or Linux, Chrome and [Node.js](https://nodejs.org) 18 or later.

```powershell
git clone https://github.com/vianmora/jarvis.git
cd jarvis
npm start
```

Open <http://localhost:47821> in Chrome. If the installed Jarvis is running, quit it first (tray icon > Quitter Jarvis): both use the same port.
Jarvis asks for a Gemini key on first launch, or copy `MES_CLES.example.txt` to `MES_CLES.txt` and fill it in.

```powershell
npm run check             # syntax check of every JavaScript file
npm run build:installer   # builds dist\Jarvis-Setup.exe with the C# compiler that ships with Windows
```

```sh
sh installer/build-macos.sh      # on a Mac: dist/Jarvis-macOS.dmg
sh installer/build-deb.sh x64    # on Linux, needs dpkg-deb: dist/Jarvis-Linux-x64.deb (or arm64)
```

Every installer ships the Node.js pinned in `installer/node-runtime.txt` and checks each download against its SHA-256.
To move to a newer Node.js, change the version there and paste the matching lines of `https://nodejs.org/dist/<version>/SHASUMS256.txt`.

### macOS and Linux

`sh start.sh` (or double-click `start.command` on a Mac) runs the server from the folder and opens the Jarvis window in Chrome.
`sh install.sh` installs it for the current user (with its own Node.js when the computer has none, see [installer/fetch-node.sh](installer/fetch-node.sh));
[jarvis.sh](jarvis.sh) is the launcher it installs (start, `--background`, `--toggle`, `--stop`). `Jarvis.app` and the `.deb` packages run the same `jarvis.sh`.
Meetings are recorded by [recorder.js](recorder.js) (on a Mac from source, build its helper first: `sh installer/macos/build-audio.sh jarvis-audio`).
There is no tray program there yet, so whatever else `Jarvis.exe` does (global hotkey, typing dictation, screenshots,
floating sphere, focus blocking) is Windows-only; the server answers with a clear message when one of those is asked for.
CI installs, starts and stops Jarvis on Ubuntu and macOS (from the zip, without Node.js, from the `.dmg` and from the `.deb`), and installs `Jarvis-Setup.exe` silently on Windows.

Never commit `MES_CLES.txt` or anything from your data folder.

## Releases

Push a tag such as `v1.16.0`: the Release workflow builds `Jarvis-Setup.exe`, `Jarvis-macOS.dmg`, `Jarvis-Linux-x64.deb` and `Jarvis-Linux-arm64.deb` and attaches them to a GitHub release.
The README's download buttons always point to the latest one (the file names never change). Bump the version in `package.json`, `server.js` and `installer/Setup.cs` first.

## Code style

- Code, names and comments are in English. User-facing text and AI prompts stay in French.
- Interface text is translated by its exact French wording: English in `public/i18n.js`, other languages in `public/i18n-<code>.js` (a missing string shows in English). When you add or change a French string, add it to each of these files. Engine languages are listed in `languages.js`.
- **Every new visible feature adds or replaces a tip** in `public/tips.js`, with a new stable `id` (votes are stored by id: never reuse one) and its translations. Replace a tip that became wrong or redundant rather than only adding. Votes (👍/👎) live in the browser's `localStorage` (`jarvis.tipsVotes`) and are never sent anywhere.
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
Screenshots in the README use fictional data only: never capture your own conversations, notes or calendar.
