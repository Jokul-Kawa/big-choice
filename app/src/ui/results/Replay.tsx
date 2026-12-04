// Results blocks for replaying (manual 5.3 S5 row 9, 6.8, 6.20):
// rewind to a key moment, compare branches side by side, and the bad-luck challenge with its verdict.
import { useMemo } from 'react';
import { useGame, simBranch } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { ENDING_COPY, moodWord } from '../../content/copy.ts';
import { shortTitle } from '../../content/diary.ts';
import { kmTextAt } from '../../content/situation.ts';
import { BAD_LUCK, BAD_LUCK_VERDICT } from '../../content/badluck.ts';
import { analyzePath, type PathAnalysis } from '../../engine/ensemble.ts';
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { badLuckReport, type BadLuckReport } from '../../engine/badluck.ts';
import type { MonthRecord, RunResult } from '../../engine/sim.ts';
import type { Decision, Scenario } from '../../engine/types.ts';
import { firstDifference, type BranchMeta } from '../../lib/branches.ts';
import { monthLabel, yenShort } from '../../lib/format.ts';
import './replay.css';

const letter = (wi: number) => String.fromCharCode(65 + wi);
const kmNameAt = (scn: Scenario, wi: number, months: MonthRecord[], id: string, t: number) => {
  const km = CONTENT.keyMoments[id];
  return km ? shortTitle(kmTextAt(km, scn, wi, months, t).title) : id;
};
const optNameAt = (scn: Scenario, wi: number, months: MonthRecord[], kmId: string, t: number, d: Decision['pick']) => {
  if (d.kind === 'custom') return '自己的办法';
  const km = CONTENT.keyMoments[kmId];
  const label = km ? shortTitle(kmTextAt(km, scn, wi, months, t).label(d.optionId)) : d.optionId;
  return label + (d.kind === 'auto' ? '（自动选的）' : '');
};

interface Row { meta: BranchMeta; current: boolean; decisions: Decision[]; result: RunResult; a: PathAnalysis }

function useBranchRows(wi: number): Row[] {
  const { scn, ens, paths, branches, weights } = useGame();
  return useMemo(() => {
    if (!scn || !ens) return [];
    const cur = paths[wi];
    const rows: Row[] = [];
    for (const b of branches[wi] ?? []) {
      if (b.kind !== 'path') continue;
      const result = simBranch(scn, wi, b.run, b.decisions, 'path');
      if (result.complete) rows.push({ meta: b, current: false, decisions: b.decisions, result, a: analyzePath(scn, CONTENT, ens, wi, result, weights) });
    }
    if (cur.meta.kind === 'path' && cur.result.complete) rows.push({ meta: cur.meta, current: true, decisions: cur.decisions, result: cur.result, a: analyzePath(scn, CONTENT, ens, wi, cur.result, weights) });
    return rows;
  }, [scn, ens, paths, branches, weights, wi]);
}

function Fork({ wi, row, base }: { wi: number; row: Row; base: Row }) {
  const scn = useGame((s) => s.scn)!;
  if (row === base) return <p className="br-fork">现在这条路</p>;
  const i = firstDifference(base.decisions, row.decisions);
  const d = i >= 0 ? row.decisions[i] : undefined;
  const b = i >= 0 ? base.decisions[i] : undefined;
  if (row.result.run !== base.result.run) return <p className="br-fork">另一种运气（第 {row.result.run + 1} 号未来）</p>;
  if (!d || !b || d.keyMomentId !== b.keyMomentId) return <p className="br-fork">{i < 0 ? '和现在选得一样' : `从${monthLabel((d ?? b)!.t, scn)}起走上不同的路`}</p>;
  return <p className="br-fork">{monthLabel(d.t, scn)} · {kmNameAt(scn, wi, row.result.months, d.keyMomentId, d.t)}：<b>{optNameAt(scn, wi, row.result.months, d.keyMomentId, d.t, d.pick)}</b><span className="muted">（现在：{optNameAt(scn, wi, base.result.months, b.keyMomentId, b.t, b.pick)}）</span></p>;
}

function BranchCard({ wi, row, base, n }: { wi: number; row: Row; base: Row; n: number }) {
  const { switchBranch, deleteBranch, scn } = useGame();
  const d = ENDING_BY_ID[row.a.endingId];
  const months = row.result.months;
  const baseMonths = base.result.months;
  if (!months.length || !baseMonths.length) return null;
  const last = months[months.length - 1];
  const avgFree = months.reduce((s, m) => s + m.freeHours, 0) / months.length;
  const avgMood = months.reduce((s, m) => s + m.mood, 0) / months.length;
  const diff = (v: number, ref: number, fmt: (x: number) => string) => row === base ? null : <span className={v - ref >= 0 ? 'pos' : 'neg'}> {v - ref >= 0 ? '+' : '−'}{fmt(Math.abs(v - ref))}</span>;
  const baseLast = baseMonths[baseMonths.length - 1];
  const baseFree = baseMonths.reduce((s, m) => s + m.freeHours, 0) / baseMonths.length;
  return (
    <article className={`br-card w${wi}${row.current ? ' current' : ''}`} aria-label={row.current ? '当前分支' : `分支 ${n}`}>
      <header><span className="br-n">{row.current ? '当前' : `分支 ${n}`}</span><span className="muted">{new Date(row.meta.createdAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></header>
      <div className="br-end"><span aria-hidden="true">{ENDING_COPY[row.a.endingId]?.icon}</span><b>{d?.zh ?? row.a.endingId}</b></div>
      <Fork wi={wi} row={row} base={base} />
      <dl className="br-nums">
        <div><dt>{scn!.horizonMonths / 12}年后净资产</dt><dd>{yenShort(last.netWorth)}{diff(last.netWorth, baseLast.netWorth, yenShort)}</dd></div>
        <div><dt>平均空闲</dt><dd>{Math.round(avgFree)} 小时/周{diff(avgFree, baseFree, (x) => `${Math.round(x)}`)}</dd></div>
        <div><dt>平均心情</dt><dd>{moodWord(avgMood)}</dd></div>
        <div><dt>跑赢多少种未来</dt><dd><b>{Math.round(row.a.betterThan * 100)}</b>/100</dd></div>
      </dl>
      {!row.current && (
        <div className="br-actions">
          <button className="link" onClick={() => switchBranch(wi, row.meta.id)}>切换到这条</button>
          <button className="link danger" onClick={() => deleteBranch(wi, row.meta.id)}>删除</button>
        </div>
      )}
    </article>
  );
}

function WorldBranches({ wi }: { wi: number }) {
  const { scn, paths, rewind } = useGame();
  const rows = useBranchRows(wi);
  const cur = paths[wi];
  const mine = cur.meta.kind === 'path' ? cur.decisions.map((d, i) => ({ d, i })) : [];
  const base = rows.find((r) => r.current) ?? rows[rows.length - 1];
  return (
    <div className={`br-world w${wi}`}>
      <h3><span className="br-tag">世界 {letter(wi)}</span>{scn!.options[wi].name}</h3>
      {mine.length > 0 ? (
        <ol className="rewind-list" aria-label="你做过的选择">
          {mine.map(({ d, i }) => {
            const title = kmNameAt(scn!, wi, cur.result.months, d.keyMomentId, d.t);
            const picked = optNameAt(scn!, wi, cur.result.months, d.keyMomentId, d.t, d.pick);
            return (
              <li key={d.id}>
                <span className="muted">{monthLabel(d.t, scn!)}</span>
                <span>{title} → <b>{picked}</b></span>
                <button className="chip small rewind" onClick={() => rewind(wi, i)} aria-label={`回到${monthLabel(d.t, scn!)}的${title}重新选`}>↺ 回到这里重选</button>
              </li>
            );
          })}
        </ol>
      ) : <p className="muted">这条路没有停下来让你选过（或全都由系统自动选了）。</p>}
      {rows.length > 1 && base && (
        <div className="br-row" role="list">
          {rows.map((r, k) => <BranchCard key={r.meta.id} wi={wi} row={r} base={base} n={k + 1} />)}
        </div>
      )}
    </div>
  );
}

export function BranchPanel() {
  const { scn, branches } = useGame();
  if (!scn) return null;
  const any = branches.some((l) => l.some((b) => b.kind === 'path'));
  return (
    <section className="panel replay" id="branches">
      <h2>回到过去 · 换个选择</h2>
      <p className="muted">点某个关键时刻"回到这里重选"：之前的选择都保留，运气也一样，只有你换掉的那一步和之后会变。原来那条路会存成一个分支{any ? '，下面并排对比' : ''}。每个世界最多存 5 条。</p>
      {scn.options.map((_, wi) => <WorldBranches key={wi} wi={wi} />)}
    </section>
  );
}

// ---------- Bad-luck mode ----------

function Verdict({ rep }: { rep: BadLuckReport }) {
  const v = BAD_LUCK_VERDICT[rep.verdict];
  return (
    <div className={`bl-verdict v-${rep.verdict}`}>
      <b>{v.zh}</b>
      <p>{v.line}</p>
      <dl>
        <div><dt>存款最少能撑</dt><dd>{Math.min(rep.minRunway, 99).toFixed(1)} 个月</dd></div>
        <div><dt>欠钱的月份</dt><dd>{rep.debtMonths} 个月</dd></div>
        <div><dt>心情最差时</dt><dd>{moodWord(rep.minMood)}</dd></div>
        <div><dt>倦怠</dt><dd>{rep.burnoutMonths} 个月</dd></div>
      </dl>
    </div>
  );
}

export function BadLuckPanel() {
  const { scn, branches, startBadLuck, lastStress } = useGame();
  const overlay = scn ? BAD_LUCK[scn.pack] : undefined;
  const runs = useMemo(() => {
    if (!scn) return [];
    return scn.options.map((_, wi) => (branches[wi] ?? []).filter((b) => b.kind === 'badluck').map((b) => {
      const r = simBranch(scn, wi, b.run, b.decisions, 'badluck');
      return { b, r, rep: r.complete ? badLuckReport(r) : null };
    }));
  }, [scn, branches]);
  if (!scn || !overlay) return null;
  const fresh = lastStress.find((x) => x.survived);
  return (
    <section className="panel replay badluck" id="badluck">
      <h2>倒霉年挑战</h2>
      <p className="bl-banner">压力测试：不是预测</p>
      <p>同样的运气底子，但把这些倒霉事<b>全部安排上</b>，看你能不能扛过去（期间没有任何好运气）：</p>
      <ul className="bl-list">{overlay.setbacks.map((s) => <li key={s.catalogId}>{s.label}</li>)}</ul>
      {fresh && <p className="bl-badge" role="status">🏅 获得徽章「熬过了倒霉年」</p>}
      <div className="bl-worlds">
        {scn.options.map((w, wi) => (
          <div key={w.id} className={`bl-world w${wi}`}>
            <h3><span className="br-tag">世界 {letter(wi)}</span>{w.name}</h3>
            {runs[wi]?.slice(-1).map(({ b, rep, r }) => rep && (
              <div key={b.id}>
                <Verdict rep={rep} />
                <p className="muted">结局：{ENDING_COPY[r.summary!.endingId]?.icon} {ENDING_BY_ID[r.summary!.endingId]?.zh ?? r.summary!.endingId}（不计入图鉴和评分）</p>
              </div>
            ))}
            <button className="btn" onClick={() => startBadLuck(wi)}>{runs[wi]?.length ? '再挑战一次' : '让这个世界过一遍倒霉年'}</button>
          </div>
        ))}
      </div>
    </section>
  );
}
