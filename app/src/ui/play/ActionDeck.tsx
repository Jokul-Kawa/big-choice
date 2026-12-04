// Real-time tactical action sheet ("🎒 临时行动锦囊") inside the sand table (no shop imports).
import { useState } from 'react';
import { useGame } from '../../state/game.ts';
import { TACTICS, TACTIC_LIMIT, buildTacticEvent, tacticsUsedIn, type TacticCard } from '../../content/tactics.ts';
import { playSfx } from '../../lib/sfx.ts';
import { UiIcon } from '../shared/Icons.tsx';

export function ActionDeckButton({ wi, clock, disabled }: { wi: number; clock: number; disabled: boolean }) {
  const scn = useGame((s) => s.scn);
  const paths = useGame((s) => s.paths);
  const gameBusy = useGame((s) => s.busy);
  const applyTactic = useGame((s) => s.applyTactic);
  const [open, setOpen] = useState(false);
  if (!scn) return null;
  const world = scn.options[wi];
  const rec = clock > 0 ? paths[wi]?.result.months[Math.min(clock, paths[wi].result.months.length) - 1] : undefined;
  const used = tacticsUsedIn(scn, world.id);
  const left = Math.max(0, TACTIC_LIMIT - used.length);
  const lastDecT = paths[wi]?.decisions.reduce((m, d) => Math.max(m, d.t), 0) ?? 0;
  const targetMonth = Math.min(scn.horizonMonths, Math.max(2, clock + 1, lastDecT + 1));

  const fire = (t: TacticCard) => {
    if (gameBusy) return;
    playSfx(t.id === 'gig_boost' || t.id === 'save_sprint' ? 'coin' : 'good');
    void applyTactic(wi, buildTacticEvent(t, world.id, targetMonth));
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className={`w-tac${left === 0 ? ' empty' : ''}`}
        disabled={disabled || gameBusy || left === 0 || clock >= scn.horizonMonths - 1}
        onClick={() => setOpen(true)}
        title={left > 0 ? `给「${world.name}」使用一次临时行动（剩余 ${left}/${TACTIC_LIMIT} 次）` : '这个世界的临时行动次数已用完'}
      >
        <UiIcon name="deck" size={12} /> 锦囊 <b>{left}</b>
      </button>
      {open && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="临时行动锦囊" onClick={() => setOpen(false)}>
          <div className="sheet tac-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2><UiIcon name="deck" size={17} /> 临时行动 · {world.name}</h2>
              <button type="button" className="link" onClick={() => setOpen(false)}>关闭</button>
            </div>
            <p className="muted small">
              将在下个月（第 <b>{targetMonth}</b> 个月）立刻生效，直接影响这条路的存款、时间或心情。每条路每局最多可用 {TACTIC_LIMIT} 次（剩余 <b>{left}</b> 次）。
            </p>
            <div className="tac-grid">
              {TACTICS.map((t) => {
                const reason = t.blocked?.(world, rec?.flags) ?? null;
                const already = used.some((u) => u.id.includes(`:${t.id}:`));
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="tac-card"
                    disabled={!!reason || already}
                    onClick={() => fire(t)}
                  >
                    <span className="tac-top">
                      <b>{t.icon} {t.name}</b>
                      {already && <span className="tac-used">已用过</span>}
                    </span>
                    <span className="tac-tag">{t.tagline}</span>
                    <span className="tac-eff">{reason ? `不可用：${reason}` : t.effectsText}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
