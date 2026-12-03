// Key turning points per world (manual 5.3 S5 block 4): a vertical story timeline of the 3–6
// moments that mattered most, each with its month, what happened and its effect in real units.
// Tapping one moves the merged chart's cursor to that month (lib/debrief.ts does the analysis).
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { useGame } from '../../state/game.ts';
import { monthLabel } from '../../lib/format.ts';
import { effectLines, type TurningPoint } from '../../lib/debrief.ts';

const KIND_ICON: Record<TurningPoint['kind'], string> = { decision: '◆', risk: '⚡', boost: '✨', warn: '⚠️', swing: '〰️' };
const AREA_ICON = { money: '💰', time: '⏰', mood: '😊', safe: '🛡️', job: '💼', ending: '🏁' } as const;
const endingName = (id: string) => ENDING_BY_ID[id]?.zh ?? id;

export function TurningPoints({ wi, list, active, onPick }: { wi: number; list: TurningPoint[]; active: number | null; onPick: (wi: number, t: number) => void }) {
  const scn = useGame((s) => s.scn)!;
  const years = Math.round(scn.horizonMonths / 12);
  return (
    <div className={`tp-world w${wi}`}>
      <h3><i aria-hidden="true" />{scn.options[wi].name}</h3>
      {list.length === 0 ? <p className="muted">这条路上没有特别大的转折，日子是慢慢过出来的。</p> : (
        <ol className="tp-list">
          {list.map((tp) => {
            const lines = effectLines(tp, years, endingName);
            return (
              <li key={`${tp.kind}-${tp.t}`} className={`tp k-${tp.kind}${active === tp.t ? ' on' : ''}`}>
                <button className="tp-btn" onClick={() => onPick(wi, tp.t)} aria-label={`${monthLabel(tp.t, scn)}：${tp.title}，在上面的图里看这个月`}>
                  <span className="tp-node" aria-hidden="true">{KIND_ICON[tp.kind]}</span>
                  <span className="tp-when">{monthLabel(tp.t, scn)}
                    <span className="tp-level" aria-label={tp.level === 3 ? '影响最大' : tp.level === 2 ? '影响较大' : '有些影响'}>{'●'.repeat(tp.level)}{'○'.repeat(3 - tp.level)}</span>
                    {tp.level === 3 && <span className="tp-top">影响最大</span>}
                  </span>
                  <span className="tp-what">
                    <b>{tp.title}</b>
                    {tp.kind === 'decision' && <> → {tp.auto ? <>交给自动选择，选了「{tp.picked}」</> : <>你选了「{tp.picked}」</>}</>}
                  </span>
                  {tp.times && tp.times > 1 && <span className="tp-why muted">{tp.kind === 'decision' ? `这 ${years} 年里遇到 ${tp.times} 次，你每次都这么选，这是影响最大的一次` : `这 ${years} 年里一共来了 ${tp.times} 次，这是影响最大的一次`}</span>}
                  {tp.also && <span className="tp-why muted">同一个月还发生了：{tp.also.join('、')}</span>}
                  {tp.reason && <span className="tp-why muted">主要因为：{tp.reason}</span>}
                  {lines.length > 0 && (
                    <span className="tp-eff">
                      {tp.kind === 'decision' && tp.versus && <span className="tp-vs muted">比起选「{tp.versus}」：</span>}
                      {lines.map((l, i) => <span key={i} className={`tp-chip a-${l.area}${l.sign > 0 ? ' up' : l.sign < 0 ? ' down' : ''}`}><span aria-hidden="true">{AREA_ICON[l.area]}</span> {l.text}</span>)}
                    </span>
                  )}
                  {lines.length === 0 && tp.kind === 'decision' && <span className="tp-eff muted">{tp.versus ? `换成「${tp.versus}」结果也差不多。` : '换一个选法结果也差不多。'}</span>}
                  {tp.note && <span className="quote">「{tp.note}」</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
