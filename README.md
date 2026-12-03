# Jarvis

A free voice assistant for Windows. Hold **Ctrl + Windows**, speak, let go: Jarvis answers out loud.
It also takes your meeting notes, reads your calendar, and helps you stay focused.

> Jarvis speaks **French**. Its interface, voice and answers are in French.

## What it does

- **Talk to it**: hold Ctrl + Windows to ask a question, or turn on hands-free mode.
- **Dictate anywhere**: hold Ctrl + Windows in another app (Notion, e-mail…) and your words are typed there.
- **Meeting notes**: records your mic and your PC sound on separate tracks, transcribes them live and writes a summary from your own notes.
- **Calendar**: knows your Google Calendar appointments and reminds you when one starts.
- **Read the screen**: ask "what do you see?" and it looks at your last window.
- **Focus mode**: splits a task into steps, shows a timer, and nudges you when YouTube or social media show up.
- **Small helpers**: reminders, timers, Pomodoro, quick notes.
- **Notion**: sends meeting reports and action items to your own Notion databases.
- **Tools**: can send an e-mail or call a webhook (n8n, Make, Zapier, Slack…), always after you confirm.
- **Memory**: remembers what you tell it is important.

## What it costs

Nothing. Speech recognition uses Google Chrome, and answers use a free [Gemini](https://aistudio.google.com/apikey) key.
You can plug in another AI instead (OpenAI, Claude, Mistral, OpenRouter, a local Ollama model) with your own key.

## Install

You need **Windows 10 or 11**, **Google Chrome** (or Microsoft Edge) and **[Node.js](https://nodejs.org)** (LTS).

1. Download `Jarvis-Setup.exe` from the [latest release](../../releases/latest).
2. Run it. Windows may warn you because the program is not signed: click **More info** > **Run anyway**.
3. Open Jarvis from the desktop. On first launch, paste your free Gemini key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey).

Jarvis then starts with Windows and waits in the tray, next to the clock.

The full user guide, in French, is in [docs/user-guide-fr.md](docs/user-guide-fr.md).

## Privacy

- Your keys, conversations and notes stay on your PC, in `%APPDATA%\Jarvis`.
- What you ask is sent to the AI you chose (Gemini by default). With a free Gemini key, Google may use it to improve its products.
- Chrome's speech recognition goes through Google's servers.
- The local server only answers on `127.0.0.1`, and only to Jarvis's own page.

Avoid saying or showing very sensitive information.

## Run from source

```powershell
git clone https://github.com/vianmora/jarvis.git
cd jarvis
copy MES_CLES.example.txt MES_CLES.txt   # optional: Jarvis also asks for the key on first launch
npm start
```

Then open <http://localhost:47821> in Chrome. There are no dependencies to install.
In this mode your data is written next to `server.js` (it is git-ignored).

To build the installer (`dist\Jarvis-Setup.exe`), using the C# compiler that ships with Windows:

```powershell
npm run build:installer
```

## How it works

| Part | Role |
|---|---|
| `server.js` | Local HTTP server on port 47821: talks to the AI, stores sessions, settings and memory |
| `agenda.js`, `meetings.js`, `transcribe.js`, `summary.js` | Calendar (iCal), meeting notes, live transcription, summaries |
| `providers.js`, `tools.js`, `connector.js`, `focus.js` | Other AI providers, webhook and Brevo tools, Notion connector, focus mode |
| `public/` | The interface, shown in a Chrome app window |
| `installer/Launcher.cs` | `Jarvis.exe`: tray icon, keyboard shortcuts, audio recording, floating sphere |
| `installer/Setup.cs` | `Jarvis-Setup.exe`: per-user installer, no admin rights |

Notion is optional: it uses your own Notion integration key and the databases you pick in the settings.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Icons from [Lucide](https://lucide.dev) (ISC license).
