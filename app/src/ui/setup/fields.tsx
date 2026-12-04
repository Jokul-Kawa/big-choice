// Small form pieces shared by the setups' optional sections and the custom builder (styles in setup.css).
import type { ReactNode } from 'react';
import type { Session } from '../../engine/types.ts';

/** A number box: empty means "use the default" shown as the placeholder. */
export function NumField({ label, unit, value, placeholder, onChange, hint, min = 0, max }: {
  label: string; unit: string; value: number | undefined; placeholder: string; onChange: (v: number | undefined) => void; hint?: string; min?: number; max?: number;
}) {
  return (
    <label className="cs-field">
      <span className="cs-label">{label}</span>
      <span className="cs-input">
        <input type="number" inputMode="numeric" min={min} max={max} value={value ?? ''} placeholder={placeholder}
          onChange={(e) => {
            const t = e.target.value.trim();
            const v = Number(t);
            onChange(t === '' || !Number.isFinite(v) ? undefined : Math.min(max ?? Infinity, Math.max(min, v)));
          }} />
        <span className="cs-unit">{unit}</span>
      </span>
      {hint && <span className="cs-hint">{hint}</span>}
    </label>
  );
}

/**
 * Tap chips. With nothing tapped (value null / undefined) the chip for `guess` is shown pre-selected as a
 * "?" guess (D59), so the question never blocks the start but the player can see what will be used.
 */
export function Chips<T extends string | number>({ value, options, onPick, label, guess }: {
  value: T | null | undefined; options: Array<[T, string]>; onPick: (v: T) => void; label: string; guess?: T;
}) {
  const isGuess = (v: T) => (value === null || value === undefined) && guess === v;
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => {
        const on = value === v || isGuess(v);
        return (
          <button key={String(v)} role="radio" aria-checked={on} className={isGuess(v) ? 'chip guess' : on ? 'chip on' : 'chip'} onClick={() => onPick(v)}
            title={isGuess(v) ? '系统先帮你估了一个，点一下就能改' : undefined}>
            {isGuess(v) && <span className="q" aria-label="系统估算">?</span>}{l}
          </button>
        );
      })}
    </div>
  );
}

/** Where a question's answer comes from, next to its heading: a guess, last game's answer, or nothing (tapped now). */
export function PickTag({ state }: { state: 'guess' | 'remembered' | 'stated' | 'mine' }) {
  if (state === 'mine') return null;
  const text = state === 'guess' ? '? 先估的，不对就改' : state === 'remembered' ? '上次选的' : '你刚才说的';
  return <span className={`pick-tag ${state}`}>{text}</span>;
}

/** A question heading with its pick tag. */
export function Q({ children, state }: { children: ReactNode; state: 'guess' | 'remembered' | 'stated' | 'mine' }) {
  return <h2 className="q-head">{children} <PickTag state={state} /></h2>;
}

/** The start row shared by every setup (D59): one big start button that works at once, the session length beside it. */
export function StartRow({ session, onSession, onStart, disabled, guesses }: {
  session: Session; onSession: (s: Session) => void; onStart: () => void; disabled?: boolean; guesses: number;
}) {
  return (
    <>
      <div className="session-row">
        <span className="muted">中途遇到关键选择：</span>
        <div className="seg small" role="group" aria-label="时长">
          <button className={session === 'quick' ? 'on' : ''} aria-pressed={session === 'quick'} onClick={() => onSession('quick')}>快速（最多选3次）</button>
          <button className={session === 'normal' ? 'on' : ''} aria-pressed={session === 'normal'} onClick={() => onSession('normal')}>正常（最多选6次）</button>
        </div>
      </div>
      <div className="start-row quick-start">
        <button className="btn primary big qs-go" disabled={disabled} onClick={onStart}>直接开始推演 →</button>
        <span className="qs-hint">{guesses > 0 ? `有 ${guesses} 项先帮你估着，` : ''}玩的时候随时能改成真实情况</span>
      </div>
    </>
  );
}
