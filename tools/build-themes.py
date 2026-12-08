# -*- coding: utf-8 -*-
"""主题背诵模式数据层：给 words.json 加词级 th/fam 标注，生成 themes.json（groups+conf）。

用法：python3 tools/build-themes.py
纯本地标注，不调任何 API。来源：2026-12-07 会话 r1-r4 勘测定稿（docs/2026-12-07-主题背诵模式-设计.md）。

⚠️ 本脚本会重建 groups（词类回到 5 大类）并重建 fam/conf —— 改词表/词根后必须按全链条顺序跑：
  1. python3 tools/build-themes.py          （本脚本：重建 groups/fam/conf + th 标注）
  2. node tools/fam-trim-gen.cjs            （roots 变了才需要：重算同根冗余 trim 表，源头全量）
  3. python3 tools/build-themes.py          （按新 trim 表过滤 fam）
  4. node tools/roots-build.cjs             （补回 roots 表 —— 本脚本会冲掉它）
  5. node tools/type-split/type-split-build.cjs  （词类 5 大类拆 48 子组 —— 实锤 2026-12-08：
     没跑这步，重跑本脚本就把 48 子组冲回 5 大类，词类 tab 只剩 5 行）
  6. node tools/conf-build.cjs               （conf 注入 = conf-final.json 182 人工对 + conf-extra.json 140 自动挖掘对 = 322 —— 实锤 2026-12-08 同款：
     本脚本内置 CONF 只有老 26 对，重跑就把全量冲回 26）
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---- 24 组定稿（19 场景 scene + 5 类型 type），一词可属多组 ----
# 图标借用词表词条的现成 icons.json 图标（风格统一、零新数据），绘制端从 ICON_PATHS 取
GROUPS = [
    ('动物', 'scene', 'animal'), ('食物', 'scene', 'apple'),
    ('身体健康', 'scene', 'heart'), ('家庭与人', 'scene', 'family'),
    ('学校学习', 'scene', 'school'), ('家与家居', 'scene', 'house'),
    ('服装', 'scene', 'shirt'), ('城市场所', 'scene', 'city'),
    ('交通出行', 'scene', 'car'), ('自然天气', 'scene', 'cloud'),
    ('运动游戏', 'scene', 'ball'), ('时间日常', 'scene', 'clock'),
    ('科技媒体', 'scene', 'robot'), ('职业', 'scene', 'doctor'),
    ('音乐艺术', 'scene', 'music'), ('购物金钱', 'scene', 'money'),
    ('社会规则', 'scene', 'community'), ('颜色数字', 'scene', 'color'),
    ('科学与测量', 'scene', 'science'),
    ('动作', 'type', 'run'), ('功能词', 'type', 'letter'),
    ('外观描述', 'type', 'eye'), ('思考认知', 'type', 'brain'),
    ('感受性格', 'type', 'happy'),
]

T = {
'动物': 'animal bear bee bird bull bunny butterfly cat chicken cow dinosaur dog duck elephant fish frog fox giraffe goat hen horse insect kitten lion monkey pig puppy rabbit reptile sheep snake spider tiger wing fur mouse tail',
'食物': 'apple banana bean beef bread breakfast butter cake candy carrot chocolate coffee cream dessert dinner drink egg fish food fruit grape hamburger juice junk lunch milk noodle noodles onion pie pizza rice salad salt sandwich sauce soup steak strawberry sugar sushi sweet tomato vegetable water watermelon meal yum barbecue lettuce pear dish bitter sour spicy raw delicious tender oil orange bar alcohol meat potato tea menu ingredient chopsticks',
'身体健康': 'arm body bone brain breast chest breathe cough ear eye finger foot hair hand head heart knee leg lung mouth muscle nail neck nose skin stomach shoulder tongue throat tooth sweat bleed blind fever flu ill medicine sick hurt healthy hungry thirsty pain sore pill disease treatment cure nerve pregnant diet emergency asleep face condition physical strength sight cancer',
'家庭与人': 'aunt baby boy brother child children cousin dad daughter family father girl grandpa grandma grandmother grandfather grandparent husband kid lady madam man mom mother mum parent parents people person sir sister uncle wife woman neighbor human gentleman friend friendship son couple born',
'学校学习': 'blackboard book bookstore class classroom crayon desk eraser grade homework lesson library math pupil school schoolbag science student study subject teach teacher test learn read write draw pen pencil ruler university unit education story storybook novel language grammar words spell pronounce translate notebook note background diary skill task paper material tense',
'家与家居': 'bath bathroom bed bedroom bowl box chair couch cup door fork fridge furniture glass key knife light mirror pan plate pot roof room sofa spoon table towel tub wall window carpet house kitchen garden bag bottle basket brush board screw tool tube wire pipe tap switch alarm floor container stuff object property plastic tape shower chain bell',
'服装': 'belt cap clothes coat dress glove jacket jeans pants shirt shoe shoes skirt sweater suits underwear uniform watch scarf sock button pocket hat helmet glasses sunglasses jewelry lipstick perfume cosmetics umbrella cloth ring shorts zip',
'城市场所': 'bridge cinema city hospital hotel library market museum park restaurant shop store street supermarket zoo factory office station farm playground road town village place corner court square building canada center world crossing sign seat service exhibition',
'交通出行': 'bicycle boat bus car ferry motorcycle plane ship subway taxi train truck vehicle wheel ticket travel trip journey drive driver traffic transport map direction speed engine gear brake tire adventure',
'自然天气': 'air cloud cloudy cold cool forest grass heat hot ice moon rain rainy snow snowman snowy star summer sun sunny temperature warm weather wind windy winter sky sea river lake mountain hill island field wood plant tree flower leaf stone ground space planet nature environment spring autumn season fire east north south west bacteria bamboo smoke cave universe branch root wild crop noise',
'运动游戏': 'ball basketball club dance dancing football game golf skate soccer sport sports swim exercise race team coach play playground kite sled picnic toy doll fun activity compete contest trick score goal prize',
'时间日常': 'afternoon april august autumn birthday day december february friday january july june march monday morning november october saturday september sunday thursday tuesday wednesday weekend today tomorrow tonight yesterday time night noon clock early late schedule date past future forever evening moment age ago now next last just already yet soon due end event occasion period urgent shift party year',
'感受性格': 'afraid angry annoy awake awful bored calm crazy curious excited glad happy horrible lonely mad shy sad surprise tired upset worry brave confident generosity generous honest jealous kind kindness lazy polite rude serious strict stupid funny patient aggressive clever smart friendly love hate hope feel feeling emotion mood shame guilty gratitude courage independence patience perseverance personality proud soul spirit alive care character comfortable confidence confused disappointed fool freak habit helpful incredible interested joke lost lovely lucky nice ready shock sorry stress thrill trouble trust violent welcome favourite gross fine dear successful tough',
'外观描述': 'beautiful big bright clean clear cute dry fat flat full heavy high huge little long low medium narrow old pretty rich short slim small tall thin tight ugly wet young strong thick weak fast slow free fresh new smooth soft solid rough sharp shallow dull plain simple modern bad good great amazing terrible excellent perfect wonderful weird strange sexy typical formal casual special specific common normal regular general particular extra popular curved straight round blank bare dark deep wide loose hard tender loud quiet true false fake main complicated different equal busy necessary important worth empty apart appearance blunt dirty firm mess pure shape size position side middle edge line diamond',
'动作': 'accept act add agree allow answer arrive ask bake be become beg begin bend bleed blow boil borrow break breathe bring build burn buy call carry celebrate change charge check choose clean climb climbing close collect color cook count cover crack crash cry cut dance draw dream drink drive drop eat feel fight fill find finish fit fix fly fold follow forget fry get give go grow guess handle happen hate have hear hide hit hold hope hug hurt imagine inject injure invite jump keep kick kiss knock laugh lay lead learn leave lend lick lift like listen live load lock look lose love make marry measure meet miss mix move need notice observe open owe own pack paint pass pay pick plan play point practice pretend press pull pump push put raise reach read relax remember rent report rest retire ride ring rise risk rob roll rub rule run rush save say search see sell send separate share shake shoot shop shout show shut sing sink sit skate skip sleep smell smile smoke solve spend spill split spoil spray spread stand start stay step stick stop stretch study suck suffer support surprise swim take talk taste teach tear tell think throw tie touch travel treat turn twist understand use visit vote wait wake walk want warn wash waste watch wear wipe wish wonder work worry write win affect apply appreciate argue arrangement attack attract beat bet blame bless bounce bother cancel cheat claim complain complete confirm connect control copy create damage dare deal deserve die dig direct distract disturb divide discover do enjoy enter entertain examine excuse express fail hire impress improve insist inspire interrupt interview introduce invent involve join limit link list manage mark match matter offer pardon please praise prepare process progress project promise promote qualify quit rank rate reduce suspect thank try depend develop succeed come communicate hurry lie mean ruin settle speak ignore cross encourage fall help',
'功能词': 'a an the this that these those it its he she we they him her us them your their mine there here what where when who why how which whose yes no ok bye hello well and but or if because than then very too also always usually often sometimes never again about above across after against along among around aside at away back before behind below beside besides between beyond by down during each everywhere for from in inside near off on out outside over per since till to toward under unless up within without all another any anything both ever every few many more much other some such though whole while bottom top front left right of otherwise so thing still through together whether will shall can may might must dare maybe perhaps probably extremely certainly actually recently finally immediately eventually suddenly gradually especially neither yet absolutely almost alone as available best despite difficult easy efficient either else enough even except forth his including instead let local only our part quite really same seem slight state sure wow with you far should',
'思考认知': 'ability accept according account advantage agree analyze answer believe choose consider decide desire doubt expect explain fact guess idea imagine imagination information intelligence know knowledge logic memory mental mind mistake question reason remember thought understand wisdom wonder attention benefit clue correct discover evidence example experience experiment explore focus include judge detail quality sense case behavior chance challenge form course instruction level issue principle problem purpose secret situation standard strategy theory topic view way suggestion pattern belong cause compare core curiosity effect exact factor familiar feature opportunity option perspective philosophy possibility possible potential power real result source structure wrong effort psychology',
'颜色数字': 'black blue brown green pink red white yellow gold one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty eighty hundred million billion thousand zero first second third fourth fifth twelfth twentieth thirtieth half double average group lot piece percentage sample series single total number set',
'科学与测量': 'energy electricity chemical liquid powder gas sound force weight inch meter gram degree pound scale mineral nutrient vitamin protein amount angle data balance base figure science distance measurement',
'科技媒体': 'blog camera computer document email internet network robot screen telephone tv video web radio program device update system film channel advertisement message letter envelope post text record news invention type equipment',
'职业': 'boss coach doctor driver engineer farmer judge lawyer nurse professor teacher job career business hire company guard meeting professional qualify',
'音乐艺术': 'art album concert music opera piano song paint photo picture color festival show tone voice volume drama design fashion style cartoon exhibition fan harmony magic performance treasure',
'购物金钱': 'buy sell pay cost money dollar price cash credit salary sale cheap expensive customer budget income invest insurance tax deposit loan bill card gift order poor profit trade',
'社会规则': 'law government rule discipline responsibility permission economy industry international national community organization organize tradition culture history politics policy crime peace safe dangerous security public charity wedding funeral ceremony christmas holiday vacation army authority legal duty religion relation relative divorce engagement generation volunteer society ancient native role staff award fair fault favor freedom manner proper privilege respect threat steal',
}

# ---- 增量扩展：tools/themes-extra.json（L4-L7 新词归类，6 分片 agent 产出合并）----
# 结构：{"组名": ["词"...], "_skip": ["真无处安放的词"]}；存在即并入 T，_skip 作为校验 2 豁免
EXTRA_PATH = os.path.join(ROOT, 'tools', 'themes-extra.json')
SKIP = set()
if os.path.exists(EXTRA_PATH):
    _extra = json.load(open(EXTRA_PATH))
    for _gid, _ws in _extra.items():
        if _gid == '_skip':
            SKIP = set(_ws)
            continue
        T[_gid] = (T.get(_gid, '') + ' ' + ' '.join(_ws)).strip()

# ---- 词族 fam（基座 19 对 + tools/fam-final.json 增量：后缀规则提取 + 人工排除假阳性）----
FAM = [
    ('teach', 'teacher'), ('drive', 'driver'), ('farm', 'farmer'),
    ('build', 'building'), ('engine', 'engineer'), ('direct', 'direction'),
    ('invent', 'invention'), ('measure', 'measurement'), ('treat', 'treatment'),
    ('kind', 'kindness'), ('help', 'helpful'), ('wonder', 'wonderful'),
    ('friend', 'friendly'), ('love', 'lovely'), ('feel', 'feeling'),
    ('climb', 'climbing'), ('dance', 'dancing'), ('cross', 'crossing'),
    ('meet', 'meeting'),
]
FAM_EXTRA_PATH = os.path.join(ROOT, 'tools', 'fam-final.json')
if os.path.exists(FAM_EXTRA_PATH):
    _seen = set(map(tuple, FAM))
    for _p in json.load(open(FAM_EXTRA_PATH)):
        _t = tuple(_p)
        if _t not in _seen:
            _seen.add(_t)
            FAM.append(_t)

# 同根冗余对裁剪（fam-trim-gen.cjs 生成：两词同一词根 → 词根局必带出对照，fam 入口重复）— 2026-12-08
FAM_TRIM_PATH = os.path.join(ROOT, 'tools', 'fam-trim.json')
if os.path.exists(FAM_TRIM_PATH):
    _trim = set(map(tuple, json.load(open(FAM_TRIM_PATH))))
    FAM = [p for p in FAM if tuple(p) not in _trim]

# ---- 混淆对 conf（音形近对照，两侧都在词表才写入 themes.json）----
CONF = [
    ('their', 'there'), ('quite', 'quiet'), ('then', 'than'),
    ('to', 'too'), ('to', 'two'), ('hear', 'here'), ('see', 'sea'),
    ('meet', 'meat'), ('right', 'write'), ('know', 'no'),
    ('for', 'four'), ('sun', 'son'), ('where', 'wear'),
    ('brake', 'break'), ('whether', 'weather'), ('peace', 'piece'),
    ('through', 'thought'), ('ride', 'read'), ('ship', 'sheep'),
    ('cat', 'cut'), ('big', 'pig'), ('fun', 'fan'),
    ('thing', 'think'), ('sing', 'wing'), ('its', "it's"),
    ('be', 'bee'), ('two', 'too'),
]

def main():
    words = json.load(open(os.path.join(ROOT, 'words.json')))
    wset = {}
    for i, w in enumerate(words):
        wset.setdefault(w['word'], []).append(i)

    # 标注表 → 词（一词可属多组，如 fish ∈ 动物+食物）
    th_of = {}
    for gid, _, _ in GROUPS:
        for w in T[gid].split():
            lst = th_of.setdefault(w, [])
            if gid not in lst: lst.append(gid)
    fam_of = {}
    for a, b in FAM:
        fam_of[a] = fam_of[b] = a  # 族 id = 词根词

    # 校验 1：列了但词表没有
    miss = sorted(w for w in th_of if w not in wset)
    if miss:
        sys.exit(f'表内不命中(标注列错/词表没有): {miss}')
    # 校验 2：词表有但没归组（_skip 豁免——真无处安放的词，如极边缘专名）
    rest = sorted(w for w in wset if w not in th_of and w not in SKIP)
    if rest:
        sys.exit(f'未归组 {len(rest)} 词: {rest}')
    # 校验 3：组图标借用词在 icons.json 且 paths 非空（computer/spell 是空 paths 实锤，2026-12-08）
    have_icons = json.load(open(os.path.join(ROOT, 'icons.json')))
    for gid, _, icon in GROUPS:
        if not have_icons.get(icon, {}).get('paths'):
            sys.exit(f'组 {gid} 图标借用词 {icon} 在 icons.json 缺失或 paths 为空')
    # 校验 4：conf/fam 两侧在词表
    for a, b in CONF:
        for w in (a, b):
            if w not in wset:
                print(f'  [conf 丢弃] {a}/{b}: {w} 不在词表')
    for a, b in FAM:
        for w in (a, b):
            if w not in wset:
                print(f'  [fam 丢弃] {a}/{b}: {w} 不在词表')

    # 写回 words.json：加 th / fam（重复词条统一标注）
    for w, idxs in wset.items():
        for i in idxs:
            words[i]['th'] = th_of[w]
            if w in fam_of:
                words[i]['fam'] = fam_of[w]
    with open(os.path.join(ROOT, 'words.json'), 'w') as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
        f.write('\n')

    # 写 themes.json：groups 元数据 + conf/fam 对表（两侧齐全才收）— fam 供主题页「词族」tab 列入口
    conf_ok = [[a, b] for a, b in CONF if a in wset and b in wset]
    fam_ok = [[a, b] for a, b in FAM if a in wset and b in wset]
    themes = {
        'groups': [{'id': gid, 'kind': kind, 'icon': icon} for gid, kind, icon in GROUPS],
        'conf': conf_ok,
        'fam': fam_ok,
    }
    with open(os.path.join(ROOT, 'themes.json'), 'w') as f:
        json.dump(themes, f, ensure_ascii=False, indent=1)
        f.write('\n')

    # 统计
    n_words = len(wset)
    print(f'词表去重 {n_words} 词，归组覆盖 {len(set(th_of) & set(wset))}/{n_words}')
    print(f'词族 fam: {len(FAM)} 对 → {len(set(w for p in FAM for w in p if w in wset))} 词标注')
    print(f'混淆对 conf: {len(conf_ok)} 对写入')
    print(f'词族对 fam: {len(fam_ok)} 对写入')
    for gid, kind, _ in GROUPS:
        print(f'  [{kind}] {gid}: {len(set(w for w in T[gid].split() if w in wset))}')

if __name__ == '__main__':
    main()
