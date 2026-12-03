<div align="center">

<img src="docs/screenshots/sphere.png" alt="Jarvis, waiting for you to speak" width="260">

# Jarvis

**A free voice assistant for your computer.**
Hold two keys, talk, let go: Jarvis answers out loud.

<a href="https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Setup.exe"><img src="https://img.shields.io/badge/%E2%AC%87%20Windows-6c3fe8?style=for-the-badge" alt="Download for Windows" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/%E2%AC%87%20macOS-6c3fe8?style=for-the-badge" alt="Download for macOS" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/%E2%AC%87%20Linux-6c3fe8?style=for-the-badge" alt="Download for Linux" height="44"></a>

Windows 10 or 11, macOS, Linux ([install steps](#on-macos-or-linux)) · free · your data stays on your computer

[Lire en français](README.fr.md)

</div>

> Jarvis speaks **10 languages**: English, French, Spanish, Portuguese, Russian, Mandarin Chinese, Japanese, Hindi, Bengali and Arabic (right-to-left screens).
> Pick one in Settings > General (« Langue » on a fresh install). Its screens, its voice, its answers and your meeting notes follow.

## Talk to it like a person

Hold **Ctrl + Windows**, ask your question, let go. Jarvis answers out loud, and in writing too.
Ask about your day, have it explain something, set a reminder, or just think out loud.

![A conversation with Jarvis about the day's appointments](docs/screenshots/dialog.png)

- **Hands-free mode**: press Windows twice while holding Ctrl, and Jarvis keeps listening.
- **Dictate anywhere**: hold Ctrl + Windows in another app (an e-mail, Notion, Word…) and your words are typed there.
- **"What do you see?"**: Jarvis looks at the window you were using and explains it.
- **It remembers**: tell it something important and it keeps it in mind for next time.

## Never take meeting notes by hand again

Start a note when your video call begins. Jarvis records you and the other people on separate tracks,
writes down who said what as the meeting goes, and turns your quick notes into a clean summary at the end.

![Enhanced meeting notes: your notes completed with the transcript](docs/screenshots/note.png)

<table>
<tr>
<td width="50%"><img src="docs/screenshots/notes-home.png" alt="Upcoming meetings and past notes"><br><b>All your meetings in one place</b>: the next ones from your calendar, the past ones with their notes.</td>
<td width="50%"><img src="docs/screenshots/transcript.png" alt="Live transcript of a meeting"><br><b>A live transcript</b> you can search, copy, or ask questions about.</td>
</tr>
</table>

You can send the summary to Notion in one click. Remember to tell the other participants that you are recording.

## Know what's next

Connect your Google Calendar once. Jarvis shows your next two weeks, warns you when a meeting starts,
and answers "what do I have tomorrow?".

![The calendar panel with the coming appointments](docs/screenshots/agenda.png)

## Stay focused

Say what you want to work on and for how long. Jarvis splits the task into small steps, keeps a timer in a corner of your screen,
and gently brings you back if YouTube or social media show up.

![Focus mode: choose a task and a duration](docs/screenshots/focus.png)

## Get started in three steps

1. **Install what Jarvis needs**: [Google Chrome](https://www.google.com/chrome/) and [Node.js](https://nodejs.org) (take the "LTS" button). Both are free.
2. **[Download Jarvis](https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Setup.exe)** and open the file.
   Windows may say it protected your PC, because Jarvis is not signed by a big company: click **More info**, then **Run anyway**.
3. **Open Jarvis** from your desktop. It asks for a free key: get it in one minute at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) with your Google account, and paste it.

That's it. Jarvis now starts with Windows and waits quietly next to the clock.
Everything Jarvis can do, step by step, is in the [user guide](docs/user-guide.md).

## On macOS or Linux

Jarvis also runs on a Mac or a Linux PC, without the Windows extras for now (see below).

1. **Install** [Google Chrome](https://www.google.com/chrome/) and [Node.js](https://nodejs.org) 18 or later.
2. **[Download Jarvis](https://github.com/vianmora/jarvis/archive/refs/heads/main.zip)**, unzip it, open a terminal in the folder and type:
   ```sh
   sh install.sh
   ```
3. **Open Jarvis** from Launchpad / Spotlight (Mac) or your applications menu (Linux), and paste your free key.

Add `--autostart` to start Jarvis quietly when you log in, and `sh install.sh --uninstall` removes it (your notes are kept).
Talk by clicking the sphere or saying "Jarvis". Notes, calendar, focus mode, summaries and chat all work.
Not there yet: the **Ctrl + Windows** shortcut, dictating into other apps, recording meetings and showing your screen,
which rely on the Windows launcher. To turn hands-free mode on or off from anywhere,
give a keyboard shortcut of your system the command `~/.local/bin/jarvis --toggle`. Details in the [user guide](docs/user-guide.md#macos-and-linux).

## Questions

**Is it really free?**
Yes. Jarvis uses Chrome's voice recognition and a free Gemini key from Google. The free key has daily limits; when one is reached, Jarvis tries another free model.

**Can I use another AI?**
Yes, in the settings: OpenAI, Claude, Mistral, OpenRouter, or an AI running on your own PC with Ollama.

![Choosing the AI in the settings](docs/screenshots/settings.png)

**Where does my data go?**
Your conversations, notes and keys are saved on your PC only. What you ask is sent to the AI you chose to get an answer,
and Chrome's voice recognition goes through Google. With a free Gemini key, Google may use your requests to improve its products,
so avoid sharing very sensitive information.

**Do I need to know how to code?**
No. If you are curious about how Jarvis works inside, or want to help, read [CONTRIBUTING.md](CONTRIBUTING.md).

**Something does not work?**
[Open an issue](https://github.com/vianmora/jarvis/issues/new/choose) and describe what happened.

## License

Free and open source under the [MIT license](LICENSE). Icons from [Lucide](https://lucide.dev) (ISC license).
