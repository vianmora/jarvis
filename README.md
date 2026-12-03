<div align="center">

<img src="docs/screenshots/sphere.png" alt="Jarvis, waiting for you to speak" width="260">

# Jarvis

**A free voice assistant for your computer.**
Hold two keys, talk, let go: Jarvis answers out loud.

<a href="https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Setup.exe"><img src="https://img.shields.io/badge/%E2%AC%87%20Windows-6c3fe8?style=for-the-badge" alt="Download for Windows" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-macOS.dmg"><img src="https://img.shields.io/badge/%E2%AC%87%20macOS-6c3fe8?style=for-the-badge" alt="Download for macOS" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Linux-x64.deb"><img src="https://img.shields.io/badge/%E2%AC%87%20Linux-6c3fe8?style=for-the-badge" alt="Download for Linux (Ubuntu, Debian, Mint)" height="44"></a>

Windows 10 or 11 · macOS 12 or later · Ubuntu, Debian, Mint ([other Linux](#on-macos-or-linux)) · free · nothing else to install · your data stays on your computer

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

1. **Download Jarvis** with the button for your computer above, and open the file.
   - **Windows**: click **Install**. Windows may say it protected your PC, because Jarvis is not signed by a big company: click **More info**, then **Run anyway**.
   - **Mac**: drag **Jarvis** into **Applications**, then open it. The first time, macOS says it can't check Jarvis, because Jarvis is not signed by Apple:
     click **Done**, open **System Settings > Privacy & Security**, scroll down and click **Open Anyway** next to Jarvis (on macOS 14 or older: right-click Jarvis > **Open**).
   - **Linux** (Ubuntu, Debian, Mint…): double-click the file and click **Install** (or type `sudo apt install ./Jarvis-Linux-x64.deb`).
     For a Raspberry Pi or an ARM laptop, take the [arm64 package](https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Linux-arm64.deb).
2. **Open Jarvis**. A short guide takes you through everything: your language, a free key you get in one minute with your Google account,
   your microphone, and a voice test.
3. **Talk**: click the sphere, or hold **Ctrl + Windows** on Windows.

That's it: Jarvis brings everything it needs (Node.js included). For voice, it uses **Google Chrome** (or Microsoft Edge, already on every Windows PC):
if your computer has neither, Jarvis tells you and gives you the link. On Windows, Jarvis then starts with your PC and waits quietly next to the clock.
Everything Jarvis can do, step by step, is in the [user guide](docs/user-guide.md).

## On macOS or Linux

Jarvis also runs on a Mac or a Linux PC, without the Windows extras for now.
Talk by clicking the sphere or saying "Jarvis". Notes, calendar, focus mode, summaries and chat all work.
Not there yet: the **Ctrl + Windows** shortcut, dictating into other apps, recording meetings and showing your screen,
which rely on the Windows launcher. Details in the [user guide](docs/user-guide.md#macos-and-linux).

**Other Linux distributions** (Fedora, Arch…): [download the zip](https://github.com/vianmora/jarvis/archive/refs/heads/main.zip), unzip it, open a terminal in the folder and type `sh install.sh`.
It downloads its own copy of Node.js if your computer has none, and checks it. Add `--autostart` to start Jarvis when you log in;
`sh install.sh --uninstall` removes it (your notes are kept).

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
