// Planned events (manual 6.21): "第2年生个孩子", "第18个月辞职读MBA". Quick templates or hand-built
// blocks work without AI; with AI on, the text is translated into a month and blocks. Plans are not
// choices, so they apply to every run of the chosen worlds, the 500 background futures included.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { useSetup } from '../setup/setupStore.ts';
import { CONTENT } from '../../content/index.ts';
import type { PlannedEvent } from '../../engine/types.ts';
import { aiReady, useAi } from '../../ai/settings.ts';
import { aiErrorText } from '../../ai/client.ts';
import { aiTranslatePlan, CRISIS_RE } from '../../ai/translator.ts';
import {
  PLAN_TEMPLATES, clampSimple, describe, engineClamp, limitViewAt, parsePlanMonth, viewFromLimits, type ClampNoteCn, type SimpleBlock,
} from '../../lib/customBlocks.ts';
import { monthLabel, uuid } from '../../lib/format.ts';
import { HELP_LINE } from '../../content/copy.ts';
import { AiSettingsLink } from '../ai/AiSettings.tsx';
import { BlockEditor, PreviewArrows } from './BlockEditor.tsx';
import '../ai/ai.css';

function AddPlan({ onDone }: { onDone: () => void }) {
  const { scn, paths, month, applyScenario, busy } = useGame();
  const settings = useAi((s) => s.settings);
  const ai = aiReady(settings);
  const suggestions = useSetup((s) => (s.sentence === scn?.sentence ? s.ai.plannedEvents : []));
  const H = scn!.horizonMonths;
  const first = Math.min(H, month + 1);
  const [text, setText] = useState('');
  const [at, setAt] = useState(first);
  const [worlds, setWorlds] = useState<boolean[]>(scn!.options.map(() => true));
  const [blocks, setBlocks] = useState<SimpleBlock[]>([]);
  const [notes, setNotes] = useState<ClampNoteCn[]>([]);
  const [usedAi, setUsedAi] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgErr, setMsgErr] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const chosen = worlds.map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
  const chosenKey = chosen.join(',');
  const runsKey = paths.map((p) => p.run).join(',');
  // Cash and take-home at that month on each chosen world's current run (memoised so typing doesn't re-simulate).
  const limits = useMemo(
    () => limitViewAt(scn!, CONTENT, chosen.length ? chosen : [0], at, paths.map((p) => p.run)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scn, chosenKey, at, runsKey],
  );
  const view = useMemo(() => viewFromLimits(limits), [limits]);
  const crisis = CRISIS_RE.test(text);
  const setMonthFromText = (t: string) => { const m = parsePlanMonth(t); if (m !== undefined) setAt(Math.min(H, Math.max(first, m))); };

  const translate = () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setAiBusy(true); setMsg(null); setMsgErr(false);
    aiTranslatePlan(settings, text.trim(), H, c.signal).then((t) => {
      if (ctl.current !== c || c.signal.aborted) return;
      if (t.month !== undefined) setAt(Math.min(H, Math.max(first, t.month)));
      const cl = clampSimple(t.blocks, limits);
      setBlocks(cl.blocks); setNotes(cl.notes); setUsedAi(true);
      if (t.nearest) setMsg(t.nearest);
    }).catch((e) => {
      if (ctl.current !== c || c.signal.aborted) return;
      setMsg(`${aiErrorText(e)}。直接选下面常用计划或手动加影响也行。`);
      setMsgErr(true);
    }).finally(() => { if (ctl.current === c) { ctl.current = null; setAiBusy(false); } });
  };

  // Limits depend on the month and worlds, so clamp again right before saving.
  const final = clampSimple(blocks, limits);
  const effects = engineClamp(final.blocks, view).blocks;
  const save = () => {
    const safeMonth = Math.min(H, Math.max(first, at));
    const pe: PlannedEvent = {
      id: uuid(), text: text.trim() || describe(final.blocks[0]), month: safeMonth,
      worlds: chosen.length === scn!.options.length ? 'all' : chosen.map((i) => scn!.options[i].id),
      effects, source: usedAi ? 'ai_assumed' : 'user',
    };
    void applyScenario({ ...scn!, plannedEvents: [...scn!.plannedEvents, pe], updatedAt: new Date().toISOString() }).then(onDone);
  };

  if (month >= H) return <p className="muted">已经到最后一个月了，没法再加计划。</p>;
  return (
    <div className="plan-form">
      <label>
        <span>计划什么？</span>
        <input value={text} maxLength={60} onChange={(e) => { setText(e.target.value); setMonthFromText(e.target.value); }}
          placeholder="比如：第2年生个孩子 / 第18个月辞职读MBA" aria-label="计划的事" />
      </label>
      {crisis && <p className="help-line" role="alert">{HELP_LINE}</p>}
      {suggestions.length > 0 && !text && (
        <div><span className="muted small">你的句子里提到：</span>{suggestions.map((s) => <button key={s} className="chip small" onClick={() => { setText(s); setMonthFromText(s); }}>{s}</button>)}</div>
      )}
      <div>
        <span className="muted small">常用计划（数字都能改）：</span>
        {PLAN_TEMPLATES.map((t) => (
          <button key={t.id} className="chip small" onClick={() => {
            const cl = clampSimple(t.blocks(limits), limits);
            setBlocks(cl.blocks); setNotes(cl.notes); setUsedAi(false);
            if (!text.trim()) setText(t.text);
          }}>{t.label}</button>
        ))}
      </div>
      {ai && !crisis && (
        <div className="custom-actions">
          {aiBusy
            ? <><span className="muted" role="status">AI 正在帮你换算…</span><button className="btn ghost" onClick={() => ctl.current?.abort()}>取消</button></>
            : <button className="btn" disabled={!text.trim()} onClick={translate}>🤖 让 AI 帮我换算</button>}
        </div>
      )}
      {!ai && <p className="muted small">AI 没开，可以直接选常用计划或在下面手动加影响。<AiSettingsLink label="开启 AI" /></p>}
      {msg && <p className="realism small" role="status">{msg}{msgErr && <> <AiSettingsLink label="查看 AI 额度 / 更换密钥" /></>}</p>}

      <div className="plan-when">
        <span>什么时候</span>
        <input type="range" min={first} max={H} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="计划在第几个月" />
        <b>{monthLabel(at, scn!)}<span className="muted small">（第{at}个月）</span></b>
      </div>
      <div className="plan-worlds" role="group" aria-label="用在哪些世界">
        <span>用在：</span>
        {scn!.options.map((w, i) => (
          <label key={w.id} className="check"><input type="checkbox" checked={worlds[i]} onChange={(e) => setWorlds(worlds.map((x, j) => (j === i ? e.target.checked : x)))} /> {w.name}</label>
        ))}
      </div>

      <BlockEditor blocks={blocks} view={limits} notes={[...notes, ...final.notes]} onChange={(b) => { setBlocks(b); setNotes([]); setUsedAi(usedAi && b.length > 0); }} />
      {effects.length > 0 && <p className="preview-line">之后 12 个月：<PreviewArrows effects={effects} view={view} /></p>}
      <p className="muted small">这是你定好的必经安排，加上后所选路线都会按它重新推演。</p>
      <div className="custom-actions">
        <button className="btn primary" disabled={busy || crisis || effects.length === 0 || chosen.length === 0} onClick={save}>{busy ? '推演中…' : '加入计划'}</button>
      </div>
    </div>
  );
}

export function PlannedEventsSheet({ onClose }: { onClose: () => void }) {
  const { scn, applyScenario, busy } = useGame();
  const [adding, setAdding] = useState(scn!.plannedEvents.length === 0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!scn) return null;
  const remove = (id: string) => void applyScenario({ ...scn, plannedEvents: scn.plannedEvents.filter((p) => p.id !== id), updatedAt: new Date().toISOString() });
  const worldNames = (pe: PlannedEvent) => (pe.worlds === 'all' ? '所有世界' : pe.worlds.map((id) => scn.options.find((w) => w.id === id)?.name ?? id).join('、'));
  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="计划事件" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>📌 计划</h2><button className="link" onClick={onClose}>关闭</button></div>
        {scn.plannedEvents.length > 0 && (
          <ul className="plan-list">
            {scn.plannedEvents.map((pe) => (
              <li key={pe.id}>
                <span><b>{monthLabel(pe.month, scn)}</b> · {pe.text} <span className="muted small">（{worldNames(pe)}{pe.source === 'ai_assumed' ? ' · AI 换算' : ''}）</span></span>
                <button className="link danger" disabled={busy} onClick={() => remove(pe.id)} aria-label={`删除计划 ${pe.text}`}>删除</button>
              </li>
            ))}
          </ul>
        )}
        {adding ? <AddPlan onDone={() => setAdding(false)} /> : <button className="btn" onClick={() => setAdding(true)}>+ 加一个计划</button>}
      </div>
    </div>
  );
}
