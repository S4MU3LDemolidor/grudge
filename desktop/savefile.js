// The desktop app's save: save.json in the app's data folder, written so a crash or a full disk can't eat it.
// Each write goes to save.json.tmp and is renamed over save.json; the save it replaces (if it was good) is kept as
// save.bak. Reading takes save.json, or save.bak if save.json is missing or broken, or nothing (a fresh game).
// Plain Node, no Electron, so tools/tests/savefile.test.mjs can test it.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const FILE = 'save.json', BAK = 'save.bak';
const isJSON = s => { try { JSON.parse(s); return true; } catch (_) { return false; } };

function readSave(dir) {
  for (const name of [FILE, BAK]) {
    try {
      const s = fs.readFileSync(path.join(dir, name), 'utf8');
      if (isJSON(s)) return s;
    } catch (_) {}
  }
  return null;
}

function writeSave(dir, json) {
  if (typeof json !== 'string' || !isJSON(json)) throw new Error('writeSave: expected a JSON string');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, FILE), tmp = file + '.tmp';
  try {                                                   // keep the last good save
    const cur = fs.readFileSync(file, 'utf8');
    if (isJSON(cur)) fs.writeFileSync(path.join(dir, BAK), cur);
  } catch (_) {}
  fs.writeFileSync(tmp, json);
  try { fs.renameSync(tmp, file); }
  catch (_) {                                             // Windows: something (antivirus) holds the file for a moment
    fs.writeFileSync(file, json);
    try { fs.unlinkSync(tmp); } catch (_) {}
  }
}

module.exports = { readSave, writeSave };
