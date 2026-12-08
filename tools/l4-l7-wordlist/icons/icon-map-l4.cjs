// L4 图标预分类 v2: 在 v1 程序化(NUM/L 精确匹配)之上加人工 ALIAS/AI/SKIP 三档。
// ALIAS→lucide(过名单校验, 缺的转 AI 并 warning); AI→直出 SVG path; SKIP→字母badge。
// Usage: node icon-map-l4.cjs  → writes l4-icon-map.json + l4-ai-pool.json
const fs = require('fs'), path = require('path');
const D = __dirname;
const game = JSON.parse(fs.readFileSync(path.join(D, '../../../words.json'), 'utf8'));
const icons = JSON.parse(fs.readFileSync(path.join(D, '../../../icons.json'), 'utf8'));
const lucide = new Set(JSON.parse(fs.readFileSync(path.join(D, 'lucide-names.json'), 'utf8')));

// 全量 L4 池视角（637 词都分类，含 icons.json 已有的——merge 幂等 skip，账目不随补齐缩水）
const l4 = game.filter(w => w.lv === 4).map(w => w.word);

const NUM_WORDS = { one: '1', two: '2', three: '3', four: '4', five: '5', fifty: '50', ninety: '90', sixty: '60', seventy: '70', hundred: '100', thousand: '1000', quarter: '1/4', twice: '×2' };
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

// word -> lucide icon（L2 icon-map.cjs 同款惯例；L2 已验证映射注明「L2 复用」）
const ALIAS = {
  // 场所/交通
  airport: 'plane', airplane: 'plane', railway: 'train-track', underground: 'train-front-tunnel',
  palace: 'castle', home: 'house', hometown: 'house', yard: 'fence',
  lab: 'flask-conical', laboratory: 'flask-conical',
  // 学习/学校
  exam: 'file-check', examination: 'file-check', sentence: 'text', dictionary: 'book',
  pronunciation: 'volume-2', practise: 'repeat', review: 'refresh-cw', realise: 'lightbulb',
  mathematics: 'calculator', chemistry: 'flask-conical', geography: 'globe', physics: 'AI',
  // 人物（职业走道具映射，L2 惯例）
  manager: 'briefcase-business', director: 'clapperboard', scientist: 'flask-conical',
  member: 'users', classmate: 'users', population: 'users', owner: 'key-round', leader: 'flag',
  postman: 'mail', postcard: 'mail', passenger: 'luggage', tourist: 'luggage', tour: 'map',
  policeman: 'AI', fisherman: 'AI', pilot: 'AI', soldier: 'AI', secretary: 'AI', officer: 'AI',
  hero: 'AI', granny: 'AI', grandchild: 'AI', granddaughter: 'AI', grandson: 'AI',
  // 身体/健康
  health: 'heart-pulse', illness: 'thermometer', headache: 'AI', toothache: 'AI',
  deaf: 'AI', dead: 'AI', death: 'AI', wound: 'AI', blood: 'AI', drug: 'pill',
  // 钱/物
  wealth: 'banknote', license: 'AI', present: 'gift', print: 'printer', photograph: 'image',
  litter: 'trash-2', rubbish: 'trash-2', rubber: 'eraser', iron: 'anvil', metal: 'anvil',
  // 食物（L2 复用: supper/lamb/pork/goose/coke）
  supper: 'utensils', lamb: 'beef', pork: 'beef', goose: 'bird', coke: 'cup-soda', lemonade: 'cup-soda',
  biscuit: 'cookie', pancake: 'AI', dumpling: 'AI', hotdog: 'AI', sausage: 'AI', cheese: 'AI',
  // 材料（L2 复用: cotton/iron/metal）
  cotton: 'flower-2', silk: 'AI', coal: 'AI', ink: 'AI',
  // 自然/天气
  storm: 'cloud-lightning', sand: 'waves', ocean: 'waves', coast: 'waves', stream: 'waves', pond: 'AI',
  freeze: 'snowflake', shine: 'sun', breath: 'wind', whale: 'AI', wolf: 'AI', zebra: 'AI', panda: 'AI',
  // 用品
  drawer: 'AI', shelf: 'AI', soap: 'AI', socks: 'AI', trousers: 'AI', toothbrush: 'AI', toothpaste: 'AI',
  handbag: 'AI', raincoat: 'AI', thread: 'AI', rock: 'AI', rope: 'AI',
  // 乐器/表演
  violin: 'AI', recorder: 'AI', theatre: 'AI', speaker: 'mic-vocal', speech: 'mic-vocal',
  // 动作/抽象锚点
  agreement: 'signature', handwriting: 'signature', address: 'map-pin', advice: 'message-circle-question',
  path: 'route', mile: 'route', choice: 'split', clone: 'copy',
  dialogue: 'messages-square', discuss: 'messages-square',
  discovery: 'telescope', article: 'newspaper', magazine: 'newspaper',
  weigh: 'weight', kilo: 'weight', kilogram: 'weight', metre: 'ruler', kilometre: 'ruler', height: 'ruler',
  minute: 'timer', hour: 'clock', week: 'calendar', weekday: 'calendar-days', daily: 'calendar-days',
  increase: 'trending-up', receive: 'inbox', refuse: 'octagon', prevent: 'hand', protect: 'shield',
  police: 'shield', safety: 'shield', prove: 'check-check', suggest: 'lightbulb', supply: 'package',
  victory: 'trophy', success: 'trophy', winner: 'medal', achieve: 'trophy', training: 'dumbbell',
  cheer: 'party-popper', greeting: 'handshake', marriage: 'heart-handshake', life: 'heart', joy: 'laugh',
  luck: 'clover', pet: 'paw-print', electric: 'zap', machine: 'cpu', technology: 'cpu',
  website: 'globe', king: 'crown', queen: 'crown', centre: 'circle-dot',
  silence: 'volume-x', silent: 'volume-x', danger: 'triangle-alert', birth: 'cake',
  appear: 'sparkles', tale: 'book-open', famous: 'star',
  dvd: 'disc', cd: 'disc', vcd: 'disc', abroad: 'plane',
  bank: 'landmark', television: 'tv', movie: 'film', pool: 'waves',
  gate: 'AI', hole: 'AI', tower: 'AI', accident: 'AI', toilet: 'AI',
};

// AI 直出白名单：儿童常见可画实物（lucide 0.469 没有）
// 颜色词不进 icons.json — 游戏 COLS 表内置彩盘 badge（L1/L2 口径），purple/golden 补进 COLS
const AILI = new Set([
  // 食物
  'ham', 'sausage', 'cheese', 'pancake', 'dumpling', 'hotdog',
  // 补漏（批5）
  'balloon', 'baseball', 'beach', 'candle', 'chess', 'dentist', 'rose', 'swimming', 'swing', 'tennis',
  // 动物
  'panda', 'zebra', 'whale', 'wolf',
  // 乐器
  'violin', 'recorder',
  // 人物/家族
  'hero', 'granny', 'grandchild', 'granddaughter', 'grandson',
  'policeman', 'fisherman', 'pilot', 'soldier', 'secretary', 'officer',
  // 身体/健康
  'headache', 'toothache', 'deaf', 'dead', 'death', 'wound', 'blood',
  // 用品/物
  'drawer', 'shelf', 'soap', 'socks', 'trousers', 'toothbrush', 'toothpaste',
  'handbag', 'raincoat', 'thread', 'rock', 'rope', 'gate', 'hole', 'tower',
  'silk', 'coal', 'ink', 'license', 'passport',
]);

// 功能词/抽象词/国名族名 → SKIP（字母 badge）
const SKIP = new Set();
// 语法功能词
'able aloud although anybody anyone anyway anywhere basic certain could everybody everyday everyone every everything hardly however into most hers herself himself itself oneself ours ourselves theirs themselves none nor not once rather seldom several somebody someone something somewhere used until upon whatever whenever whom would yours yourself yourselves i me my welcome goodbye personal private natural social traditional useful usual clever handsome humorous ill lively medical nervous polite silly similar wise lucky real wrong friendly'
  .split(' ').forEach(w => SKIP.add(w));
// 国名/族名/大洲（地图轮廓不可画口径）
'america american asia asian atlantic australia australian china chinese england english europe european india indian japan japanese russia russian london pacific southern northern international'
  .split(' ').forEach(w => SKIP.add(w));
// 抽象名词/评价词（不可画）
'accent action behaviour bit century chairman decision difference difficulty meaning method model sort term value truth pity pleasure plenty pride development introduction intention influence honour god murder kill war gun master servant stranger visitor president recite retell chant nod accident2 surface symbol dozen faith hall primary exam2'
  .split(' ').forEach(w => SKIP.add(w));
// 抽象动词/副词
'avoid describe dismiss excite fetch influence introduce mention pronounce regard regret remain require satisfy serve sudden rapid recent'
  .split(' ').forEach(w => SKIP.add(w));
// 颜色词 → SKIP（游戏 COLS 彩盘兜底，不进 icons.json）
'red green yellow black white pink purple golden colour'
  .split(' ').forEach(w => SKIP.add(w));

const out = {}, aiPool = [], warn = [];
let nNum = 0, nL = 0, nAI = 0, nSkip = 0;
for (const word of l4) {
  if (NUM_WORDS[word]) { out[word] = { NUM: NUM_WORDS[word] }; nNum++; continue; }
  const oi = ORDINALS.indexOf(word);
  if (oi >= 0) { out[word] = { NUM: (oi + 1) + (oi === 0 ? 'st' : oi === 1 ? 'nd' : oi === 2 ? 'rd' : 'th') }; nNum++; continue; }
  const al = ALIAS[word];
  if (al && al !== 'AI' && lucide.has(al)) { out[word] = { L: al }; nL++; continue; }
  if (al && al !== 'AI') warn.push(`${word}→${al} 不在 lucide 名单`);
  if (AILI.has(word) || al === 'AI') { out[word] = { AI: 1 }; nAI++; aiPool.push(word); continue; }
  if (SKIP.has(word)) { out[word] = { SKIP: 1 }; nSkip++; continue; }
  if (lucide.has(word)) { out[word] = { L: word }; nL++; continue; }
  if (lucide.has(word + 's')) { out[word] = { L: word + 's' }; nL++; continue; }
  out[word] = { SKIP: 1 }; nSkip++;
}
fs.writeFileSync(path.join(D, 'l4-icon-map.json'), JSON.stringify(out, null, 0));
fs.writeFileSync(path.join(D, 'l4-ai-pool.json'), JSON.stringify(aiPool, null, 0));
console.log(`total ${l4.length}: NUM ${nNum} / L ${nL} / AI ${nAI} / SKIP ${nSkip}`);
if (warn.length) console.log('WARN (ALIAS 不在名单, 已转 AI):', warn.join(' | '));
console.log('AI pool (' + aiPool.length + '):', aiPool.join(' '));
