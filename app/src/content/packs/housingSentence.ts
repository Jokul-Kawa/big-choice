// No-AI sentence reader for the housing pack (manual 7.6, 8.5 fallback). Finds whether a sentence is
// about renting vs buying, and pulls out only values the player wrote, each with its quote.
import type { Num } from '../../engine/types.ts';
import { HOUSING_CITIES, HOUSING_CITY_FOR_TIER, type Tier } from '../locale-cn.ts';

export interface HousingReading {
  city?: string; // a HOUSING_CITIES name (or the tier fallback for other known cities)
  cityQuote?: string;
  price?: Num;
  savings?: Num;
  downPaymentPct?: Num;
  rent?: Num;
  couple?: boolean;
  quotes: string[];
}

const HOUSING_WORDS = /买房|租房|上车|首付|房贷|按揭|买不买房|房子要不要买|学区房|二手房|新房|月供|房东/;
const CAR_ONLY_WORDS = /买车|买辆车|买个车|提车|买台车|车贷/;
const EXPLICIT_HOME_WORDS = /买房|租房|房贷|房子|学区房|二手房|新房|房东/;
/** Other cities by tier, so a named city still sets the market (as its tier fallback). */
const OTHER_N1 = ['苏州', '天津', '东莞', '无锡', '宁波', '青岛', '合肥'];
const OTHER_T2 = ['厦门', '福州', '济南', '沈阳', '大连', '哈尔滨', '长春', '昆明', '南昌', '南宁', '贵阳', '太原', '石家庄', '兰州', '佛山', '珠海', '温州', '常州', '泉州', '烟台', '徐州'];

const user = (value: number, quote: string): Num => ({ value, source: 'user', quote });
const scaled = (num: string, unit?: string) => {
  const v = parseFloat(num);
  if (unit === '亿') return v * 1e8;
  if (unit === '万' || unit === 'w' || unit === 'W') return v * 1e4;
  if (unit === '千' || unit === 'k' || unit === 'K') return v * 1e3;
  if (unit === '元' || unit === '块') return v;
  // Unit omitted: values ≥ 1000 are almost certainly yuan (e.g. "存款50000"), smaller values are 10k ("存款80").
  return v >= 1000 ? v : v * 1e4;
};

export function isHousingSentence(s: string): boolean {
  if (CAR_ONLY_WORDS.test(s) && !EXPLICIT_HOME_WORDS.test(s)) return false;
  return HOUSING_WORDS.test(s);
}

export function readHousingSentence(s: string): HousingReading {
  const r: HousingReading = { quotes: [] };
  const known = HOUSING_CITIES.find((c) => s.includes(c.name));
  if (known) { r.city = known.name; r.cityQuote = known.name; }
  else {
    const n1 = OTHER_N1.find((c) => s.includes(c));
    const t2 = OTHER_T2.find((c) => s.includes(c));
    if (n1) { r.city = HOUSING_CITY_FOR_TIER[2 as Tier]; r.cityQuote = n1; }
    else if (t2) { r.city = HOUSING_CITY_FOR_TIER[3 as Tier]; r.cityQuote = t2; }
  }
  if (r.cityQuote) r.quotes.push(r.cityQuote);

  // price: "220万的房子", "总价300万", "房价180万", "一套房250万", "首付80万买一套300万的房子"
  for (const pm of s.matchAll(/(总价|房价|房子|一套房|一套)?\s*(\d+(?:\.\d+)?)\s*(万|w|W|亿)\s*(的)?\s*(房子|房|二手房|新房|总价)?/g)) {
    const idx = pm.index ?? 0;
    const before = s.slice(Math.max(0, idx - 3), idx);
    if (!(pm[1] || pm[5])) continue;
    // Only reject if the prefix immediately preceding this match (without its own housing noun) is savings/down-payment/rent.
    if (!pm[1] && /首付|存款|攒了|存了|月供|房租|月租|手里有|手上有/.test(before)) continue;
    if (pm[1] === '一套' && !pm[5] && /首付|存款|攒了|存了/.test(before)) continue;
    r.price = user(scaled(pm[2], pm[3]), pm[0].trim());
    r.quotes.push(pm[0].trim());
    break;
  }

  // savings: "存款80万", "存款50000", "攒了100万", "手里有60万"
  const sm = s.match(/(存款|攒了|存了|手里有|手上有|积蓄)\s*(\d+(?:\.\d+)?)\s*(亿|万|w|W|千|k|K|元|块)?/);
  if (sm) { r.savings = user(scaled(sm[2], sm[3]), sm[0]); r.quotes.push(sm[0]); }

  // down payment ratio: "首付三成", "首付两成半", "首付30%", "首付七成"
  const cn: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const dm = s.match(/首付\s*(\d+(?:\.\d+)?\s*%|[一两二三四五六七八九]成半?|\d\s*成半?)/);
  if (dm) {
    const t = dm[1].replace(/\s/g, '');
    const half = t.endsWith('半') ? 0.05 : 0;
    const pct = t.endsWith('%') ? parseFloat(t) / 100 : (cn[t[0]] ?? parseFloat(t)) / 10 + half;
    if (pct > 0 && pct < 1) { r.downPaymentPct = user(pct, dm[0]); r.quotes.push(dm[0]); }
  }

  // rent: "房租5000", "月租4500", "租金3千", "房租1.2万"
  const rm = s.match(/(房租|月租|租金)\s*(\d+(?:\.\d+)?)\s*(万|w|W|千|k|K|元|块)?/);
  if (rm) {
    const unit = rm[3] ?? '元';
    r.rent = user(scaled(rm[2], unit), rm[0]);
    r.quotes.push(rm[0]);
  }

  const couplePositive = /两口子|夫妻|老公|老婆|对象|另一半|一家[三四五]口|一家人|和(?:男|女)?朋友/.test(s)
    || (/我们/.test(s) && !/我们(?:城市|这儿?|这边|当地|公司|单位|行业)/.test(s));
  if (couplePositive) r.couple = true;
  else if (/一个人|单身/.test(s)) r.couple = false;
  return r;
}
