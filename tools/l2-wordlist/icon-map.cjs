// L2 944 词图标预分类: SKIP=字母badge | NUM=数字badge | L=lucide | AI=待AI直出
// 功能词性 → SKIP；数字/序数 → NUM；ALIAS/精确匹配 → L；
// 世故型动词+抽象名词+评价类形容词按定义不可画 → SKIP；形象词白名单 + 具体名词残余 → AI。
// Usage: node icon-map.cjs   → writes l2-icon-map.json + ai-pool.json
const fs = require('fs'), path = require('path');
const D = __dirname;
const wlList = JSON.parse(fs.readFileSync(path.join(D, 'wordlist-l2.json'), 'utf8')).words;
const lucide = new Set(JSON.parse(fs.readFileSync(path.join(D, 'lucide-names.json'), 'utf8')));

// word -> lucide icon 名（word==icon 名的精确匹配之外的手工映射）
const ALIAS = {
  // 时间
  time:'clock', morning:'sunrise', afternoon:'sun', noon:'sun', evening:'sunset', night:'moon-star',
  tonight:'moon-star', weekday:'calendar-days', weekend:'calendar-heart', yesterday:'calendar-minus',
  tomorrow:'calendar-plus', birthday:'cake', holiday:'tent', festival:'party-popper', moment:'timer',
  minute:'timer', date:'calendar-days', period:'hourglass', future:'telescope', age:'cake',
  // 食物/物
  kitchen:'cooking-pot', dinner:'utensils', supper:'utensils', meal:'utensils', breakfast:'egg-fried',
  chicken:'drumstick', pork:'beef', lamb:'beef', noodle:'soup', soup:'soup', cake:'cake', sweet:'candy',
  fruit:'apple', apple:'apple', orange:'citrus', banana:'banana', grape:'grape',
  water:'glass-water', tea:'coffee', coffee:'coffee', juice:'cup-soda', glass:'martini',
  // 材料
  wool:'shirt', silk:'ribbon', gold:'gem', silver:'gem', wood:'tree-pine', metal:'anvil', iron:'anvil',
  cotton:'flower-2', plastic:'layers', paper:'scroll', stone:'mountain', sand:'waves',
  smoke:'alarm-smoke', fire:'flame', ice:'snowflake', steam:'cloudy', air:'wind',
  // 身体/健康
  medicine:'pill', doctor:'stethoscope', nurse:'heart-pulse', hospital:'cross', illness:'thermometer',
  cold:'thermometer-snowflake', heat:'thermometer-sun', tooth:'smile', hair:'scissors', skin:'hand',
  bone:'bone', brain:'brain', heart:'heart-pulse',
  // 学校
  teacher:'presentation', student:'graduation-cap', school:'school', class:'presentation',
  lesson:'book-open', homework:'pencil-line', exam:'file-check', test:'file-check-2', mark:'badge-check',
  mistake:'circle-x', answer:'message-circle-question', question:'circle-help', word:'type',
  sentence:'text', story:'book-open', poem:'feather', song:'music-2', film:'clapperboard',
  game:'gamepad-2', sport:'dumbbell', race:'flag', team:'users', player:'user-round', score:'target',
  // 钱/场所
  money:'banknote', dollar:'dollar-sign', pound:'weight', price:'tag', cost:'receipt', bill:'receipt-text',
  shop:'store', market:'store', supermarket:'shopping-basket', restaurant:'utensils-crossed',
  hotel:'hotel', bank:'landmark', office:'briefcase-business', farm:'tractor', factory:'factory',
  city:'building-2', town:'warehouse', country:'map', village:'warehouse', road:'route', street:'map-pin',
  court:'landmark', bar:'beer', place:'map-pin', room:'bed-double', seat:'armchair',
  // 交通/机械
  station:'train-front', airport:'plane', plane:'plane', train:'train-front', bus:'bus', car:'car',
  bike:'bike', bicycle:'bike', boat:'sailboat', ship:'ship', truck:'truck',
  phone:'phone', telephone:'phone-call', computer:'monitor', machine:'cpu', engine:'cog',
  device:'smartphone', screen:'monitor', channel:'tv', television:'tv', radio:'radio',
  key:'key-round', lock:'lock', door:'door-open', window:'app-window', wall:'brick-wall',
  // 自然
  roof:'house', floor:'footprints', garden:'flower-2', tree:'tree-deciduous', flower:'flower',
  grass:'sprout', leaf:'leaf', forest:'trees', river:'waves', lake:'waves', sea:'waves',
  mountain:'mountain', hill:'mountain', sky:'cloud-sun', star:'star', moon:'moon', sun:'sun',
  cloud:'cloud', rain:'cloud-rain', snow:'snowflake', wind:'wind', storm:'cloud-lightning',
  ground:'mountain', field:'wheat', bull:'AI-KEEP', spider:'AI-KEEP', reptile:'AI-KEEP',
  // 动物
  dog:'dog', cat:'cat', bird:'bird', fish:'fish', cow:'beef', duck:'bird', goose:'bird',
  monkey:'banana', pig:'piggy-bank', snake:'worm', insect:'bug', bee:'bug', butterfly:'origami',
  egg:'egg', milk:'milk', bread:'wheat',
  // 家用品
  book:'book', pen:'pen', pencil:'pencil', bag:'shopping-bag', box:'box', cup:'coffee',
  plate:'disc', bowl:'salad', spoon:'utensils', fork:'utensils', knife:'utensils-crossed',
  chair:'armchair', table:'table-2', bed:'bed-double', desk:'table-2', lamp:'lamp',
  clock:'alarm-clock', watch:'watch', camera:'camera', ball:'volleyball', toy:'toy-brick',
  shirt:'shirt', shoe:'footprints', hat:'hard-hat', coat:'shirt', card:'credit-card',
  envelope:'mail', tube:'test-tube', web:'globe', meter:'ruler', tape:'cassette-tape',
  alarm:'bell', electricity:'zap', tool:'wrench', basket:'shopping-basket',
  // 人/情感/抽象锚点
  family:'users', friend:'user-round-check', baby:'baby', name:'signature', life:'heart',
  love:'heart', hope:'sparkles', dream:'cloud-moon', idea:'lightbulb', mind:'brain',
  work:'briefcase', job:'briefcase', business:'store', plan:'clipboard-list',
  problem:'circle-help', reason:'waypoints', example:'list', part:'puzzle', side:'flip-horizontal-2',
  end:'flag', start:'play', change:'refresh-cw', growth:'trending-up', top:'arrow-up-to-line',
  bottom:'arrow-down-to-line', middle:'align-center-vertical', front:'arrow-up', back:'arrow-left',
  left:'arrow-left', right:'arrow-right', north:'arrow-up', south:'arrow-down',
  east:'arrow-right', west:'arrow-left', inside:'log-in', outside:'log-out',
  half:'AI-KEEP', whole:'AI-KEEP', rest:'AI-KEEP', line:'AI-KEEP', point:'AI-KEEP', center:'AI-KEEP',
  // 动词批：lucide 现成图标可表达
  be:'AI-KEEP', go:'AI-KEEP', come:'AI-KEEP', make:'hammer', have:'hand', get:'hand-heart',
  give:'gift', put:'package-plus', lay:'bed-double', bring:'package-open', hold:'hand',
  stay:'pin', settle:'scale', cover:'shield', support:'life-buoy', mix:'blend', switch:'toggle-left',
  join:'link', connect:'cable', stick:'pin', tie:'link', raise:'arrow-up', lift:'arrow-up-from-line',
  rise:'trending-up', drop:'arrow-down', follow:'footprints', lead:'flag', carry:'package',
  clear:'eraser', leave:'log-out', look:'eye', see:'eye', listen:'ear', hear:'ear',
  talk:'message-circle', tell:'message-square', ask:'circle-help', think:'brain', become:'shuffle',
  seem:'eye', feel:'heart', let:'key-round', allow:'door-open', introduce:'user-plus',
  confirm:'check-check', beg:'hand', charge:'battery-charging', order:'list-ordered',
  argue:'message-square-warning', blame:'thumbs-down', praise:'thumbs-up', insist:'repeat',
  shout:'megaphone', threat:'siren', call:'phone', count:'calculator', pronounce:'volume-2',
  guess:'circle-help', offer:'gift', doubt:'circle-dashed', suspect:'search', forget:'eraser',
  remember:'brain', mean:'equal', understand:'lightbulb', wonder:'sparkles', expect:'telescope',
  dare:'swords', thank:'heart-handshake', welcome:'handshake', use:'wrench', apply:'clipboard-check',
  choose:'check', collect:'archive', fail:'circle-x', miss:'circle-help', lose:'trending-down',
  examine:'search', compare:'scale', solve:'puzzle', analyze:'chart-line', hire:'user-plus',
  compete:'swords', retire:'armchair', spell:'type', translate:'languages', match:'git-compare',
  include:'plus-circle', separate:'split', belong:'pin', depend:'link', involve:'link',
  develop:'trending-up', reduce:'minimize-2', add:'plus', promote:'rocket', damage:'hammer',
  spoil:'trash-2', ruin:'trash-2', affect:'zap', attack:'swords', direct:'signpost',
  entertain:'party-popper', interrupt:'octagon', distract:'eye-off', design:'pen-tool',
  build:'hammer', invent:'lightbulb', prepare:'clipboard-list', organize:'list-checks',
  manage:'settings', treat:'pill', float:'waves',
};
// AI 直出白名单：形象形容词/形象动词/可画具体名词（lucide 没有的）
const AILI = new Set([
  // 具体名词
  'meat','steak','pie','sauce','oil','sugar','salt','butter','cream','furniture','couch','shoes',
  'jeans','ring','lipstick','tap','shower','dish','pot','pan','cloth','mirror','chain','wire',
  'belt','carpet','towel','board','handle','pipe','tub','sink','junk','unit','inch','gram',
  'bull','spider','reptile','wing','root','branch','neck','shoulder','chest','stomach','finger',
  'knee','tongue','sweat','wheel','gear','tire','brake','uniform','button','zip','bacteria',
  // 形容词（形象可画）
  'huge','low','shallow','thick','slim','wide','curved','round','far','full','empty','blank',
  'bare','single','poor','rich','tough','tender','smooth','rough','sharp','blunt','raw','pure',
  'plain','weak','firm','tense','liquid','solid','dry','wet','dark','dull','bitter','sour',
  'spicy','hungry','ill','sick','sore','alive','ugly','smart','stupid','confused','awake',
  'asleep','lazy','rude','proud','glad','upset','guilty','calm','crazy','mad','bored','jealous',
  'lonely','wrong','correct','lucky','easy','fun','weird','strange','comfortable',
  // 动词（形象可画）
  'bounce','shake','screw','rush','hurry','touch','hit','knock','crash','throw','rub','pull',
  'push','press','close','shut','fit','enter','fill','pump','spill','spray','wipe','quit',
  'arrive','reach','fix','set','begin','happen','break','crack','tear','cut','bend','fold',
  'twist','stretch','spread','grow','kick','skip','cry','kiss','blow','cough','breathe','bleed',
  'wake','relax','hurt','injure','cure','inject','bake','fry','drive','measure','dig','hide',
  'sell','pay','spend','invite','rent','fight','steal','cheat','invest','rob','marry','divorce',
  'borrow','lend','owe','bet','celebrate','ride','lie','climb','beat','hug','sit','stand',
  'smell','taste','enjoy','hate','worry','die','burn','boil','skate','shoot','be','go','come',
  'impress','attract','suffer','bless','thrill','shock','bother','annoy','observe','respect',
  'desire','trust','risk','marry2',
]);
const NUM_WORDS = { zero:'0', hundred:'100', thousand:'1000', million:'1M', billion:'1B' };
const SKIP_POS = new Set(['副词','连词','感叹词','代词','冠词','疑问代词','限定词','事物关系','静态位置','动态位置']);
const ABSTRACT_POS = new Set(['世故型动词','抽象名词']);

const out = {}, aiPool = [];
let nSkip = 0, nNum = 0, nL = 0, nAI = 0;
for (const w of wlList) {
  const { word, pos } = w;
  if (NUM_WORDS[word]) { out[word] = { NUM: NUM_WORDS[word] }; nNum++; continue; }
  if (/^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)$/.test(word)) {
    const n = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'].indexOf(word) + 1;
    out[word] = { NUM: n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th') }; nNum++; continue;
  }
  if (SKIP_POS.has(pos)) { out[word] = { SKIP: 1 }; nSkip++; continue; }
  const al = ALIAS[word];
  if (al && al !== 'AI-KEEP' && lucide.has(al)) { out[word] = { L: al }; nL++; continue; }
  if (!al && lucide.has(word)) { out[word] = { L: word }; nL++; continue; }
  if (!al && lucide.has(word + 's')) { out[word] = { L: word + 's' }; nL++; continue; }
  if (AILI.has(word)) { out[word] = { AI: 1 }; nAI++; aiPool.push(word); continue; }
  // 剩余（世故动词/抽象名词中不在白名单的 + 评价形容词 + 功能词）：badge 兜底
  out[word] = { SKIP: 1 }; nSkip++;
}
fs.writeFileSync(path.join(D, 'l2-icon-map.json'), JSON.stringify(out, null, 0));
fs.writeFileSync(path.join(D, 'ai-pool.json'), JSON.stringify(aiPool, null, 0));
console.log(`total ${wlList.length}: SKIP ${nSkip} / NUM ${nNum} / L ${nL} / AI ${nAI}`);
console.log('AI pool (' + aiPool.length + '):', aiPool.join(' '));
