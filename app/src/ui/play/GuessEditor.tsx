// Guess editor (manual 5.3 S4): source chip, edit value, impact preview, confirm. Two forms (2026-11-25): inside one
// world's card (from its "?" markers or its ✏️ 改数字 button; that world pauses), and the page-wide sheet from 调整.
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { SOURCE_LABEL, STAT_LABEL, type GuessObject } from '../../content/copy.ts';
import { allGuessRefs, getGuess, setGuess, type GuessRef } from '../../lib/guesses.ts';
import { previewAsync } from '../../worker/client.ts';
import { useScrollMore } from './useScrollMore.ts';

interface Props { worldIndex: number | null; object: GuessObject | 'all'; onClose: () => void }

function Row({ gref, onDone }: { gref: GuessRef; onDone: () => void }) {
  const { scn, applyScenario, busy } = useGame();
  const num = scn ? getGuess(scn, gref) : undefined;
  const scale = gref.input.scale ?? 1;
  const [text, setText] = useState(num ? String(+(num.value * scale).toFixed(2)) : '');
  const [preview, setPreview] = useState<{ value: number; delta: Record<string, number> } | null>(null);
  const value = Number(text) / scale;
  const valid = text.trim() !== '' && Number.isFinite(value) && value >= 0;
  const changed = !!num && valid && Math.abs(value - num.value) >= 1e-9;
  // Show a preview only for the value it was computed for, so a stale one never lingers.
  const delta = changed && preview && preview.value === value ? preview.delta : null;

  useEffect(() => {
    if (!scn || !changed || gref.worldIndex === null) return;
    let live = true;
    const h = setTimeout(() => {
      previewAsync(scn, setGuess(scn, gref, value, new Date().toISOString()), gref.worldIndex!)
        .then((r) => { if (live) setPreview({ value, delta: r.delta }); }).catch(() => { if (live) setPreview(null); });
    }, 250);
    return () => { live = false; clearTimeout(h); };
  }, [scn, gref, value, changed]);

  if (!scn || !num) return null;
  const mine = num.source === 'user';
  return (
    <div className={`guess-row${mine ? ' mine' : ''}`}>
      <div className="gr-head">
        <b>{gref.input.label}</b>
        {gref.worldIndex !== null && <span className={`chip small w${gref.worldIndex}`}>{scn.options[gref.worldIndex].name}</span>}
        <span className={`chip small src-${num.source}`}>{SOURCE_LABEL[num.source]}</span>
      </div>
      {num.min !== undefined && num.max !== undefined && (
        <p className="gr-note">目前按 {+(num.min * scale).toFixed(1)}–{+(num.max * scale).toFixed(1)} 估算，常见约 {+(num.value * scale).toFixed(1)}</p>
      )}
      <div className="gr-edit">
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-label={gref.input.label} />
        <span className="unit">{gref.input.unit}</span>
        <button className="btn primary" disabled={!valid || busy}
          onClick={() => { void applyScenario(setGuess(scn, gref, value, new Date().toISOString())).then(onDone); }}>
          {Math.abs(value - num.value) < 1e-9 ? '就是这个数' : '用这个数'}
        </button>
      </div>
      {delta && (
        <div className="gr-delta" aria-live="polite">
          {Math.round(scn.horizonMonths / 12)}年后预计变化：{(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => {
            const d = Math.round(delta[k]);
            return <span key={k} className={`ptag ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{STAT_LABEL[k].split(' ')[0]} {d > 0 ? '+' : ''}{d}</span>;
          })}
        </div>
      )}
    </div>
  );
}

/** The values to show: one object or all; for one world, its own values plus the shared ones. Guesses first. */
function useRefs(worldIndex: number | null, object: GuessObject | 'all') {
  const scn = useGame((s) => s.scn);
  return useMemo(() => {
    if (!scn) return [];
    const all = allGuessRefs(scn).filter((r) => (object === 'all' || r.input.object === object) && (worldIndex === null || r.worldIndex === null || r.worldIndex === worldIndex));
    return all.sort((a, b) => {
      const ua = getGuess(scn, a)?.source === 'user' ? 1 : 0, ub = getGuess(scn, b)?.source === 'user' ? 1 : 0;
      return ua - ub || b.input.weight - a.input.weight;
    });
  }, [scn, object, worldIndex]);
}

const OBJECT_WORD: Record<string, string> = { house: '房子', office: '工作', route: '通勤', coins: '存款' };

/** Inside one world's card, right under its picture. */
export function WorldGuessPanel({ worldIndex, object, onClose, onAll }: { worldIndex: number; object: GuessObject | 'all'; onClose: () => void; onAll: () => void }) {
  const refs = useRefs(worldIndex, object);
  const scrollMore = useScrollMore<HTMLElement>();
  return (
    <section ref={scrollMore} className="guess-panel" aria-label="改成你的真实情况">
      <div className="gp-head">
        <h3>✏️ 改成你的真实情况{object !== 'all' && OBJECT_WORD[object] ? ` · ${OBJECT_WORD[object]}` : ''}</h3>
        <button className="link" onClick={onClose}>收起，继续</button>
      </div>
      <p className="gp-lead">标着「参考均值」「自动推算」的是先按你的城市、年龄大概估的。改成你自己的，这个世界会从头重演（做过的决定会保留），现在先暂停一下。</p>
      {refs.length ? refs.map((r) => <Row key={`${r.input.key}-${r.worldIndex}`} gref={r} onDone={() => undefined} />) : <p className="muted">这一块已经都是你填的真实数啦。</p>}
      {object !== 'all' && <button className="link gp-all" onClick={onAll}>看这个世界所有的数 →</button>}
    </section>
  );
}

export function GuessEditor({ worldIndex, object, onClose }: Props) {
  const refs = useRefs(object === 'all' ? null : worldIndex, object);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="改成你的真实情况" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>改成你的真实情况</h2>
          <button className="link" onClick={onClose}>关闭</button>
        </div>
        <p className="muted">标着「参考均值」「自动推算」的是先按你的城市、年龄大概估的，改成你自己的，沙盘会马上重演。</p>
        {refs.map((r) => <Row key={`${r.input.key}-${r.worldIndex}`} gref={r} onDone={() => undefined} />)}
      </div>
    </div>
  );
}
