// Liest die Ideallinien aller Rennstrecken aus dem Spielpaket (nur lesen) und schreibt den Zwischenspeicher
// (Dokumente\CorsaPlay\maps\ideal-lines.json). Laeuft in einem eigenen Thread, damit der Server dabei nicht
// stehen bleibt (ohne Zwischenspeicher dauert das einige Sekunden); der Server liest danach nur den Speicher.
const { parentPort } = require("worker_threads");
try {
  const n = Object.keys(require("./gamemap").idealLines()).length;
  parentPort.postMessage({ ok: true, n });
} catch (e) {
  parentPort.postMessage({ ok: false, err: e.message });
}
