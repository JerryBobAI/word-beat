// Pre-generate all TTS audio for word-beat: macOS `say` -> pitch 1.15 -> raw PCM -> per-word mp3 packs + index.json
// Keys are the exact texts say() is called with; runtime applies rate via playbackRate (clip base: 0.85 EN / 1.05 zh).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'voice');
const SR = 22050, PIT = 1.15, GAP = 0.12;            // sample rate, utterance pitch, inter-clip silence
const TMP = '/tmp/wb-genvoice';
const dump = JSON.parse(fs.readFileSync(path.join(__dirname, 'words-dump.json'), 'utf8'));
const isZh = t => /[一-鿿]/.test(t);
const sayRate = t => (isZh(t) ? 184 : 149);          // wpm for `say` = 175 x base rate (zh 1.05 / EN 0.85)
const clips = {};                                     // text -> {text, pack, rawPath, dur}
const jobs = [];
function addJob(text, pack) {
  if (clips[text]) { if (pack < clips[text].pack) clips[text].pack = pack; return clips[text]; }
  const c = { text, pack, rawPath: null, dur: 0 };
  clips[text] = c;
  jobs.push({ c, voice: isZh(text) ? 'Tingting' : 'Samantha', aiff: path.join(TMP, 'j' + jobs.length + '.aiff') });
  return c;
}
const packs = [[]];
for (const k of Object.keys(dump.letters)) putPack(addJob(dump.letters[k], 0), 0);
function putPack(c, pi) { if (!packs[pi].includes(c)) packs[pi].push(c); }
dump.words.forEach((w, wi) => {
  const pi = wi + 1;
  packs.push([]);
  const put = t => putPack(addJob(t, pi), pi);
  put(w.word); put(w.zh);
  w.sents.forEach(s => { put(s.t); put(s.zh); });
  w.syllables.forEach(c => put(c));
  put(w.syllables.join(' '));                          // the echo joined read
  w.hits.forEach(h => put(h));                         // the in-word hit sounds
});
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
console.log('jobs=' + jobs.length + ' packs=' + packs.length);
let done = 0; const failed = [];
function synth(j, cb) {                               // say -> aiff -> pitch 1.15 chain -> raw; retry once
  const run = attempt => {
    cp.exec(`say -v ${j.voice} --rate ${sayRate(j.c.text)} -o '${j.aiff}' ${JSON.stringify(j.c.text)}`, err => {
      if (err) { if (attempt < 1) return run(attempt + 1); failed.push(j.c.text); return cb(); }
      cp.exec(`ffmpeg -y -v error -i '${j.aiff}' -af 'asetrate=${Math.round(SR * PIT)},atempo=${(1 / PIT).toFixed(5)},aresample=${SR}' -ac 1 -ar ${SR} -f s16le '${j.aiff}.raw'`, err2 => {
        if (err2) { if (attempt < 1) return run(attempt + 1); failed.push(j.c.text); return cb(); }
        j.c.rawPath = j.aiff + '.raw';
        j.c.dur = fs.statSync(j.c.rawPath).size / 2 / SR;
        cb();
      });
    });
  };
  run(0);
}
const pool = 6; let ji = 0;
function worker() {
  if (ji >= jobs.length) { if (done >= jobs.length) assemble(); return; }
  const j = jobs[ji++];
  synth(j, () => { done++; if (done % 100 === 0) console.log(done + '/' + jobs.length + (failed.length ? ' failed=' + failed.length : '')); worker(); });
}
for (let i = 0; i < pool; i++) worker();
function assemble() {                                  // all raws ready: splice per pack, encode mp3, write index
  if (failed.length) console.log('FAILED (' + failed.length + '): ' + failed.slice(0, 10).join(' | '));
  const index = { sr: SR, clips: {} };
  const SIL = Buffer.alloc(Math.round(SR * GAP) * 2);
  packs.forEach((pk, pi) => {
    const fname = 'p' + String(pi).padStart(4, '0') + '.mp3';
    let at = 0; const parts = [];
    pk.forEach(c => {
      if (!c.rawPath) return;                          // failed clip: key absent from index -> runtime falls back to speechSynthesis
      parts.push(fs.readFileSync(c.rawPath), SIL);
      index.clips[c.text] = { f: fname, at: Math.round(at * 1000) / 1000, d: Math.round(c.dur * 1000) / 1000, b: c.pack === -1 ? 0.85 : (isZh(c.text) ? 1.05 : 0.85) };
      at += c.dur + GAP;
    });
    if (!parts.length) return;
    const raw = Buffer.concat(parts);
    fs.writeFileSync(path.join(TMP, fname + '.raw'), raw);
    cp.execSync(`ffmpeg -y -v error -f s16le -ar ${SR} -ac 1 -i '${path.join(TMP, fname + '.raw')}' -c:a libmp3lame -b:a 64k '${path.join(OUT, fname)}'`);
  });
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
  const n = Object.keys(index.clips).length;
  console.log('DONE clips=' + n + ' failed=' + failed.length);
}
