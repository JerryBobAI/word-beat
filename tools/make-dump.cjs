// Derive tools/words-dump.json from the game's words.json.
// hits = pronunciation-audited hit sounds: keep the old dump's overrides, new words start at syllables.
const fs = require('fs'), path = require('path');
const D = __dirname;
const words = JSON.parse(fs.readFileSync(path.join(D, '..', 'words.json'), 'utf8'));
const old = JSON.parse(fs.readFileSync(path.join(D, 'words-dump.json'), 'utf8'));
const overrides = {};
old.words.forEach(w => { if (JSON.stringify(w.hits) !== JSON.stringify(w.syllables)) overrides[w.word] = w.hits; });

let hitOverrides = 0;
const dump = {
  letters: old.letters,
  words: words.map(w => {
    const hits = overrides[w.word] || w.syllables;
    if (overrides[w.word]) hitOverrides++;
    return { word: w.word, zh: w.zh, syllables: w.syllables, hits, sents: w.sents.map(s => ({ t: s.t, zh: s.zh })) };
  })
};
fs.writeFileSync(path.join(D, 'words-dump.json'), JSON.stringify(dump, null, 1));
console.log(`words-dump.json: ${dump.words.length} words, ${hitOverrides} hits kept from old audit, ${dump.words.length - hitOverrides} at syllables`);
