// "✏️ My own way" (manual 6.18): the player writes what they'd do; the AI (if on) translates it into
// effect blocks, code clamps them to the custom limits, the player sees plain lines and arrows, edits
// within limits and confirms. Without AI, the same editor is filled by hand. Custom options only
// change the player's own path, never the 500 background futures.
import { useEffect, useRef, useState } from 'react';
import type { DecisionPick } from '../../engine/types.ts';
import type { PendingKeyMoment } from '../../engine/sim.ts';
import { aiReady, useAi } from '../../ai/settings.ts';
import { aiErrorText } from '../../ai/client.ts';
import { aiTranslateOption, CRISIS_RE, type Realism } from '../../ai/translator.ts';
import { clampSimple, describe, engineClamp, type ClampNoteCn, type SimpleBlock } from '../../lib/customBlocks.ts';
import { HELP_LINE } from '../../content/copy.ts';
import { AiSettingsLink } from '../ai/AiSettings.tsx';
import { BlockEditor, PreviewArrows } from './BlockEditor.tsx';
import '../ai/ai.css';

const REALISM_TEXT: Record<Realism, string> = { ok: '听起来挺现实', stretched: '有点勉强，已按上限收着算', unrealistic: '这个不太现实，换成了最接近的现实做法' };

interface Props { pending: PendingKeyMoment; keyMomentTitle: string; onConfirm: (pick: DecisionPick) => void; onCancel: () => void }

export function CustomOption({ pending, keyMomentTitle, onConfirm, onCancel }: Props) {
  const settings = useAi((s) => s.settings);
  const ai = aiReady(settings);
  const view = pending.view;
  const [text, setText] = useState('');
  const [blocks, setBlocks] = useState<SimpleBlock[]>([]);
  const [notes, setNotes] = useState<ClampNoteCn[]>([]);
  const [busy, setBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState<{ realism?: Realism; nearest?: string; error?: string; dropped?: number } | null>(null);
  const [manual, setManual] = useState(!ai);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const crisis = CRISIS_RE.test(text);
  const translate = () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setBusy(true); setAiMsg(null);
    aiTranslateOption(settings, text.trim(), keyMomentTitle, c.signal)
      .then((t) => {
        if (ctl.current !== c || c.signal.aborted) return;
        const cl = clampSimple(t.blocks, view);
        setBlocks(cl.blocks); setNotes(cl.notes);
        setAiMsg({ realism: t.realism, nearest: t.nearest, dropped: t.droppedBlocks });
        setManual(true);
      })
      .catch((e) => {
        if (ctl.current !== c || c.signal.aborted) return;
        setAiMsg({ error: aiErrorText(e) });
        setManual(true);
      })
      .finally(() => { if (ctl.current === c) { ctl.current = null; setBusy(false); } });
  };

  // The engine clamps once more; after clampSimple there is nothing left for it to change.
  const final = engineClamp(blocks, view);
  const canConfirm = !crisis && !busy && (text.trim() !== '' || blocks.length > 0);
  const confirm = () => onConfirm({ kind: 'custom', text: text.trim() || '我自己的办法', effects: final.blocks, summary: blocks.map(describe) });

  return (
    <div className="custom" aria-label="我自己的办法">
      <label>
        <span>你打算怎么做？</span>
        <textarea rows={2} maxLength={80} value={text} onChange={(e) => setText(e.target.value)} placeholder="比如：先不换，晚上学编程，半年后再看" aria-label="写下你自己的办法" />
      </label>
      {crisis && <p className="help-line" role="alert">{HELP_LINE}</p>}

      {ai && !crisis && (
        <div className="custom-actions">
          {busy
            ? <><span className="muted" role="status">AI 正在帮你换算…</span><button className="btn ghost" onClick={() => ctl.current?.abort()}>取消，手动填</button></>
            : <button className="btn" disabled={!text.trim()} onClick={translate}>🤖 让 AI 帮我换算</button>}
        </div>
      )}
      {!ai && <p className="muted small">AI 没开，也可以在下面手动加上这个做法的影响。<AiSettingsLink label="开启 AI" /></p>}
      {aiMsg?.error && <p className="neg small" role="status">{aiMsg.error}。也可以在下面手动填影响。<AiSettingsLink label="查看 AI 额度 / 更换密钥" /></p>}
      {aiMsg?.realism && (
        <p className={`realism ${aiMsg.realism}`} role="status">
          {REALISM_TEXT[aiMsg.realism]}{aiMsg.nearest ? `：${aiMsg.nearest}` : '。'}
          {aiMsg.dropped ? <span className="muted">（另有 {aiMsg.dropped} 条没法换算，已跳过）</span> : null}
        </p>
      )}

      {manual && <BlockEditor blocks={blocks} view={view} notes={notes} onChange={(b) => { setBlocks(b); setNotes([]); }} />}

      {blocks.length > 0 && (
        <p className="preview-line">接下来 12 个月：<PreviewArrows effects={final.blocks} view={view} /></p>
      )}
      <p className="muted small">自定义做法只影响你眼前这一局，不影响背后的随机对比。</p>
      <div className="custom-actions">
        <button className="btn ghost" onClick={onCancel}>返回选项</button>
        <button className="btn primary" disabled={!canConfirm} onClick={confirm}>就这么办 ✓</button>
      </div>
    </div>
  );
}
