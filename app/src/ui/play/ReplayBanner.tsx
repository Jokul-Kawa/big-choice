// Banner on the sand table while a world replays in bad-luck mode (6.8) or after a rewind (6.20).
import { useGame } from '../../state/game.ts';
import { BAD_LUCK } from '../../content/badluck.ts';
import { CONTENT } from '../../content/index.ts';
import { shortTitle } from '../../content/diary.ts';
import { kmTextAt } from '../../content/situation.ts';
import { monthLabel } from '../../lib/format.ts';
import '../results/replay.css';

export function ReplayBanner() {
  const { scn, paths, clocks } = useGame();
  if (!scn) return null;
  const bad = paths.map((p, wi) => ({ p, wi })).filter(({ p }) => p.meta.kind === 'badluck');
  const forks = paths.map((p, wi) => ({ p, wi })).filter(({ p }) => p.meta.fork && !p.result.complete);
  if (!bad.length && !forks.length) return null;
  const overlay = BAD_LUCK[scn.pack];
  return (
    <div className="replay-banner" role="status">
      {bad.length > 0 && overlay && (
        <div className="rb-bad">
          <b>倒霉年挑战</b> · 压力测试：不是预测 · 世界 {bad.map(({ wi }) => String.fromCharCode(65 + wi)).join('、')}
          <span className="rb-list">{overlay.setbacks.map((s) => <span key={s.catalogId} className={bad.some(({ wi }) => (clocks[wi] ?? 0) >= s.t) ? 'hit' : ''}>{s.label}</span>)}</span>
        </div>
      )}
      {forks.map(({ p, wi }) => {
        const km = CONTENT.keyMoments[p.meta.fork!.keyMomentId];
        const title = km ? shortTitle(kmTextAt(km, scn, wi, p.result.months, p.meta.fork!.t).title) : p.meta.fork!.keyMomentId;
        return (
          <div key={p.meta.id} className="rb-fork">
            ↺ 世界 {String.fromCharCode(65 + wi)} 回到了 {monthLabel(p.meta.fork!.t, scn)} 的「{title}」，这次换个选择吧。
          </div>
        );
      })}
    </div>
  );
}
