// story.js — the canon of 《伪星 K-11：它在借我们的梦醒来》 (EX-211).
//
// Every fact in this file is law for the rest of the game: the resource
// table, the crew roster, the day each revelation lands, and the words of
// the captain's log.  The simulation reads beats from here; the renderer
// never invents story text of its own.

export const MISSION = {
  code: 'EX-211',
  shipName: '候鸟号',
  shipRoman: 'HOUNIAO',
  campName: '候鸟巢',
  planetName: 'K-11',
  region: '船底座暗区',
  crewSize: 11,
  plannedDays: 365,
  finalDay: 58,
  startYear: 2217,
};

// The six resources are the ark's memory, weighed exactly.  `target` is the
// total the sector holds; the world generator must hand out precisely this
// much across its mining sites, and the tests hold it to that.
export const RESOURCES = [
  { id: 'core', name: '熔核晶', unit: 'kg', target: 9400, truth: '沉睡者的体温' },
  { id: 'silver', name: '雷暴银', unit: 'kg', target: 2750, truth: '冻住的神经信号' },
  { id: 'iron', name: '星骸铁', unit: 'kg', target: 18200, truth: '上一文明的骨架' },
  { id: 'ice', name: '等离子冰', unit: 'L', target: 44000, truth: '凝固的梦境溶剂' },
  { id: 'dust', name: '梦尘', unit: 'g', target: 612, truth: '被磨碎的梦的残渣' },
  { id: 'sand', name: '逆时砂', unit: '粒', target: 96, truth: '每天被偷走的那一秒' },
];

export function resourceById(id) {
  return RESOURCES.find((r) => r.id === id) || null;
}

// Eleven crew, named and posted.  Three of them do not come home.
export const CREW = [
  { name: '船长', post: '舰长 · 本日志执笔人', fate: 'escape' },
  { name: '副官', post: '大副 · 档案与日志夹层保管人', fate: 'escape' },
  { name: '阿凯', post: '地质组 · 熔核晶采样', fate: 'stay' },
  { name: '老周', post: '轮机室值班员', fate: 'stay' },
  { name: '船医', post: '医疗舱 · 视网膜成像', fate: 'escape' },
  { name: '领航员', post: '星图与航线', fate: 'escape' },
  { name: '通讯官', post: '深空监听阵列', fate: 'escape' },
  { name: '钻探组长', post: '峡谷钻探队', fate: 'stay' },
  { name: '采样员', post: '货舱与配给清点', fate: 'escape' },
  { name: '动力工程师', post: '引擎与跃迁', fate: 'escape' },
  { name: '记录员', post: '勘探日志誊抄', fate: 'escape' },
];

export const CREW_STAYING = CREW.filter((c) => c.fate === 'stay').map((c) => c.name);
export const CREW_ESCAPING = CREW.filter((c) => c.fate === 'escape').map((c) => c.name);

// The nursery rhyme clarifies one fragment at a time.  Its last line is
// never heard whole in 58 days — it is only ever knocked, from inside a
// sealed cargo crate, by 612 grams of dream dust.
export const RHYME = {
  firstWordDay: 3,
  firstWord: '醒',
  secondWordDay: 52,
  secondWord: '走',
  secondLineDay: 23,
  fragments: ['醒', '走'],
  lastLine: '（从未听清 · 仅以敲击节律记录）',
};

// The line eleven captains wrote, identically, on the last page of their
// logs.  It closes the archive and opens the README.
export const CAPTAINS_WARNING = '不要相信这本日志。它是我写的，但不是我。';

// Story beats keyed by mission day.  `log` lines are appended to the
// captain's log when the day begins; `effect` names a simulation switch
// the world module interprets.  Days not listed are quiet flying days.
export const BEATS = [
  {
    day: 1,
    title: '着陆',
    log: [
      'D1：我是船长。这本日志只记录我亲眼所见——如果哪天字迹还是我的、内容却不是，请后来的人替我记住这一点。',
      '候鸟号落进船底座暗区。K-11，星图标注：无价值岩石行星。营地扎在峡谷口，命名「候鸟巢」。',
    ],
  },
  {
    day: 3,
    title: '童谣 · 第一个词',
    effect: 'rhymeFirstWord',
    log: [
      'D3 夜：深空监听阵列吐出的不再是遥测脉冲，而是一段用已灭绝古语吟唱的童谣。声线稚嫩得像刚学会呼吸的小女孩。',
      '风噪盖住了大半。只有最后一个字清晰得像贴在耳膜上：「醒。」',
    ],
  },
  {
    day: 9,
    title: '配给异常',
    effect: 'rationStarts',
    log: [
      'D9：无论派 3 人还是 11 人下井，无论作业 4 小时还是 16 小时，今天回收的矿石重量，分毫不差。',
      '采样员把一半矿石丢进岩浆河泄愤。我没拦——数字不对的时候，人总得做点什么。',
    ],
  },
  {
    day: 10,
    title: '总量恒定',
    effect: 'replenishRevealed',
    log: [
      'D10 清点：昨天丢进岩浆河的矿石，一克不少地回到了货舱。不是有人捞回来的——岩浆河没有底，只有进，没有出。',
      '这颗星球在强制补齐我们的库存。它要我们挖满某个数。',
    ],
  },
  {
    day: 15,
    title: '第 25 小时',
    effect: 'extraSecond',
    log: [
      'D15：原子钟校准无误。可午夜时所有计时器都在 23:59:60 微微一卡——一天，被塞进了第 25 个小时的第一秒。',
      '那一秒被提取出来，凝结成散发微凉光泽的砂。握着它的时候，指尖会闪过不属于自己的画面。',
    ],
  },
  {
    day: 19,
    title: '同一个梦 · 眼球晶石',
    effect: 'sharedDream',
    log: [
      'D19：全员在休眠舱里坠入同一个梦。一座纯白得刺眼的无窗城市。11 个人拼凑见闻——各自看到的街道、栏杆、窗框，拼起来是同一间房间的不同视角。',
      '我们只是借住在一具庞大躯体里的盲人，各自摸着一块皮肤。',
      '当晚，阿凯在玄武岩缝隙里切开一块熔核晶。晶体里渗出温热的血珠，整块晶石像一颗活过来的眼球，在他掌心眨了一下。',
      '医疗舱在阿凯的视网膜背面拍到一张人脸：闭着眼、嘴角微微上扬的陌生男人。时间戳，正是他切开晶石的那一秒。',
      '我们挖的根本不是矿。是沉睡文明凝固的梦。',
    ],
  },
  {
    day: 23,
    title: '童谣第二句 · 投票 9∶2',
    effect: 'rhymeSecondLine',
    log: [
      'D23：童谣在通风管道里唱出了第二句，词仍然听不清，只有调子比第一晚慢了半拍——像唱给将死之人的。',
      '是否中止勘探，全体投票：9∶2，继续。我投了继续。这是我一生最后悔的一票——这句话也是日志让我写的吗？',
    ],
  },
  {
    day: 35,
    title: '第 12 个人的脚印',
    effect: 'footprints',
    log: [
      'D35：营地外发现一串脚印，尺码不属于任何队员。从峡谷来，只进不出，止于候鸟号的舱门。',
      '货舱清点多出一项登记：来访者，1 名。我们是 11 个人。我们一直是 11 个人。',
    ],
  },
  {
    day: 40,
    title: '梦的真相 · 配给下降',
    effect: 'truthOfDreams',
    log: [
      'D40：拼完了。熔核晶是沉睡者的体温，雷暴银是冻住的神经信号，星骸铁是上一文明的骨架，等离子冰是梦境的溶剂，梦尘是磨碎的梦。',
      '采集，就是删除它的过去。我们每挖走一克，它就忘掉一段自己。难怪配给从今天起减半——它在疼。',
    ],
  },
  {
    day: 41,
    title: '停机坪 · 全面停工',
    effect: 'stoppage',
    log: [
      'D41：钻探队在深渊峡谷的岩壁上撞出 11 个整齐划一的停机坪，上面停着 11 艘彻底石化的历代飞船，船体与岩壁融为一体，宛如墓碑。',
      '全面停工。那本在漂流信标里捡到的《K-11 勘探日志》，正是它指引我们着陆、选址、开采、做梦、钻向地心。我们一直在照着剧本走。',
    ],
  },
  {
    day: 47,
    title: '方舟中枢',
    effect: 'arkCore',
    log: [
      'D47：K-11 根本不是行星——它是一艘伪装成行星的远古方舟。它唯一能做的，是提前写好一本剧本日志，丢在文明必经之路上。',
      '峡谷深处的中枢入口开了。里面是十一位历代船长的档案，一页一页，都写到第 58 天。',
    ],
  },
  {
    day: 52,
    title: '自己的声音 · 影子',
    effect: 'ownVoices',
    log: [
      'D52 深夜：通讯器自动接通。没有外星信号——只有 11 名队员自己的声音，用平静的语调向虚空汇报：「一切顺利。」',
      '轮机室里，老周转身去拿扳手，看见自己的影子没有贴在地板上，而是立在隔板上，正用影子的手指，一点一点抠着舱壁的铆钉。',
      '童谣唱出了第二个词：「走。」副官在日志夹层里发现第 7 任船长的笔迹——十一位历代船长的最后一页，写着完全相同的一句：',
      '「不要相信这本日志。它是我写的，但不是我。」',
    ],
  },
  {
    day: 58,
    title: '第 58 天 · 脱离',
    effect: 'finale',
    log: [
      'D58：没有熬到 365 天。候鸟号被迫提前启动紧急脱离程序，引擎在岩浆热浪中发出濒死的咆哮。',
      '为了扯断地心深处那根把全员意识抽干的梦境脐带，阿凯、老周和钻探组长留在了塌陷的峡谷里，用身体堵住了传导井。',
      '剩下的 8 个人活着跃迁出了暗区，却再也无法拥有完整的睡眠——每天多出的那一秒里，总有陌生人的记忆强行挤进来。',
      '跃迁刚稳住，货舱警报骤响。没有警报灯，只有沉闷的咚、咚、咚——封存的 612 克梦尘在金属箱里敲击舱壁，节奏正是那首童谣谁也没听清的最后一句。',
      '而在 K-11 的岩壁上，第 12 个停机坪刚刚冷却成形。候鸟号没有石化——它被收编了，悬停在那里，像刚苏醒的猎手，等下一批借宿者推开舱门。',
    ],
  },
];

export function beatForDay(day) {
  return BEATS.find((b) => b.day === day) || null;
}

// How much of the log the planet has quietly rewritten, as a function of
// the stockpile: the fuller the hold, the less of the log is still yours.
export const CREDIBILITY_STEPS = [
  { ratio: 0.0, value: 100, note: '日志可信度 100%——字迹与内容都还是我的。' },
  { ratio: 0.18, value: 87, note: '日志可信度 87%——有几页的措辞，我不记得写过。' },
  { ratio: 0.36, value: 71, note: '日志可信度 71%——誊抄员说，第 9 天的记录和他誊的不一样。' },
  { ratio: 0.54, value: 55, note: '日志可信度 55%——过半的页面，字迹是我的，句子不是。' },
  { ratio: 0.72, value: 38, note: '日志可信度 38%——它开始用第一人称写我没经历过的事。' },
  { ratio: 0.9, value: 19, note: '日志可信度 19%——这本日志在写它自己想让我们走完的路。' },
];

// The eleven petrified ships on the canyon wall, named only by their logs.
export const PETRIFIED_SHIPS = [
  '第 1 艘 · 日志止于第 58 天',
  '第 2 艘 · 日志止于第 58 天',
  '第 3 艘 · 日志止于第 58 天',
  '第 4 艘 · 日志止于第 58 天',
  '第 5 艘 · 日志止于第 58 天',
  '第 6 艘 · 日志止于第 58 天',
  '第 7 艘 · 留下夹层笔迹的那位船长',
  '第 8 艘 · 日志止于第 58 天',
  '第 9 艘 · 日志止于第 58 天',
  '第 10 艘 · 日志止于第 58 天',
  '第 11 艘 · 日志止于第 58 天',
];
