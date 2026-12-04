// Job setup: optional "更多情况" (collapsed by default, so the quick start stays three taps).
// Placeholders show what will be used when a box stays empty: the sentence's value ("你说的") or the typical value.
import { useMemo, useState } from 'react';
import { useSetup, type HousingKind } from './setupStore.ts';
import { scenarioFromDraft } from './sample.ts';
import { Chips, NumField, PickTag } from './fields.tsx';
import { defaultText } from './defaultText.ts';
import { tap } from './answers.ts';
import type { Tier } from '../../content/locale-cn.ts';
import './setup.css';

const TIERS: Array<[Tier, string]> = [[1, '北上广深'], [2, '新一线'], [3, '二线'], [4, '三线及以下']];

const HOUSING: Array<[HousingKind, string]> = [['rent', '租房'], ['parents', '和父母住'], ['mortgage', '自己的房，有房贷'], ['owned', '自己的房，没贷款']];
const LETTER = (i: number) => String.fromCharCode(65 + i);

export function JobMore() {
  const d = useSetup();
  const [open, setOpen] = useState(false);
  // Built only while expanded to read the defaults each box falls back to (seed doesn't matter here).
  const preview = useMemo(() => (open && d.worlds.length >= 2 ? scenarioFromDraft(d) : null), [open, d]);
  const setW = (i: number, p: Partial<(typeof d.worlds)[number]>) => d.patch({ worlds: d.worlds.map((w, j) => (j === i ? { ...w, ...p } : w)) });
  const filled = d.worlds.reduce((n, w) => n + [w.gross, w.hours, w.commute, w.bonusMonths].filter((v) => v !== undefined).length, 0)
    + (d.housing ? 1 : 0) + (d.children !== null ? 1 : 0) + (d.obligations !== undefined ? 1 : 0);
  const rent = preview?.options[0].expenses.find((x) => x.id === 'rent')?.amount;
  const cityState = d.picks.tapped.includes('cityTier') ? 'mine' as const
    : d.reading.cityTier ? 'stated' as const
    : d.picks.remembered.includes('cityTier') ? 'remembered' as const : 'guess' as const;
  const cityGuess = cityState === 'guess';

  return (
    <details className="more" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>更多情况（选填，越多越真实）<span className="muted">　{d.reading.city && d.reading.cityTier === d.cityTier ? d.reading.city : TIERS.find(([v]) => v === d.cityTier)?.[1]}{cityGuess ? '?' : ''}{d.hasPartner ? ' · 有另一半' : ''}{filled > 0 ? ` · 已填 ${filled} 项` : ''}</span></summary>
      <p className="muted">空着不填就按灰字算：「你说的」是你刚才提到的，「估算」是同城同龄的大致水平。</p>
      <div className="more-world">
        <h3>你的情况</h3>
        <div className="small-row">
          <span>城市：</span>
          <select value={d.cityTier} onChange={(e) => d.patch({ cityTier: Number(e.target.value) as Tier, picks: tap(d.picks, 'cityTier') })} aria-label="城市级别">
            {TIERS.map(([v, l]) => <option key={v} value={v}>{l}{d.reading.city && d.reading.cityTier === v ? `（${d.reading.city}）` : ''}</option>)}
          </select>
          <PickTag state={cityState} />
          <label className="check"><input type="checkbox" checked={d.hasPartner} onChange={(e) => d.patch({ hasPartner: e.target.checked, picks: tap(d.picks, 'hasPartner') })} /> 有另一半</label>
        </div>
      </div>
      {d.worlds.map((w, i) => {
        const e = preview?.options[i]?.employment;
        return (
          <div key={i} className="more-world">
            <h3>世界 {LETTER(i)}：{w.name}</h3>
            <div className="cs-grid">
              <NumField label="月薪（税前）" unit="元" value={w.gross} placeholder={e ? defaultText(e.grossMonthly.source, e.grossMonthly.value) : ''}
                onChange={(v) => setW(i, { gross: v })} hint={i === 1 && d.reading.b.grossRatio && w.gross === undefined ? `按你说的 ${d.reading.b.grossRatio.ratio} 倍估算` : undefined} />
              <NumField label="每周工作" unit="小时" max={100} value={w.hours} placeholder={e ? defaultText(e.workHoursPerWeek.source, e.workHoursPerWeek.value) : ''}
                onChange={(v) => setW(i, { hours: v })} />
              <NumField label="单程通勤" unit="分钟" max={240} value={w.commute} placeholder={e ? defaultText(e.commuteMinutesOneWay.source, e.commuteMinutesOneWay.value) : ''}
                onChange={(v) => setW(i, { commute: v })} />
              <NumField label="年终奖" unit="个月工资" max={12} value={w.bonusMonths} placeholder={e ? defaultText(e.monthsPerYear.source, e.monthsPerYear.value - 12) : ''}
                onChange={(v) => setW(i, { bonusMonths: v })} />
            </div>
          </div>
        );
      })}
      <div className="more-world">
        <h3>家里的情况（每个世界都一样）</h3>
        <div className="cs-row"><span className="cs-label">住在哪</span>
          <Chips label="住在哪" value={d.housing} options={HOUSING} onPick={(v) => d.patch({ housing: v === d.housing ? null : v })} />
        </div>
        {(d.housing === 'rent' || d.housing === 'mortgage') && (
          <div className="cs-grid">
            <NumField label={d.housing === 'rent' ? '每月房租' : '每月房贷月供'} unit="元" value={d.housingMonthly}
              placeholder={rent ? defaultText(rent.source, rent.value) : ''} onChange={(v) => d.patch({ housingMonthly: v })}
              hint={d.housing === 'mortgage' && d.housingMonthly === undefined ? '没填就按同城一居室房租的1.5倍估' : undefined} />
          </div>
        )}
        <div className="cs-row"><span className="cs-label">孩子</span>
          <Chips label="孩子" value={d.children} options={[[0, '没有'], [1, '1个'], [2, '2个']]} onPick={(v) => d.patch({ children: v === d.children ? null : v })} />
        </div>
        {!!d.children && <p className="cs-hint">先按同城常见的养娃花销和带娃时间估算{d.hasPartner ? '，和另一半平摊' : ''}（开始后点「填真实情况」就能查看和修改）。</p>}
        <div className="cs-grid">
          <NumField label="每月固定支出" unit="元" value={d.obligations} placeholder="比如给父母生活费、还贷款" onChange={(v) => d.patch({ obligations: v })} />
        </div>
      </div>
    </details>
  );
}
