// Incremental voice catch-up: synthesize only the texts missing from voice/index.json,
// pack them into NEW mp3 packs (pNNNN continuing after the last existing one), leave every
// existing pack byte-identical. Same synthesis chain as genvoice.cjs (say -> pitch 1.15 -> raw).
// Usage: node genvoice-incr.cjs
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'voice');
const SR = 22050, PIT = 1.15, GAP = 0.12;
const TMP = '/tmp/wb-genvoice-incr';
const dump = JSON.parse(fs.readFileSync(path.join(__dirname, 'words-dump.json'), 'utf8'));
const idxPath = path.join(OUT, 'index.json');
const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
const LOCK = '/tmp/wb-genvoice-incr.lock';
if (fs.existsSync(LOCK)) {
  let alive = false;
  try { process.kill(+fs.readFileSync(LOCK, 'utf8'), 0); alive = true; } catch {}
  if (alive) { console.error('ABORT: another genvoice-incr is running (pid ' + fs.readFileSync(LOCK, 'utf8') + ')'); process.exit(1); }
  fs.rmSync(LOCK, { force: true });
}
fs.writeFileSync(LOCK, String(process.pid));
process.on('exit', () => { try { fs.rmSync(LOCK, { force: true }); } catch {} });
const have = new Set(Object.keys(idx.clips));

// last existing pack number -> new packs continue after it
let maxP = -1;
for (const f of fs.readdirSync(OUT)) {
  const m = /^p(\d{4})\.mp3$/.exec(f);
  if (m) maxP = Math.max(maxP, +m[1]);
}
console.log('existing packs p0000..p' + String(maxP).padStart(4, '0') + ' | clips: ' + have.size);

// per-word text sets, letters keyed by letter-name utterance (a -> "ay")
const missLetters = Object.values(dump.letters).filter(t => !have.has(t));
const wordMiss = new Map();                            // word -> [missing texts]
const missing = new Set(missLetters);
for (const w of dump.words) {
  const texts = [w.word, w.zh, w.syllables.join(' '), ...w.syllables, ...(w.hits || [])];
  w.sents.forEach(s => { texts.push(s.t, s.zh); });
  const miss = texts.filter(t => !have.has(t));
  if (miss.length) { wordMiss.set(w.word, miss); miss.forEach(t => missing.add(t)); }
}
console.log('missing clips: ' + missing.size + ' (letters ' + missLetters.length + ', words ' + wordMiss.size + ')');
if (!missing.size) { console.log('NOTHING TO DO'); process.exit(0); }

const isZh = t => /[一-鿿]/.test(t);
const sayRate = t => (isZh(t) ? 184 : 149);
const clips = {};                                      // text -> {text, rawPath, dur}
const jobs = [];
for (const t of missing) {
  const c = { text: t, rawPath: null, dur: 0 };
  clips[t] = c;
  jobs.push({ c, voice: isZh(t) ? 'Tingting' : 'Samantha', aiff: path.join(TMP, 'j' + jobs.length + '.aiff') });
}
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
let done = 0; const failed = [];
function synth(j, cb) {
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
const pool = 6; let ji = 0; let assembleStarted = false;
function worker() {
  if (ji >= jobs.length) { if (done >= jobs.length && !assembleStarted) { assembleStarted = true; assemble(); } return; }
  const j = jobs[ji++];
  synth(j, () => { done++; if (done % 200 === 0) console.log(done + '/' + jobs.length + (failed.length ? ' failed=' + failed.length : '')); worker(); });
}
console.log('synthesizing ' + jobs.length + ' clips...');
for (let i = 0; i < pool; i++) worker();

function assemble() {
  if (failed.length) console.log('FAILED (' + failed.length + ', runtime falls back to speechSynthesis): ' + failed.slice(0, 10).join(' | '));
  const SIL = Buffer.alloc(Math.round(SR * GAP) * 2);
  // pack layout: one letters pack (if any), then chunk words 6-per-pack
  const groups = [];
  if (missLetters.length) groups.push({ name: 'letters', texts: missLetters });
  const words = [...wordMiss.keys()];
  for (let i = 0; i < words.length; i += 6) {
    groups.push({ name: words.slice(i, i + 6).join(','), texts: words.slice(i, i + 6).flatMap(w => wordMiss.get(w)) });
  }
  let pi = maxP + 1, nClips = 0;
  for (const g of groups) {
    const fname = 'p' + String(pi++).padStart(4, '0') + '.mp3';
    let at = 0; const parts = [];
    for (const t of g.texts) {
      const c = clips[t];
      if (!c.rawPath) continue;                        // failed: absent from index -> runtime fallback
      parts.push(fs.readFileSync(c.rawPath), SIL);
      idx.clips[t] = { f: fname, at: Math.round(at * 1000) / 1000, d: Math.round(c.dur * 1000) / 1000, b: isZh(t) ? 1.05 : 0.85 };
      at += c.dur + GAP;
      nClips++;
    }
    if (!parts.length) continue;
    const raw = Buffer.concat(parts);
    fs.writeFileSync(path.join(TMP, fname + '.raw'), raw);
    cp.execSync(`ffmpeg -y -v error -f s16le -ar ${SR} -ac 1 -i '${path.join(TMP, fname + '.raw')}' -c:a libmp3lame -b:a 64k '${path.join(OUT, fname)}'`);
  }
  fs.writeFileSync(idxPath, JSON.stringify(idx));
  console.log('DONE: +' + nClips + ' clips in ' + (pi - maxP - 1) + ' new packs (p' + String(maxP + 1).padStart(4, '0') + '..p' + String(pi - 1).padStart(4, '0') + '), total clips ' + Object.keys(idx.clips).length);
}
