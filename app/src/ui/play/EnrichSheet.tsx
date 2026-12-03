// 🤖 让 AI 细化选项 (manual 8.1 option enricher, D54). The sheet only shows state and collects ticks; asking
// the AI, validating and applying live in ai/enricher.ts and lib/enrichment.ts, so a setup screen can reuse them.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { HELP_LINE } from '../../content/copy.ts';
import { aiReady, useAi } from '../../ai/settings.ts';
import { aiErrorText } from '../../ai/client.ts';
import { CRISIS_RE } from '../../ai/translator.ts';
import { aiEnrich, enrichTimeoutSec, type Enrichment, type EnrichGuess } from '../../ai/enricher.ts';
import { applyEnrichment, enrichContextFor, pickAccepted, removeEnrichment } from '../../lib/enrichment.ts';
import { describe } from '../../lib/customBlocks.ts';
import { mainInputs } from '../../lib/guesses.ts';
import { yen } from '../../lib/format.ts';
import type { AiLineWhen, Num, Scenario } from '../../engine/types.ts';
import { AiSettingsLink } from '../ai/AiSettings.tsx';
import '../ai/ai.css';

const SRC_SHORT: Record<string, string> = { typical_table: '典型', template: '模板', derived: '推算', research_default: '研究默认', ai_assumed: 'AI 估', user: '你填的' };
const WHEN_LABEL: Record<AiLineWhen, string> = { working: '上班时', resting: '休息时', searching: '找工作时', studying: '读书备考时', building: '起步时', any: '任何时候' };

function fmt(input: Pick<EnrichGuess['input'], 'unit' | 'scale'>, v: number): string {
  if (input.scale) return `${+(v * input.scale).toFixed(1)}${input.unit}`;
  if (input.unit.startsWith('¥')) return `${yen(v)}${input.unit.slice(1)}`;
  return `${+v.toFixed(1)} ${input.unit}`;
}
const worldName = (scn: Scenario, wi: number | null) => (wi === null ? '所有世界共用' : scn.options[wi]?.name ?? '');

type Phase = 'idle' | 'running' | 'review' | 'error';

export function EnrichSheet({ onClose }: { onClose: () => void }) {
  const { scn, paths, applyScenario, busy } = useGame();
  const settings = useAi((s) => s.settings);
  const ready = aiReady(settings);
  const crisis = !!scn && CRISIS_RE.test(scn.sentence);
  // With AI on and nothing applied yet, opening the sheet starts right away (see the effect below).
  const autoStart = !!scn && ready && !crisis && !scn.ai;
  const [phase, setPhase] = useState<Phase>(autoStart ? 'running' : 'idle');
  const [result, setResult] = useState<Enrichment | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [secs, setSecs] = useState(0);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => {
    if (phase !== 'running') return;
    const h = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(h);
  }, [phase]);

  /** Starts the AI call; the caller has already put the sheet in the running state. */
  const launch = () => {
    if (!scn) return;
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    const ctx = enrichContextFor(scn, CONTENT, paths.map((p) => p.run));
    // Only the latest call may change the sheet (a cancelled or replaced call is ignored).
    aiEnrich(settings, ctx, c.signal).then((r) => {
      if (ctl.current !== c) return;
      setResult(r);
      setTicked(new Set([...r.values, ...r.events, ...r.lines].map((x) => x.id)));
      setPhase('review');
    }).catch((e) => { if (ctl.current === c) { setMsg(aiErrorText(e)); setPhase('error'); } })
      .finally(() => { if (ctl.current === c) ctl.current = null; });
  };
  const run = () => { setPhase('running'); setSecs(0); setMsg(''); launch(); };
  const cancel = () => { const c = ctl.current; ctl.current = null; c?.abort(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Closing the sheet cancels the call.
  useEffect(() => {
    if (autoStart) launch();
    return cancel;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per opening

  if (!scn) return null;
  const now = () => new Date().toISOString();
  const toggle = (id: string) => setTicked((t) => { const n = new Set(t); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const apply = () => { if (result) void applyScenario(applyEnrichment(scn, pickAccepted(result, ticked), now())).then(onClose); };
  const undo = () => void applyScenario(removeEnrichment(scn, now())).then(onClose);

  let body: React.ReactNode;
  if (crisis) body = <p className="help-line" role="alert">{HELP_LINE}</p>;
  else if (!ready) {
    body = <p className="muted">AI 没开：不开也能完整地玩。开了以后，AI 会按你的选择把猜的数字、可能遇到的事和日记写得更贴近每个选项。<AiSettingsLink label="去开启 AI" /></p>;
  } else if (phase === 'running') {
    body = (
      <div className="enrich-run" role="status">
        <p><span className="spinner-s" aria-hidden="true" /> AI 正在细化每个选项…已等 {secs} 秒（最多 {enrichTimeoutSec(settings)} 秒）</p>
        <p className="muted small">发出去的只有：你的那句话、选项名、年龄段、城市级别、有没有伴侣、还是猜的那些典型值。你自己填的数字不会发。</p>
        <div className="custom-actions"><button className="btn ghost" onClick={() => { cancel(); setPhase('idle'); }}>取消</button></div>
      </div>
    );
  } else if (phase === 'error') {
    body = (
      <>
        <p className="realism" role="status">{msg}。不用 AI 也能接着玩。</p>
        <div className="custom-actions">
          <button className="btn" onClick={run}>再试一次</button>
          <AiSettingsLink className="btn ghost" label="查看 AI 额度 / 更换密钥" />
        </div>
      </>
    );
  } else if (phase === 'review' && result) {
    body = <Review scn={scn} r={result} ticked={ticked} toggle={toggle} />;
  } else if (scn.ai) {
    body = <Applied scn={scn} />;
  } else {
    body = <div className="custom-actions"><button className="btn primary" onClick={run}>开始细化</button></div>;
  }

  const count = result ? [...result.values, ...result.events, ...result.lines].filter((x) => ticked.has(x.id)).length : 0;
  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="让 AI 细化选项" onClick={onClose}>
      <div className="sheet enrich-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>🤖 让 AI 细化选项</h2><button className="link" onClick={onClose}>关闭</button></div>
        <p className="muted small">AI 只能动「猜的」数字（还在典型范围内）、加几件这个选项特有的事和几句日记；结果仍由本机的 500 种未来算出，AI 不给结论，也不改你填的数。</p>
        {body}
        {phase === 'review' && result && (
          <div className="custom-actions">
            {scn.ai && <span className="muted small">应用后会替换上一次的 AI 细化。</span>}
            <button className="btn ghost" onClick={onClose}>先不用</button>
            <button className="btn primary" disabled={busy || count === 0} onClick={apply}>{busy ? '推演中…' : `应用（${count} 项）`}</button>
          </div>
        )}
        {phase === 'idle' && scn.ai && ready && !crisis && (
          <div className="custom-actions">
            <button className="btn ghost" disabled={busy} onClick={undo}>撤销 AI 细化</button>
            <button className="btn" disabled={busy} onClick={run}>重新细化</button>
          </div>
        )}
        {phase === 'idle' && scn.ai && !ready && (
          <div className="custom-actions"><button className="btn ghost" disabled={busy} onClick={undo}>撤销 AI 细化</button></div>
        )}
      </div>
    </div>
  );
}

function Review({ scn, r, ticked, toggle }: { scn: Scenario; r: Enrichment; ticked: Set<string>; toggle: (id: string) => void }) {
  const groups: (number | null)[] = [...(r.values.some((v) => v.guess.ref.worldIndex === null) ? [null] : []), ...scn.options.map((_, i) => i)];
  const empty = !r.values.length && !r.events.length && !r.lines.length;
  return (
    <div className="enrich-review">
      {empty && <p className="muted">AI 这次没有给出能用的建议。</p>}
      {groups.map((wi) => {
        const vals = r.values.filter((v) => v.guess.ref.worldIndex === wi);
        const evs = wi === null ? [] : r.events.filter((e) => e.worldIndex === wi);
        const lines = wi === null ? [] : r.lines.filter((l) => l.worldIndex === wi);
        if (!vals.length && !evs.length && !lines.length) return null;
        return (
          <section key={wi ?? 'all'} className="enrich-world">
            <h3>{wi !== null && <span className={`chip small w${wi}`}>{String.fromCharCode(65 + wi)}</span>} {worldName(scn, wi)}</h3>
            {vals.length > 0 && <h4>数字</h4>}
            {vals.map((v) => (
              <label key={v.id} className="enrich-item">
                <input type="checkbox" checked={ticked.has(v.id)} onChange={() => toggle(v.id)} />
                <span>
                  <span><b>{v.guess.input.label}</b>：{SRC_SHORT[v.guess.current.source] ?? '猜的'} {fmt(v.guess.input, v.guess.current.value)} → <b className="ai-val">AI 估 {fmt(v.guess.input, v.value)}</b></span>
                  {v.clamped && <span className="muted small">（AI 原来的数超出范围 {fmt(v.guess.input, v.guess.min)}–{fmt(v.guess.input, v.guess.max)}，已拉回）</span>}
                  {v.reason && <span className="enrich-why">{v.reason}</span>}
                </span>
              </label>
            ))}
            {evs.length > 0 && <h4>可能遇到的事（也会进后台 500 种未来）</h4>}
            {evs.map((e) => (
              <label key={e.id} className="enrich-item">
                <input type="checkbox" checked={ticked.has(e.id)} onChange={() => toggle(e.id)} />
                <span>
                  <span><b>🤖{e.title}</b> <span className={`chip small ${e.kind === 'boost' ? 'src-user' : 'src-ai_assumed'}`}>{e.kind === 'boost' ? '好事' : '坏事'}</span> 每年约 {Math.round(e.probPerYear * 100)}%</span>
                  {e.story && <span className="enrich-why">{e.story}</span>}
                  <span className="enrich-blocks">发生时：{e.blocks.map(describe).join('；')}</span>
                  {e.notes.length > 0 && <span className="muted small">{e.notes.join('；')}</span>}
                </span>
              </label>
            ))}
            {lines.length > 0 && <h4>日记</h4>}
            {lines.map((l) => (
              <label key={l.id} className="enrich-item">
                <input type="checkbox" checked={ticked.has(l.id)} onChange={() => toggle(l.id)} />
                <span>{l.text} <span className="muted small">（{WHEN_LABEL[l.when]}）</span></span>
              </label>
            ))}
          </section>
        );
      })}
      {r.dropped.length > 0 && <p className="muted small">另有 {r.dropped.length} 条不合规矩（不在列表里、超出数量或写了数字和建议），已丢掉。</p>}
    </div>
  );
}

/** A recorded value in its field's unit. */
const shown = (scn: Scenario, key: string, n: Num) => {
  const input = mainInputs(scn).find((i) => i.key === key);
  return input ? fmt(input, n.value) : String(n.value);
};

function Applied({ scn }: { scn: Scenario }) {
  const ai = scn.ai!;
  return (
    <div className="enrich-review">
      <p>已应用 AI 细化（{new Date(ai.appliedAt).toLocaleDateString('zh-CN')}）：</p>
      <ul className="enrich-applied">
        {ai.values.map((v) => <li key={`${v.worldIndex}-${v.key}`}>{worldName(scn, v.worldIndex)} · {v.label}：{SRC_SHORT[v.before.source] ?? '猜的'} {shown(scn, v.key, v.before)} → AI 估 {shown(scn, v.key, v.after)}</li>)}
        {ai.events.map((e) => <li key={`${e.worldIndex}-${e.riskId}`}>{worldName(scn, e.worldIndex)} · 🤖{e.title}</li>)}
        {ai.lines.length > 0 && <li>{ai.lines.length} 句日记（日记里带 🤖 的就是）</li>}
      </ul>
    </div>
  );
}
