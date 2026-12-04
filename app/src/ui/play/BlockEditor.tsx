// Block editor (manual 6.18 step 4 and 6): one line per effect block with sliders held inside the
// custom limits. Used for "✏️ My own way" and planned events, with or without AI.
import type { EffectBlock, StateFlag, TimeKind } from '../../engine/types.ts';
import { previewTags, type StateView } from '../../engine/blocks.ts';
import {
  CUSTOM_FLAGS, FLAG_LABEL, JOB_MULT_RANGE, KIND_LABEL, MANUAL_KINDS, MONTHS_RANGE, PROB_MAX, REST_RANGE, RISK_LABEL, TIME_LABEL,
  describe, limitsFor, newBlock, type ClampNoteCn, type LimitView, type Range, type SimpleBlock, type SimpleKind,
} from '../../lib/customBlocks.ts';
import '../ai/ai.css';

function Slider({ label, value, g, onChange, show }: { label: string; value: number; g: Range; onChange: (v: number) => void; show: string }) {
  return (
    <>
      <span>{label} <b>{show}</b></span>
      <input type="range" min={g.min} max={g.max} step={g.step} value={value} aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))} />
    </>
  );
}

function Line({ b, view, onChange, onRemove }: { b: SimpleBlock; view: LimitView; onChange: (b: SimpleBlock) => void; onRemove: () => void }) {
  const g = limitsFor(b.kind, view);
  const set = (p: Partial<SimpleBlock>) => onChange({ ...b, ...p, src: 'user' });
  const valueLabel: Partial<Record<SimpleKind, string>> = {
    salary: '工资变成几倍', cash: '一次性金额（负数=花钱）', expense: '每月开销变化（负数=省钱）', income: '每月新收入', hours: '每周小时数',
    mood: '心情变化', feeling: '长期感受', risk: '发生概率倍数', job: '找工作月数',
  };
  const show = (x: number) => (b.kind === 'salary' || b.kind === 'risk' ? `×${x.toFixed(2)}` : ['cash', 'expense', 'income'].includes(b.kind) ? `¥${Math.round(x).toLocaleString()}` : String(x));
  return (
    <div className="block">
      <div className="block-head">
        <span>{describe(b)}</span>
        <span>
          {b.src === 'ai_assumed' && <span className="ai-src" title="AI 给的数，可以拖动修改">AI 估的</span>}
          <button className="link" onClick={onRemove} aria-label={`删除：${describe(b)}`}>✕</button>
        </span>
      </div>
      <div className="block-ctl">
        {b.kind !== 'flag' && <Slider label={valueLabel[b.kind] ?? '数值'} value={b.value} g={g} onChange={(v) => set({ value: v })} show={show(b.value)} />}
        {b.kind === 'hours' && (<><span>做什么</span>
          <select value={b.timeKind ?? 'other'} onChange={(e) => set({ timeKind: e.target.value as TimeKind })} aria-label="时间用在哪">
            {(['work', 'learning', 'care', 'chore', 'commute', 'other'] as TimeKind[]).map((k) => <option key={k} value={k}>{TIME_LABEL[k]}</option>)}
          </select></>)}
        {b.kind === 'flag' && (<><span>状态</span>
          <select value={b.flag ?? 'side_project'} onChange={(e) => set({ flag: e.target.value as StateFlag })} aria-label="生活状态">
            {CUSTOM_FLAGS.map((f) => <option key={f} value={f}>{FLAG_LABEL[f]}</option>)}
          </select></>)}
        {b.kind === 'risk' && (<><span>哪件事</span>
          <select value={b.riskId ?? 'layoff'} onChange={(e) => set({ riskId: e.target.value })} aria-label="哪件事">
            {Object.entries(RISK_LABEL).map(([id, l]) => <option key={id} value={id}>{l}</option>)}
          </select></>)}
        {b.kind === 'income' && <Slider label="成功率" value={b.successProb ?? PROB_MAX} g={{ min: 0, max: PROB_MAX, step: 0.05 }} onChange={(v) => set({ successProb: v })} show={`${Math.round((b.successProb ?? PROB_MAX) * 100)}%`} />}
        {b.kind === 'job' && <>
          <Slider label="先休息" value={b.months ?? 0} g={REST_RANGE} onChange={(v) => set({ months: v })} show={`${b.months ?? 0} 个月`} />
          <Slider label="新工资倍数" value={b.salaryMult ?? 1} g={JOB_MULT_RANGE} onChange={(v) => set({ salaryMult: v })} show={`×${(b.salaryMult ?? 1).toFixed(2)}`} />
        </>}
        {b.kind !== 'cash' && b.kind !== 'mood' && b.kind !== 'job' &&
          <Slider label="持续" value={b.months ?? 24} g={MONTHS_RANGE} onChange={(v) => set({ months: v })} show={`${b.months ?? 24} 个月`} />}
      </div>
    </div>
  );
}

export function BlockEditor({ blocks, view, notes, onChange }: { blocks: SimpleBlock[]; view: LimitView; notes?: ClampNoteCn[]; onChange: (b: SimpleBlock[]) => void }) {
  return (
    <div className="blocks">
      {blocks.map((b, i) => (
        <Line key={i} b={b} view={view} onChange={(nb) => onChange(blocks.map((x, j) => (j === i ? nb : x)))} onRemove={() => onChange(blocks.filter((_, j) => j !== i))} />
      ))}
      {notes && notes.length > 0 && (
        <ul className="clamp-notes" aria-label="按上限调整过">{notes.map((n, i) => <li key={i}>⚠ {n.text}</li>)}</ul>
      )}
      <div className="block-add">
        <span className="muted small">+ 加一条：</span>
        {MANUAL_KINDS.map((k) => <button key={k} className="chip small" onClick={() => onChange([...blocks, newBlock(k, view)])}>{KIND_LABEL[k]}</button>)}
      </div>
    </div>
  );
}

/** ↑↓ arrows for the next 12 months (S3 AC1), same rules as the fixed options' tags. */
export function PreviewArrows({ effects, view }: { effects: EffectBlock[]; view: StateView }) {
  const t = previewTags(effects, view);
  const one = (n: number, icon: string, name: string) => (
    <span className={`ptag ${n > 0 ? 'up' : n < 0 ? 'down' : ''}`} aria-label={`${name} ${n > 0 ? '增加' : n < 0 ? '减少' : '不变'}`}>
      {icon}{n === 0 ? '−' : (n > 0 ? '↑' : '↓').repeat(Math.abs(n))}
    </span>
  );
  return <span className="ptags">{one(t.money, '💰', '钱')}{one(t.time, '⏰', '时间')}{one(t.mood, '😊', '心情')}</span>;
}
