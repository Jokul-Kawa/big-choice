// Offline routing & smart option extractor for free-form custom sentences (no AI required).
// Prevents non-job decisions ("去上海陪对象还是留成都", "要不要花20万环游世界") from being misrouted
// into the job-change pack, and pre-fills world names, city tiers, costs, work rhythm and traits
// automatically so players get genuinely differentiated worlds even without connecting AI.
import type { Tier } from '../locale-cn.ts';
import { cityTierOf } from './jobSentence.ts';
import type { CustomWorldSpec } from './customTemplates.ts';

const JOB_SIGNALS = /跳槽|换工作|换份工作|换个工作|新工作|留下来|老东家|大厂|互联网|字节|阿里|腾讯|美团|拼多多|华为|外企|国企|央企|事业单位|创业公司|offer|月薪|工资|薪资|薪水|涨薪|降薪|加薪|年薪|年包|总包|996|加班|通勤|裁员|升职|职级|下家|转正|职场|外包|现公司|新公司|找工作/i;

/** True when a sentence is clearly about switching / keeping a job (Pack 1). */
export function isJobSentence(s: string): boolean {
  return JOB_SIGNALS.test(s);
}

const KNOWN_CITIES = [
  '北京', '上海', '广州', '深圳',
  '杭州', '成都', '武汉', '南京', '苏州', '西安', '重庆', '天津', '长沙', '郑州', '东莞', '无锡', '宁波', '青岛', '合肥',
  '厦门', '福州', '济南', '沈阳', '大连', '哈尔滨', '长春', '昆明', '南昌', '南宁', '贵阳', '太原', '石家庄', '兰州', '佛山', '珠海', '温州', '常州', '泉州', '烟台', '徐州',
];

const LIFESTYLE_TIER4 = ['大理', '丽江', '威海', '景德镇', '阳朔', '鹤岗', '三亚', '海南', '乳山', '北海', '桂林', '县城', '老家', '乡下', '农村', '小镇'];

function findCities(s: string): Array<{ name: string; tier: Tier; idx: number }> {
  const out: Array<{ name: string; tier: Tier; idx: number }> = [];
  for (const name of KNOWN_CITIES) {
    const idx = s.indexOf(name);
    if (idx >= 0) {
      const tier = cityTierOf(name);
      if (tier) out.push({ name, tier, idx });
    }
  }
  for (const name of LIFESTYLE_TIER4) {
    const idx = s.indexOf(name);
    if (idx >= 0) out.push({ name, tier: 4, idx });
  }
  return out.sort((a, b) => a.idx - b.idx);
}

function cleanOptionName(raw: string): string {
  return raw
    .replace(/^[\s，,。；;：:？?!！、"'“”‘’()（）]+/, '')
    .replace(/^(?:我现在|目前|现在|最近|请问|想问下?|我在纠结|纠结|犹豫|不知道|到底|究竟|是|该不该|要不要|应不应该|值不值得|能不能|应该)+/, '')
    .replace(/[，,。；;？?!！]+.*$/, '')
    .replace(/(?:好不好|好呢|呢|吗|啊|呀|吧)+$/, '')
    .trim()
    .slice(0, 12);
}

function parseMoneyUnit(numStr: string, unit: string): number {
  const v = parseFloat(numStr);
  if (!Number.isFinite(v) || v < 0) return 0;
  if (unit === '万' || unit === 'w' || unit === 'W') return Math.round(v * 10000);
  if (unit === '千' || unit === 'k' || unit === 'K') return Math.round(v * 1000);
  return Math.round(v);
}

/** Applies smart offline heuristics to a single option based on its label & clause so two worlds feel distinct without AI. */
function enrichWorldOffline(spec: CustomWorldSpec, text: string, hints: string[]): void {
  const notes = { ...(spec.notes ?? {}) };

  // Explicit monthly / yearly income mention inside this option text
  const mPay = text.match(/(?:月薪|月入|工资)\s*(\d+(?:\.\d+)?)\s*(万|w|W|千|k|K|元)?/);
  if (mPay) {
    const unit = mPay[2] || (Number(mPay[1]) <= 20 ? '万' : '元');
    const v = parseMoneyUnit(mPay[1], unit);
    if (v >= 1500 && v <= 200_000) {
      spec.income = v;
      notes.income = `从描述中读到：月收入约 ${v} 元`;
      hints.push('收入');
    }
  } else {
    const yPay = text.match(/(?:年薪|年包|总包)\s*(\d+(?:\.\d+)?)\s*(万|w|W)/);
    if (yPay) {
      const m = Math.round(parseMoneyUnit(yPay[1], yPay[2]) / 12);
      if (m >= 1500 && m <= 200_000) {
        spec.income = m;
        notes.income = `从描述中读到：年包折合月均约 ${m} 元`;
        hints.push('收入');
      }
    }
  }

  // Work rhythm & commute cues
  if (/996|高强度|拼命|猛加班|卷/.test(text)) {
    spec.hours = spec.hours ?? 60;
    spec.feeling = spec.feeling ?? 'stressed';
    notes.hours = notes.hours ?? '自动估算：高强度加班节奏（约60小时/周）';
    hints.push('节奏');
  } else if (/双休|准点|朝九晚五|清闲|轻松|不加班/.test(text)) {
    spec.hours = spec.hours ?? 40;
    spec.feeling = spec.feeling ?? 'happy';
    notes.hours = notes.hours ?? '自动估算：标准双休节奏（约40小时/周）';
    hints.push('节奏');
  }

  if (/远程|居家|在家办公|数字游民|自由职业|自媒体|做博主|独立开发/.test(text)) {
    spec.commute = 0;
    notes.commute = notes.commute ?? '自动估算：居家/远程，通勤 0 分钟';
  }

  // Semantic archetype cues per option
  if (/自媒体|自由职业|做博主|做UP主|独立开发|接私活|接单/.test(text)) {
    spec.startAfter = spec.startAfter ?? 3;
    spec.startKind = spec.startKind ?? 'start';
    spec.outKind = spec.outKind ?? 'build';
    spec.stability = spec.stability ?? 'unstable';
    spec.hours = spec.hours ?? 44;
    spec.feeling = spec.feeling ?? 'happy';
    notes.stability = notes.stability ?? '自动估算：自由职业收入波动大';
    hints.push('自由职业特征');
  } else if (/开民宿|开店|开咖啡|开馆|摆摊|创业|做生意|合伙开/.test(text)) {
    spec.oneOff = spec.oneOff ?? -120000;
    spec.startAfter = spec.startAfter ?? 4;
    spec.startKind = spec.startKind ?? 'start';
    spec.outKind = spec.outKind ?? 'build';
    spec.hours = spec.hours ?? 58;
    spec.commute = spec.commute ?? 15;
    spec.incomeFactor = spec.incomeFactor ?? 1.2;
    spec.stability = spec.stability ?? 'unstable';
    notes.oneOff = notes.oneOff ?? '自动估算：开店/创业启动资金约12万';
    notes.stability = notes.stability ?? '自动估算：自己经营收入起伏大';
    hints.push('创业特征');
  } else if (/读博|博士/.test(text)) {
    spec.startAfter = spec.startAfter ?? 36;
    spec.startKind = spec.startKind ?? 'search';
    spec.outKind = spec.outKind ?? 'study';
    spec.incomeFactor = spec.incomeFactor ?? 1.4;
    spec.oneOff = spec.oneOff ?? -20000;
    notes.startAfter = notes.startAfter ?? '自动估算：读博阶段约3年，毕业后起薪更高';
    hints.push('读博路径');
  } else if (/出国|留学|海外|英国|香港|澳洲|新加坡|美国|日本/.test(text)) {
    spec.oneOff = spec.oneOff ?? -250000;
    spec.startAfter = spec.startAfter ?? 12;
    spec.startKind = spec.startKind ?? 'search';
    spec.outKind = spec.outKind ?? 'study';
    spec.incomeFactor = spec.incomeFactor ?? 1.3;
    spec.focus = spec.focus ?? 'abroad_go';
    notes.oneOff = notes.oneOff ?? '自动估算：海外学费及准备约25万';
    hints.push('海外路径');
  } else if (/体制|考编|研究所|国企|事业|高校|老师|教师/.test(text)) {
    spec.hours = spec.hours ?? 40;
    spec.stability = spec.stability ?? 'stable';
    spec.incomeFactor = spec.incomeFactor ?? 0.85;
    if (/体制|考编|公务员|事业/.test(text)) spec.jobKind = spec.jobKind ?? 'civil';
    notes.stability = notes.stability ?? '自动估算：岗位稳定、节奏较规律';
    hints.push('稳定岗位');
  } else if (/大厂|外企|投行|咨询|互联网/.test(text)) {
    spec.hours = spec.hours ?? 54;
    spec.incomeFactor = spec.incomeFactor ?? 1.3;
    notes.income = notes.income ?? '自动估算：高薪平台，收入约高三成但工时更长';
    hints.push('高薪平台');
  } else if (/陪对象|伴侣|另一半|同城|团聚/.test(text)) {
    spec.oneOff = spec.oneOff ?? -6000;
    spec.newJob = true;
    spec.feeling = spec.feeling ?? 'happy';
    spec.focus = spec.focus ?? 'relocate_move';
    notes.oneOff = notes.oneOff ?? '自动估算：跨城搬家与安顿约6000元';
    notes.feeling = notes.feeling ?? '自动估算：结束异地后日常幸福感更高';
    hints.push('搬迁团聚');
  } else if (/环游|旅居|躺平|退休|休息|gap|歇/i.test(text)) {
    spec.feeling = spec.feeling ?? 'happy';
    notes.feeling = notes.feeling ?? '自动估算：节奏放慢、身心更松弛';
    hints.push('慢生活');
  }

  if (Object.keys(notes).length > 0) spec.notes = notes;
}

export interface CustomSentenceReading {
  question: string;
  cityTier?: Tier;
  hasPartner?: boolean;
  horizonYears?: 3 | 5 | 10;
  worlds: CustomWorldSpec[];
  /** Human-readable Chinese note describing what the offline smart parser understood (when non-trivial). */
  smartSummary?: string;
}

/**
 * Extracts 2–3 world names and smart offline cost/duration/city/archetype hints from a free-form Chinese decision sentence.
 */
export function readCustomSentence(raw: string): CustomSentenceReading {
  const s = raw.trim();
  if (!s) {
    return { question: '', worlds: [{ name: '选项一' }, { name: '选项二' }] };
  }

  const clauses = s.split(/[，,。；;]/).map((c) => c.trim()).filter(Boolean);
  const sepRe = /\s*(?:还是|或者|抑或|\bvs\.?\b)\s*/i;
  const choiceClause = clauses.find((c) => sepRe.test(c)) ?? clauses[0] ?? s;

  let rawParts: string[] = [];
  let names: string[] = [];
  if (sepRe.test(choiceClause)) {
    rawParts = choiceClause.split(sepRe).map((p) => p.trim()).filter(Boolean);
    const parts = rawParts.map(cleanOptionName).filter(Boolean);
    const uniq: string[] = [];
    const uniqRaw: string[] = [];
    parts.forEach((p, idx) => {
      if (!uniq.includes(p)) { uniq.push(p); uniqRaw.push(rawParts[idx] ?? p); }
    });
    if (uniq.length >= 2) { names = uniq.slice(0, 3); rawParts = uniqRaw.slice(0, 3); }
  }

  if (names.length < 2) {
    const yn = s.match(/(?:要不要|该不该|值不值得|应不应该|想不想|打算)\s*([^，,。；;？?!！]+)/);
    if (yn) {
      const action = cleanOptionName(yn[1]);
      if (action) { names = ['保持现状', action]; rawParts = ['保持现状', yn[1]]; }
    }
  }

  if (names.length < 2) {
    const brief = cleanOptionName(choiceClause);
    names = ['保持现状', brief || '新选择'];
    rawParts = ['保持现状', choiceClause];
  }

  const cities = findCities(s);
  const hints: string[] = [];
  const worlds: CustomWorldSpec[] = names.map((name, i) => {
    const spec: CustomWorldSpec = { name };
    const localCity = findCities(rawParts[i] ?? name)[0];
    if (localCity) {
      spec.tier = localCity.tier;
      hints.push(`${localCity.name}消费水平`);
    }
    enrichWorldOffline(spec, rawParts[i] ?? name, hints);
    return spec;
  });

  // Extract obvious one-off spend hint ("花30万", "投入15万", "预算8万") and apply to the new choice (world B).
  const spend = s.match(/(?:花|投入|投|交|付|预算|准备|成本|学费|首付)\s*(\d+(?:\.\d+)?)\s*(万|w|W|千|k|K|元)/);
  if (spend) {
    const amt = parseMoneyUnit(spend[1], spend[2]);
    if (amt >= 1000 && amt <= 5_000_000) {
      worlds[1].oneOff = -amt;
      worlds[1].notes = { ...worlds[1].notes, oneOff: `从你的描述中读到：一次性花约 ${spend[1]}${spend[2]}` };
      hints.push(`一次性投入 ${spend[1]}${spend[2]}`);
    }
  }

  // Extract obvious no-income / gap duration ("半年没收入", "6个月脱产", "1年不工作").
  const gap = s.match(/(半|\d+)\s*(个?月|年)\s*(?:没收入|没有收入|无收入|脱产|不工作|休息|读书|环游)/);
  if (gap) {
    const num = gap[1] === '半' ? 0.5 : Number(gap[1]);
    const months = Math.min(36, Math.max(1, Math.round(gap[2] === '年' ? num * 12 : num)));
    worlds[1].startAfter = months;
    worlds[1].outKind = /读博|读书|学习|进修|上课/.test(s) ? 'study' : /休息|环游|旅游|旅行|陪|休养|放松|gap|不工作/i.test(s) ? 'rest' : 'build';
    worlds[1].notes = { ...worlds[1].notes, startAfter: `从你的描述中读到：前 ${months} 个月没有收入` };
    hints.push(`前 ${months} 个月无收入`);
  }

  const hy = s.match(/(?:看|规划|未来)\s*(3|5|10)\s*年/);
  const horizonYears = hy ? (Number(hy[1]) as 3 | 5 | 10) : undefined;
  const hasPartner = /对象|伴侣|另一半|结婚|女友|男友|老公|老婆|异地恋|夫妻|俩人/.test(s) ? true : undefined;
  if (hasPartner) hints.push('有伴侣');

  const uniqHints = [...new Set(hints)].slice(0, 4);
  const smartSummary = uniqHints.length > 0
    ? `无需 AI，已自动识别：${uniqHints.join(' · ')}（灰字参数均可随时微调）`
    : undefined;

  return {
    question: s,
    cityTier: cities[0]?.tier,
    hasPartner,
    horizonYears,
    worlds,
    smartSummary,
  };
}
