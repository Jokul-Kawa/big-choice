// No-AI sentence reader for the job pack (manual 8.5 fallback path). Pulls out only values the
// player actually wrote, each with the quote that supports it. Everything else stays a guess.
import type { Num } from '../../engine/types.ts';
import { SI_DEFAULT, type Tier } from '../locale-cn.ts';
import { cumulativeTax, payrollDeductions } from '../../engine/tax.ts';

export interface StatedWorld {
  grossMonthly?: Num;
  grossRatio?: { ratio: number; quote: string }; // "工资多25%": relative to world A
  workHoursPerWeek?: Num;
  commuteMinutesOneWay?: Num;
}
export interface SentenceReading {
  cityTier?: Tier;
  city?: string;
  traitsB?: string;
  traitsA?: string;
  a: StatedWorld;
  b: StatedWorld;
  quotes: string[];
}

const T1 = ['北京', '上海', '广州', '深圳'];
const N1 = ['杭州', '成都', '武汉', '南京', '苏州', '西安', '重庆', '天津', '长沙', '郑州', '东莞', '无锡', '宁波', '青岛', '合肥'];
const T2 = ['厦门', '福州', '济南', '沈阳', '大连', '哈尔滨', '长春', '昆明', '南昌', '南宁', '贵阳', '太原', '石家庄', '兰州', '佛山', '珠海', '温州', '常州', '泉州', '烟台', '徐州'];

/** City tier for a city name, if it's one we know (used to check the AI reader's city). */
export function cityTierOf(name: string): Tier | undefined {
  for (const [list, tier] of [[T1, 1], [N1, 2], [T2, 3]] as Array<[string[], Tier]>) if (list.includes(name)) return tier;
  return undefined;
}

const TRAITS: Array<[RegExp, string]> = [
  [/大厂|互联网|字节|阿里|腾讯|美团|拼多多|华为/g, 'big_company'],
  [/国企|央企|事业单位|公务员|体制内|编制|银行/g, 'state_job'],
  [/创业|初创|startup/gi, 'startup'],
];

const CN_DIGIT: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

const user = (value: number, quote: string): Num => ({ value, source: 'user', quote });

function money(numStr: string, unit: string | undefined): number {
  const v = parseFloat(numStr);
  if (!unit) return v < 100 ? v * 1000 : v; // "月薪25" → 25k; "月薪800" stays 800, not 800k
  if (unit === '万' || unit === 'w' || unit === 'W') return v * 10000;
  if (unit === 'k' || unit === 'K' || unit === '千') return v * 1000;
  return v;
}

/** Approximate monthly gross from take-home pay so "到手1.5万" isn't double-taxed. */
function grossFromNetApprox(net: number): number {
  if (net <= 0) return 0;
  let lo = net, hi = net * 2.5;
  const th = (g: number) => {
    const d = payrollDeductions(g, SI_DEFAULT, SI_DEFAULT.housingFund);
    const taxable = Math.max(0, g - d.si - d.hfEmployee - 5000 - 1500);
    return g - d.si - d.hfEmployee - cumulativeTax(taxable * 12) / 12;
  };
  while (th(hi) < net && hi < net * 10) hi *= 2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (th(mid) < net) lo = mid; else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** Decide whether a single stated value (pay/hours/commute) belongs to current job A or target job B. */
function isWorldAContext(s: string, index: number): boolean {
  const clause = s.slice(Math.max(0, index - 16), index);
  const seg = clause.split(/[，,。；;？！?!]/).pop() ?? clause;
  // If this clause introduces the new job ("想去/跳去/新工作/有个/offer"), it's B.
  if (/(想去|跳去|去|跳槽|新工作|新公司|下家|有个|拿到|offer)/i.test(seg) && !/(现在|目前|原来|老东家|留)/.test(seg)) return false;
  // If this clause (or preceding text before any "想去/跳去/还是") explicitly marks current job, it's A.
  if (/(现在|目前|原来|当前|老东家|这份工作|目前在|干了)/.test(seg)) return true;
  const before = s.slice(0, index);
  const hasNow = /(现在|目前|原来|当前|在.+干了)/.test(before);
  const hasTarget = /(想去|跳去|去.{0,6}(?:公司|大厂|国企|创业|外企|银行)|新工作|换去|还是|offer)/i.test(before);
  return hasNow && !hasTarget;
}

export function readJobSentence(s: string): SentenceReading {
  const r: SentenceReading = { a: {}, b: {}, quotes: [] };
  for (const [list, tier] of [[T1, 1], [N1, 2], [T2, 3]] as Array<[string[], Tier]>) {
    const c = list.find((x) => s.includes(x));
    if (c) { r.city = c; r.cityTier = tier; break; }
  }
  // traits: scan every occurrence so "从字节跳去腾讯" finds both A and B; 8-char lookback handles "留在北京的国企".
  const found: Array<{ t: string; i: number }> = [];
  for (const [re, t] of TRAITS) {
    for (const m of s.matchAll(re)) if (m.index !== undefined) found.push({ t, i: m.index });
  }
  found.sort((p, q) => p.i - q.i);
  const before = (i: number) => s.slice(Math.max(0, i - 8), i).split(/[，,。；;？！?!]/).pop() ?? '';
  for (const f of found) {
    const pre = before(f.i);
    const isA = /(从|在|现在|目前|留|待)[^去跳到进换考]*$/.test(pre) && !/(去|跳|到|进|换|考)[^从在留]*$/.test(pre);
    if (isA && !r.traitsA) r.traitsA = f.t;
    else if (!isA && !r.traitsB) r.traitsB = f.t;
  }

  // commute: "通勤90分钟", "通勤1.5小时", "来回3小时"
  const cm = s.match(/(?:(单程|来回|往返)\s*通勤|通勤\s*(单程|来回|往返)?|(来回|往返))\s*(\d+(?:\.\d+)?)\s*(分钟|分|小时|个小时|h)/);
  if (cm && cm.index !== undefined) {
    let min = parseFloat(cm[4]) * (cm[5].includes('小') || cm[5] === 'h' ? 60 : 1);
    if ((cm[1] ?? cm[2] ?? cm[3] ?? '').match(/来回|往返/)) min /= 2;
    const target = isWorldAContext(s, cm.index) ? r.a : r.b;
    target.commuteMinutesOneWay = user(Math.round(min), cm[0]);
    r.quotes.push(cm[0]);
  }

  // relative pay: require explicit pay words ("工资多25%", "涨薪30%", "降薪20%", "薪资高两成") so "通勤多50%" is never misread.
  const rel = s.match(/(?:(工资|薪资|薪水|月薪|收入|年包|年薪|总包)\s*(多|涨|高|少|降|低)|(涨薪|加薪|降薪))\s*(\d+(?:\.\d+)?|[一两二三四五六七八九])\s*(%|成)/);
  if (rel) {
    const rawNum = CN_DIGIT[rel[4]] ?? parseFloat(rel[4]);
    const pct = rawNum * (rel[5] === '成' ? 10 : 1);
    const dir = rel[2] === '少' || rel[2] === '降' || rel[2] === '低' || rel[3] === '降薪' ? -1 : 1;
    const ratio = Math.max(0.2, 1 + (dir * pct) / 100);
    r.b.grossRatio = { ratio, quote: rel[0] };
    r.quotes.push(rel[0]);
  }

  // absolute monthly pay: "月薪3万", "月入25k", "工资12000", "到手1.5万" (converted to gross)
  const abs = [...s.matchAll(/(月薪|月入|工资|薪资|到手)\s*(\d+(?:\.\d+)?)\s*(万|w|W|k|K|千|元|块)?/g)];
  if (abs.length) {
    const toNum = (m: RegExpMatchArray): Num => {
      const val = money(m[2], m[3]);
      if (m[1] === '到手') {
        const g = grossFromNetApprox(val);
        return { value: g, source: 'derived', quote: m[0], note: `到手约 ¥${Math.round(val)} → 推算税前 ¥${g}` };
      }
      return user(val, m[0]);
    };
    if (abs.length >= 2) {
      r.a.grossMonthly = toNum(abs[0]);
      r.b.grossMonthly = toNum(abs[1]);
    } else {
      const target = abs[0].index !== undefined && isWorldAContext(s, abs[0].index) ? r.a : r.b;
      target.grossMonthly = toNum(abs[0]);
    }
    r.quotes.push(...abs.map((m) => m[0]));
  }

  // annual package: "年包45万", "年薪30万", "总包50w" → monthly ≈ package / 14 (assumed 14 months; marked derived)
  const pkg = [...s.matchAll(/(?:年包|年薪|总包)\s*(\d+(?:\.\d+)?)\s*(万|w|W)?/g)];
  if (pkg.length && !abs.length) {
    const toMonthly = (m: RegExpMatchArray): Num => ({ value: Math.round(money(m[1], m[2] ?? '万') / 14), source: 'derived', quote: m[0], note: '年包 ÷ 14（假设14薪）' });
    if (pkg.length >= 2) {
      r.a.grossMonthly = toMonthly(pkg[0]);
      r.b.grossMonthly = toMonthly(pkg[1]);
    } else {
      const target = pkg[0].index !== undefined && isWorldAContext(s, pkg[0].index) ? r.a : r.b;
      target.grossMonthly = toMonthly(pkg[0]);
    }
    r.quotes.push(...pkg.map((m) => m[0]));
  }

  // hours: "996", "每周60小时", "一周55个小时"
  const m996 = s.match(/996/);
  if (m996 && m996.index !== undefined) {
    const target = isWorldAContext(s, m996.index) ? r.a : r.b;
    target.workHoursPerWeek = user(72, '996');
    r.quotes.push('996');
  } else {
    const h = s.match(/(每周|一周|周)\s*(\d+)\s*(个)?\s*(小时|h)/);
    if (h && h.index !== undefined) {
      const target = isWorldAContext(s, h.index) ? r.a : r.b;
      target.workHoursPerWeek = user(parseInt(h[2], 10), h[0]);
      r.quotes.push(h[0]);
    }
  }
  if (r.traitsB === undefined && /跳槽|offer|新工作|换工作/i.test(s)) r.traitsB = 'other';
  return r;
}
