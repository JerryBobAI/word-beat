// Generate per-root candidate words from words.json for manual curation.
// Morpheme-boundary heuristic: a variant spelling must sit at word start,
// or after a known prefix, or before a known suffix — kills airport-style false hits.
// Output: /tmp/roots-cand.json  {rootId: [[word, matchedVariant], ...]}
// Usage: node roots-cand.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// [id, zhMean, [variant spellings]] — PDF 56 roots + user-named + standard high-value roots
const ROOTS = [
  ['act', '做；使', ['act']],
  ['aero', '空气；飞行', ['aero']],
  ['agri', '田地；农业', ['agri', 'agr']],
  ['ann', '年', ['ann', 'enn']],
  ['aqua', '水', ['aqua', 'aqu']],
  ['arch', '统治；首要', ['arch']],
  ['aud', '听', ['aud', 'audi']],
  ['bar', '条；障碍', ['bar']],
  ['bio', '生命', ['bio']],
  ['cap', '拿、取、抓', ['cap', 'capt', 'cept', 'ceiv', 'cip']],
  ['ced', '走；让步', ['ced', 'ceed', 'cess']],
  ['chron', '时间', ['chron']],
  ['cid', '落下；发生', ['cid', 'cad', 'cas']],
  ['claim', '叫喊', ['claim', 'clam']],
  ['clin', '倾斜；弯曲', ['clin']],
  ['cord', '心', ['cord', 'card', 'cour']],
  ['corp', '身体', ['corp']],
  ['cur', '跑；发生', ['cur', 'curs', 'cours']],
  ['cre', '创造；增长', ['cre', 'crease', 'crete']],
  ['cred', '相信', ['cred']],
  ['dem', '人民', ['dem']],
  ['dic', '说', ['dic', 'dict']],
  ['duc', '引导', ['duc', 'duct']],
  ['dur', '持续', ['dur']],
  ['eco', '家；生态', ['eco']],
  ['equ', '相等', ['equ']],
  ['fac', '做', ['fac', 'fact', 'fect', 'fic']],
  ['fer', '带来；承受', ['fer']],
  ['fid', '相信', ['fid']],
  ['fin', '结束；界限', ['fin']],
  ['flect', '弯曲', ['flect', 'flex']],
  ['flu', '流', ['flu', 'flux']],
  ['frag', '打破', ['frag', 'fract']],
  ['gen', '出生；种类', ['gen']],
  ['graph', '写', ['graph', 'gram']],
  ['grad', '步；走', ['grad', 'gress']],
  ['hydr', '水', ['hydr']],
  ['it', '走', ['it']],
  ['ject', '投掷', ['ject']],
  ['join', '结合', ['join', 'junct', 'jug']],
  ['jud', '判断', ['jud', 'judic']],
  ['juven', '年轻', ['juven']],
  ['lect', '收集；选择', ['lect', 'leg']],
  ['lev', '举；轻', ['lev']],
  ['loc', '地方', ['loc']],
  ['log', '言语；学科', ['log', 'logu', 'locu']],
  ['luc', '光', ['luc', 'lust', 'lumin']],
  ['magn', '大', ['magn']],
  ['main', '停留', ['main', 'man']],
  ['mand', '命令', ['mand', 'mend']],
  ['meter', '测量', ['meter', 'metre', 'metr']],
  ['migr', '迁移', ['migr']],
  ['mini', '小', ['mini']],
  ['mir', '惊奇', ['mir']],
  ['mob', '移动', ['mob', 'mot', 'mov']],
  ['scrib', '写', ['scrib', 'script']],
  ['spect', '看', ['spect', 'spic', 'spec']],
  ['struct', '建造', ['struct']],
  ['vis', '看', ['vis', 'vid']],
  ['rupt', '破裂', ['rupt']],
  ['tract', '拉', ['tract']],
  ['port', '搬运', ['port']],
  ['mit', '送；发射', ['mit', 'miss']],
  ['pos', '放置', ['pos', 'pon', 'pound']],
  ['press', '压', ['press']],
  ['sent', '感觉', ['sent', 'sens']],
  ['st', '站立', ['st', 'sist', 'sta']],
  ['tain', '握持', ['tain', 'ten', 'tin']],
  ['vert', '转', ['vert', 'vers']],
  ['voc', '声音；叫', ['voc', 'vok']],
  ['val', '价值', ['val']],
  ['pel', '推；驱', ['pel', 'puls']],
  ['pend', '悬挂；付钱', ['pend', 'pens']],
  ['phon', '声音', ['phon']],
  ['photo', '光', ['photo']],
  ['ped', '脚', ['ped']],
  ['path', '感受；痛苦', ['path']],
  ['sci', '知道', ['sci']],
  ['scope', '看；镜', ['scope']],
  ['sect', '切', ['sect']],
  ['sign', '标记', ['sign']],
  ['simil', '相似', ['simil', 'simul', ' sembl']],
  ['solv', '解决；溶解', ['solv', 'solu', 'solut']],
  ['son', '声音', ['son']],
  ['spir', '呼吸', ['spir']],
  ['tempor', '时间', ['tempor', 'temp']],
  ['terr', '土地', ['terr']],
  ['therm', '热', ['therm']],
  ['tort', '扭曲', ['tort', 'tors']],
  ['trib', '给予', ['trib']],
  ['turb', '搅动', ['turb']],
  ['vac', '空', ['vac']],
  ['vad', '走；侵入', ['vad', 'vas']],
  ['ven', '来', ['ven', 'vent']],
  ['verb', '词语', ['verb']],
  ['vinc', '征服', ['vinc', 'vict']],
  ['vit', '生命', ['vit', 'viv', 'vig']],
  ['volv', '滚动；转', ['volv', 'volut']],
  ['nat', '出生', ['nat']],
  ['nov', '新', ['nov']],
  ['numer', '数', ['numer', 'numer']],
  ['popul', '人民', ['popul']],
  ['prim', '第一', ['prim', 'prin']],
  ['psych', '心灵', ['psych']],
  ['rect', '直；正', ['rect']],
  ['sequ', '跟随', ['sequ', 'sec', 'sue']],
  ['sid', '坐', ['sid', 'sed']],
  ['soci', '同伴；社会', ['soci']],
  ['test', '证据', ['test']],
  ['text', '编织', ['text']],
  ['tom', '切', ['tom']],
  ['urb', '城市', ['urb']],
  ['vari', '变化', ['vari']],
  ['geo', '地球', ['geo']],
  ['liber', '自由', ['liber']],
  ['lingu', '语言', ['lingu']],
  ['liter', '文字', ['liter']],
  ['medi', '中间', ['medi', 'midi']],
  ['memor', '记忆', ['memor']],
  ['ment', '心智', ['ment']],
  ['merg', '沉入', ['merg', 'mers']],
  ['mort', '死', ['mort']],
  ['oper', '工作', ['oper']],
  ['ordin', '顺序', ['ordin', 'ord']],
  ['polit', '城市；政治', ['polit', 'polis']],
  ['quer', '寻求', ['quer', 'quis', 'quest']],
  ['reg', '统治；规则', ['reg']],
  ['rid', '笑', ['rid', 'ris']],
  ['san', '健康', ['san']],
  ['sol', '太阳', ['sol']],
  ['viol', '暴力', ['viol']],
  ['virt', '美德；力量', ['virt']],
  ['zoo', '动物', ['zoo']],
  ['anim', '呼吸；生命', ['anim']],
  ['art', '技艺', ['art']],
  ['astro', '星星', ['astro', 'aster']],
  ['bene', '好', ['bene']],
  ['cent', '百；分', ['cent']],
  ['cert', '确定', ['cert', 'cert']],
  ['circ', '环', ['circ']],
  ['cit', '引用；召唤', ['cit']],
  ['civ', '公民', ['civ']],
  ['clu', '关闭', ['clu', 'clo']]
];

// known derivational prefixes (start-of-word boundary)
const PRE = /^(un|re|in|im|il|ir|dis|de|con|com|col|cor|co|ob|oc|of|op|sub|sup|sur|sus|ad|ac|af|ag|al|an|ap|ar|as|at|a|ex|e|ef|ec|per|pre|pro|post|trans|tra|inter|intro|super|over|under|out|non|anti|auto|bi|tri|semi|multi|micro|macro|tele|mis|en|em|be|fore|counter|ante|circum|contra|mono|poly|homo|hetero|hyper|hypo|para|peri|poly|syn|sym|extra|ultra|infra|mega|omni|well|down|up|off|by|with|for|self)-?/;
// suffixes (end boundary) — variant must be followed by one of these or end of word
const SUF = /(s|es|ed|d|ing|ion|ions|ional|ive|ives|ivity|ure|ures|or|ors|er|ers|al|ally|ate|ates|ated|ating|ant|ants|ent|ents|ance|ances|ence|ences|able|ibly|ible|ment|ments|ic|ical|ically|ist|ists|ism|ish|ous|ly|y|ies|ie|ies|e|a|um|us|um|ant|ancy|ency|ition|ution|ution|ile)?$/;

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8')).map(w => w.word);
const out = {};
for (const [id, mean, varsRaw] of ROOTS) {
  const vars = varsRaw.map(v => v.trim()).filter(Boolean);
  const cands = [];
  for (const w of words) {
    for (const v of vars) {
      let idx = w.indexOf(v);
      while (idx !== -1) {
        const before = w.slice(0, idx), after = w.slice(idx + v.length);
        const okStart = idx === 0;
        const okPre = PRE.test(before);
        const okSuf = SUF.test(after);
        if ((okStart || okPre) && okSuf) { cands.push([w, v, idx]); break; }
        idx = w.indexOf(v, idx + 1);
      }
    }
  }
  cands.sort((a, b) => a[0].localeCompare(b[0]));
  out[id] = cands;
}
fs.writeFileSync('/tmp/roots-cand.json', JSON.stringify(out));
// readable summary
const lines = [];
for (const [id, mean, vars] of ROOTS) {
  const c = out[id];
  const brief = c.slice(0, 60).map(x => x[0]).join(' ');
  lines.push(`## ${id} (${vars.join('/')}) ${mean} — ${c.length} 候选\n${brief}${c.length > 60 ? ' …' : ''}\n`);
}
fs.writeFileSync('/tmp/roots-cand.txt', lines.join('\n'));
console.log('roots:', ROOTS.length, '| output /tmp/roots-cand.json + /tmp/roots-cand.txt');
for (const [id] of ROOTS) console.log(id.padEnd(7), String(out[id].length).padStart(3));
