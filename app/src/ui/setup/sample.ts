import type { Scenario } from '../../engine/types.ts';
import { buildJobScenario, type JobScenarioInput } from '../../content/packs/job.ts';
import type { SetupDraft } from './setupStore.ts';
import type { Num } from '../../engine/types.ts';
import { uuid } from '../../lib/format.ts';

const u = (value: number, quote: string) => ({ value, source: 'user' as const, quote });

/** Persona P1 Lin Yue (manual 1.3), playable with no input. */
export function sampleScenario(): Scenario {
  const now = new Date().toISOString();
  return buildJobScenario({
    id: uuid(), title: '林悦：留下还是去大厂？', sentence: '要不要跳去大厂，工资多25%但通勤90分钟',
    ageBand: '26-29', cityTier: 2, savings: '50to200k', style: 'balanced', session: 'normal',
    masterSeed: 20261118, startCalendarMonth: new Date().getMonth() + 1, now,
    worlds: [
      { id: 'a', name: '留下', traits: ['other'], isNewJob: false, grossMonthly: u(24000, '现在月薪2.4万'), workHoursPerWeek: u(45, '每周45小时'), commuteMinutesOneWay: u(25, '通勤25分钟') },
      { id: 'b', name: '去大厂', traits: ['big_company'], isNewJob: true, grossMonthly: u(30000, '工资多25%'), workHoursPerWeek: u(55, '每周55小时'), commuteMinutesOneWay: u(90, '通勤90分钟'), probationMonths: 6 },
    ],
  });
}

/** A value typed in the optional "更多情况" section: the player's own, with a quote. */
const more = (v: number | undefined, quote: string): Num | undefined => (v === undefined ? undefined : { value: v, source: 'user', quote: `更多情况：${quote}` });

/** Turns the setup draft into a scenario; stated values carry their quotes, everything else is typical. */
export function scenarioFromDraft(d: SetupDraft): Scenario {
  const now = new Date().toISOString();
  const r = d.reading;
  const input: JobScenarioInput = {
    id: uuid(), title: d.sentence || `${d.worlds[0].name.split(' ')[0]} 还是 ${d.worlds[1].name.split(' ')[0]}？`, sentence: d.sentence,
    ageBand: d.ageBand ?? '26-29', cityTier: d.cityTier, savings: d.savings ?? 'skip', style: d.style ?? 'balanced', session: d.session,
    hasPartner: d.hasPartner, masterSeed: (Math.random() * 2 ** 31) >>> 0, startCalendarMonth: new Date().getMonth() + 1, now,
    worlds: d.worlds.map((w, i) => {
      const st = i === 0 ? r.a : i === 1 ? r.b : {};
      return {
        id: String.fromCharCode(97 + i), name: w.name, traits: [w.trait], isNewJob: i > 0,
        grossMonthly: more(w.gross, `月薪${w.gross}元`) ?? st.grossMonthly,
        workHoursPerWeek: more(w.hours, `每周${w.hours}小时`) ?? st.workHoursPerWeek,
        commuteMinutesOneWay: more(w.commute, `单程通勤${w.commute}分钟`) ?? st.commuteMinutesOneWay,
        monthsPerYear: w.bonusMonths !== undefined ? { value: 12 + w.bonusMonths, source: 'user', quote: `更多情况：年终奖${w.bonusMonths}个月` } : undefined,
      };
    }),
    household: {
      housing: d.housing ? { kind: d.housing, monthly: d.housing === 'rent' || d.housing === 'mortgage' ? more(d.housingMonthly, `${d.housing === 'rent' ? '房租' : '月供'}${d.housingMonthly}元`) : undefined } : undefined,
      children: d.children ?? 0,
      obligationsMonthly: more(d.obligations, `每月固定给${d.obligations}元`),
    },
  };
  const scn = buildJobScenario(input);
  // "工资多25%": B = A × ratio. A may itself be a typical value, so B is 'derived', not the player's own number.
  if (r.b.grossRatio && !r.b.grossMonthly && d.worlds[1]?.gross === undefined && scn.options[1]?.employment && scn.options[0].employment) {
    const a = scn.options[0].employment.grossMonthly;
    scn.options[1].employment.grossMonthly = {
      value: Math.round(a.value * r.b.grossRatio.ratio),
      min: a.min !== undefined ? Math.round(a.min * r.b.grossRatio.ratio) : undefined,
      max: a.max !== undefined ? Math.round(a.max * r.b.grossRatio.ratio) : undefined,
      source: a.source === 'user' ? 'user' : 'derived', quote: r.b.grossRatio.quote, note: `按世界A的 ${r.b.grossRatio.ratio} 倍估算（你刚才说的比例）`,
    };
  }
  return scn;
}
