// Local transcription engine: placeholder until whisper.cpp is wired in.
let cfg = {};
const state = { progress: null, error: "" };

function configure(c) { cfg = c; }
function status() { return { installed: false, running: false, model: "", sizeMb: 0, progress: state.progress, error: state.error, models: [] }; }
async function install() { return { error: "La transcription sur ce PC arrive bientôt." }; }
async function ensureRunning() { return { error: "La transcription sur ce PC n'est pas encore installée." }; }
function stop() {}

module.exports = { configure, status, install, ensureRunning, stop };
