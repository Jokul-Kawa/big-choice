// Life map (D18): one square per month, rows of 12 = years, coloured by mood band,
// key moments outlined, the ending square carries the ending icon. Tap a square for that month.
import { useState } from 'react';
import { useGame } from '../../state/game.ts';
import { ENDING_COPY, moodWord } from '../../content/copy.ts';
import { CONTENT } from '../../content/index.ts';
import { shortTitle } from '../../content/diary.ts';
import { kmTextAt } from '../../content/situation.ts';
import { monthLabel, yen } from '../../lib/format.ts';

// Seven bands at 0.5–1.5-point steps around calm: most months sit between −2 and +2, so the old five
// bands (±1, ±4) painted almost every square the same colour.
const band = (mood: number) => (mood >= 3 ? 7 : mood >= 1.5 ? 6 : mood >= 0.5 ? 5 : mood > -0.5 ? 4 : mood > -1.5 ? 3 : mood > -3 ? 2 : 1);

export function LifeMap({ wi }: { wi: number }) {
  const { scn, paths } = useGame();
  const [sel, setSel] = useState<number | null>(null);
  const p = paths[wi];
  const months = p.result.months;
  const endIcon = ENDING_COPY[p.result.summary?.endingId ?? '']?.icon;
  const noteAt = (t: number) => p.decisions.find((d) => d.t === t);
  const m = sel !== null ? months[sel] : null;
  return (
    <div className="lifemap">
      <h3>{scn!.options[wi].name}</h3>
      <div className="lm-grid" role="grid" aria-label="每月心情地图">
        {months.map((r, i) => (
          <button key={r.t} className={`lm-cell b${band(r.mood)}${r.keyMoment ? ' km' : ''}${sel === i ? ' sel' : ''}`}
            aria-label={`${monthLabel(r.t, scn!)}，心情${moodWord(r.mood)}`} onClick={() => setSel(sel === i ? null : i)}>
            {i === months.length - 1 && endIcon ? <span aria-hidden="true">{endIcon}</span> : null}
          </button>
        ))}
      </div>
      <div className="lm-legend" aria-hidden="true"><span className="lm-cell b1" />很累 <span className="lm-cell b2" /><span className="lm-cell b3" /><span className="lm-cell b4" />平静 <span className="lm-cell b5" /><span className="lm-cell b6" /><span className="lm-cell b7" />开心 <span className="lm-cell km" />关键时刻</div>
      {m && (
        <p className="lm-detail">
          {monthLabel(m.t, scn!)}：存款 {yen(m.cash)}，空闲 {Math.round(m.freeHours)} 小时/周，心情{moodWord(m.mood)}
          {m.keyMoment && CONTENT.keyMoments[m.keyMoment.id] && <>，◆ {shortTitle(kmTextAt(CONTENT.keyMoments[m.keyMoment.id], scn!, wi, months, m.t).title)}</>}
          {noteAt(m.t)?.note && <span className="quote">「{noteAt(m.t)!.note}」</span>}
        </p>
      )}
    </div>
  );
}
