// Draft for the housing pack's quick setup (manual 7.6 tap questions: city, savings, price, style).
import { create } from 'zustand';
import type { Num, Session, Style } from '../../engine/types.ts';
import { readHousingSentence, type HousingReading } from '../../content/packs/housingSentence.ts';
import { HOUSING_CITY_FOR_TIER, type HousingSavingsBand } from '../../content/locale-cn.ts';
import { buildHousingScenario, typicalPrice } from '../../content/packs/housing.ts';
import type { Scenario } from '../../engine/types.ts';
import { uuid } from '../../lib/format.ts';
import { loadAnswers, NO_PICKS, type AnswerKey, type Picks } from './answers.ts';
import { useCharacter } from '../world/characters.ts';

export interface HousingDraft {
  sentence: string;
  reading: HousingReading;
  city: string;
  savings: HousingSavingsBand | 'skip' | null;
  /** Price multiple of the typical flat (from a chip), or null = use the stated / typical price. */
  priceFactor: number | null;
  style: Style | null;
  session: Session;
  couple: boolean;
  /** Optional: the player's own gross salary and the partner's take-home (else typical for the city). */
  gross?: number;
  partnerNet?: number;
  /** Which tap answers the player gave (now or last game); the rest are "?" guesses (D59). */
  picks: Picks;
}

interface HousingSetupState extends HousingDraft {
  begin: (sentence: string) => void;
  patch: (p: Partial<HousingDraft>) => void;
}

export const useHousingSetup = create<HousingSetupState>((set) => ({
  sentence: '',
  reading: readHousingSentence(''),
  city: HOUSING_CITY_FOR_TIER[2],
  savings: null,
  priceFactor: null,
  style: null,
  session: 'normal',
  couple: true,
  picks: NO_PICKS,
  begin: (sentence) => {
    const reading = readHousingSentence(sentence);
    // Stated in the sentence > the player's answer from an earlier game > "?" guess (D59).
    const mem = loadAnswers();
    const remembered: AnswerKey[] = (['style', 'session'] as AnswerKey[]).filter((k) => mem[k] !== undefined);
    if (!reading.city && mem.housingCity) remembered.push('housingCity');
    if (!reading.savings && mem.housingSavings) remembered.push('housingSavings');
    if (reading.couple === undefined && mem.couple !== undefined) remembered.push('couple');
    if (mem.character) useCharacter.getState().pick(mem.character);
    set({
      sentence, reading, city: reading.city ?? mem.housingCity ?? HOUSING_CITY_FOR_TIER[2],
      savings: reading.savings ? null : mem.housingSavings ?? null, priceFactor: null, style: mem.style ?? null, session: mem.session ?? 'normal',
      couple: reading.couple ?? mem.couple ?? true, gross: undefined, partnerNet: undefined, picks: { tapped: [], remembered },
    });
  },
  patch: (p) => set(p),
}));

/** The price the draft will use: a chip choice, else the stated price, else the typical flat. */
export function draftPrice(d: HousingDraft): Num {
  if (d.priceFactor !== null) return { value: Math.round((typicalPrice(d.city) * d.priceFactor) / 10000) * 10000, source: 'user', note: '点选的总价' };
  if (d.reading.price) return d.reading.price;
  return { value: typicalPrice(d.city), source: 'typical_table', note: `${d.city} 89㎡ 典型总价` };
}

export function housingScenarioFromDraft(d: HousingDraft): Scenario {
  const now = new Date().toISOString();
  const price = draftPrice(d);
  const savings = d.savings ?? 'skip';
  const scn = buildHousingScenario({
    id: uuid(), title: d.sentence || `${d.city}：租房还是买房？`, sentence: d.sentence, city: d.city,
    savings, price: price.source === 'user' ? price : undefined, couple: d.couple, style: d.style ?? 'balanced', session: d.session,
    masterSeed: (Math.random() * 2 ** 31) >>> 0, startCalendarMonth: new Date().getMonth() + 1, now,
  });
  const r = d.reading;
  for (const w of scn.options) {
    if (!w.housing) continue;
    if (r.downPaymentPct) w.housing.downPaymentPct = r.downPaymentPct;
    if (r.rent) w.housing.marketRent = r.rent;
  }
  if (r.savings && d.savings === null) scn.baseline.savings = r.savings;
  for (const w of scn.options) {
    if (d.gross !== undefined && w.employment) w.employment.grossMonthly = { value: d.gross, source: 'user', quote: `更多情况：月薪${d.gross}元` };
    const p = w.incomes.find((x) => x.id === 'partner');
    if (d.partnerNet !== undefined && p) p.amount = { value: d.partnerNet, source: 'user', quote: `更多情况：另一半到手${d.partnerNet}元` };
  }
  return scn;
}
