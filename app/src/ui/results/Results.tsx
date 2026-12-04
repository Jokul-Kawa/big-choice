// Results (manual 5.3 S5, redesigned 2026-11-19): 1 ending reveal with a plain reason, 2 "和现在比"
// (four areas from the start to the end), 3 one shared timeline for all worlds, 4 key turning points,
// 5 the path vs 100 futures in words, then the actions and a collapsible "更多分析" (weights and score,
// regret, ranges, money drivers, decision style, life map, reflection, branches, bad luck, poster).
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { ENDING_COPY, ENDING_COPY_FALLBACK, ENDING_WHY, STYLE_LABEL, moodWord } from '../../content/copy.ts';
import { BAD_LUCK } from '../../content/badluck.ts';
import { analyzePath, compareWorlds, scoreOf, styleReadout, type Ensemble, type PathAnalysis, type TimeCurve } from '../../engine/ensemble.ts';
import { ENDING_BY_ID, type EndingRarity } from '../../engine/endings.ts';
import type { LedgerCategory, Style } from '../../engine/types.ts';
import type { RunSummary } from '../../engine/sim.ts';
import { percentileSorted } from '../../engine/math.ts';
import { ensembleAsync } from '../../worker/client.ts';
import { playSfx } from '../../lib/sfx.ts';
import { challengeOfScenario, RANDOM_CHALLENGE, recordClearedChallenge } from '../../content/packs/challenges.ts';
import { startAndPlay } from '../setup/startNow.ts';
import { awardBadge, recordEndings } from '../../lib/storage.ts';
import { makeProof } from '../../shop/proof.ts';
import { FEATURES } from '../../features.ts';
import { openKeepsake, openShop } from '../shop/shopNav.ts';
import { PaidBadge } from '../shop/Claim.tsx';
import { openPaywall } from '../shop/paywall.ts';
import { useOwned } from '../../shop/entitlements.ts';
import '../shop/shop.css';
import { pct, yen, yenShort } from '../../lib/format.ts';
import { choicesSentence, heroSentence, pathWords, turningPoints, worldFacts, type PathWords, type WorldFacts } from '../../lib/debrief.ts';
import { HousingDebrief } from './HousingDebrief.tsx';
import { MergedTimeline, type ChartArea } from './MergedTimeline.tsx';
import { TurningPoints } from './TurningPoints.tsx';
import { VsToday } from './VsToday.tsx';
import './results.css';
import { useCosmetics } from '../../shop/cosmetics.ts';
import { cardBackClass } from '../cardBack.ts';
import { EndingMedallion } from '../shared/EndingMedallion.tsx';
import { UiIcon, type UiIconName } from '../shared/Icons.tsx';

const LifeMap = lazy(() => import('./LifeMap.tsx').then((m) => ({ default: m.LifeMap })));
const BranchPanel = lazy(() => import('./Replay.tsx').then((m) => ({ default: m.BranchPanel })));
const BadLuckPanel = lazy(() => import('./Replay.tsx').then((m) => ({ default: m.BadLuckPanel })));
const PosterStudio = lazy(() => import('../poster/PosterStudio.tsx').then((m) => ({ default: m.PosterStudio })));
const GuessEditor = lazy(() => import('../play/GuessEditor.tsx').then((m) => ({ default: m.GuessEditor })));

const RARITY: Record<EndingRarity, string> = { common: '常见结局', rare: '稀有结局', legendary: '传说结局', hidden: '隐藏结局' };
const PRESETS: Record<string, { money: number; time: number; risk: number; emotion: number }> = {
  '平衡': { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
  '钱优先': { money: 0.5, time: 0.15, risk: 0.2, emotion: 0.15 },
  '生活优先': { money: 0.15, time: 0.35, risk: 0.15, emotion: 0.35 },
  '抗风险优先': { money: 0.25, time: 0.15, risk: 0.45, emotion: 0.15 },
};
type HousingRateId = 'cautious' | 'flat' | 'warm';
const HOUSING_RATES: Array<{ id: HousingRateId; label: string; hint: string; min: number; value: number; max: number }> = [
  { id: 'cautious', label: '偏谨慎（默认）', hint: '每年 −6% ~ +3%', min: -0.06, value: -0.01, max: 0.03 },
  { id: 'flat', label: '平稳横盘', hint: '每年 −3% ~ +3%', min: -0.03, value: 0, max: 0.03 },
  { id: 'warm', label: '温和回暖', hint: '每年 −1% ~ +5%', min: -0.01, value: 0.02, max: 0.05 },
];
const sameWeights = (a: { money: number; time: number; risk: number; emotion: number }, b: { money: number; time: number; risk: number; emotion: number }) =>
  Math.abs(a.money - b.money) < 0.01 && Math.abs(a.time - b.time) < 0.01 && Math.abs(a.risk - b.risk) < 0.01 && Math.abs(a.emotion - b.emotion) < 0.01;

function personaOf(readout: ReturnType<typeof styleReadout>, tacticsCount: number, avgChoiceDelta: number): { icon: UiIconName; title: string; line: string } {
  if (tacticsCount > 0 && avgChoiceDelta > 1) {
    return { icon: 'spark', title: '实战操盘手', line: `你不仅亲自拍板，还主动用掉 ${tacticsCount} 次临时锦囊扭转局势，比自动选择多抢回了不少空间。` };
  }
  if (readout.decisions === 0) {
    return { icon: 'compass', title: '顺势观察家', line: '你选择退后一步，让平行世界按本来的惯性自然演进，冷静旁观每条路的长期代价。' };
  }
  if (readout.best.length === 1 && readout.best[0] === 'bold') {
    return { icon: 'flame', title: '孤勇破局者', line: '遇到岔路时你敢下注、愿意用波动换上限，不怕折腾，更在乎有没有闯出新可能。' };
  }
  if (readout.best.length === 1 && readout.best[0] === 'cautious') {
    return { icon: 'medal', title: '稳健守门员', line: '你对现金流和安全垫格外敏感，宁可慢一点也不轻易冒险，总能先把底线守牢。' };
  }
  return { icon: 'scale', title: '精算平衡师', line: '你会在钱、时间和心情之间反复权衡，既不会盲目冲动，也不会错过值得把握的拐点。' };
}
const CAT_ZH: Partial<Record<LedgerCategory, string>> = {
  salary: '工资', bonus: '年终奖', si_hf: '五险一金', iit: '个税', rent: '房租', living: '生活费', commute: '通勤花费',
  event: '各种事件', severance: '补偿金', tuition: '学费和备考', cash_yield: '存款利息', other_income: '其他收入', one_off: '一次性支出', debt_interest: '欠款利息',
  housing_costs: '物业和维修', home_price: '房款', loan_draw: '贷款到账', mortgage_interest: '房贷利息', mortgage_principal: '还本金', home_sale: '卖房款', transaction: '交易税费', renovation: '装修', moving: '搬家',
};

function rarityWords(a: PathAnalysis): string {
  if (a.rarity === 'hidden') return '只有你亲手做的选择才能走到，自动选择的 100 种未来里一种都没有。';
  const n = Math.round(a.endingShare * 100);
  if (n === 0) return '100 种可能的未来里几乎没有这个结局，是你的选择走到了这里。';
  return `100 种可能的未来里有 ${n} 种是这个结局。`;
}

function EndingHero({ wi, a, fresh, facts }: { wi: number; a: PathAnalysis; fresh: boolean; facts: WorldFacts[] }) {
  const scn = useGame((s) => s.scn)!;
  const d = ENDING_BY_ID[a.endingId];
  const c = ENDING_COPY[a.endingId] ?? ENDING_COPY_FALLBACK;
  const why = ENDING_WHY[a.endingId];
  const cardBack = useCosmetics((s) => s.cardBack);
  return (
    <article className={`hero w${wi} r-${a.rarity}${cardBackClass(cardBack)}`} style={{ animationDelay: `${wi * 0.15}s` }}>
      <div className="hero-top">
        <span className="hero-world"><i aria-hidden="true" />{scn.options[wi].name}</span>
        {fresh && <span className="hero-new">第一次解锁</span>}
      </div>
      <div className="hero-icon"><EndingMedallion endingId={a.endingId} rarity={a.rarity} size="hero" /></div>
      <h3 className="hero-name">{d?.zh ?? a.endingId}</h3>
      <p className="hero-line">{c.line}</p>
      <p className="hero-sentence">{heroSentence(facts, wi)}</p>
      <p className="hero-why">{why && <><span>为什么是这个结局：</span>{why}</>}</p>
      <p className="hero-rarity"><span className={`hero-pill r-${a.rarity}`}>{RARITY[a.rarity]}</span>{rarityWords(a)}</p>
    </article>
  );
}

function DotRow({ wi, a }: { wi: number; a: PathAnalysis }) {
  const ens = useGame((s) => s.ens)!;
  const n = Math.min(100, ens.worlds[wi].summaries.length);
  const mine = Math.min(Math.max(0, n - 1), Math.round(a.betterThan * n));
  return (
    <div className={`dots w${wi}`} role="img" aria-label={`你这条路比 100 种未来里的 ${Math.round(a.betterThan * 100)} 种好`}>
      {Array.from({ length: n }, (_, i) => <span key={i} className={`dot${i < mine ? ' below' : ''}${i === mine ? ' me' : ''}`} />)}
    </div>
  );
}

function PathVsFutures({ wi, a, w }: { wi: number; a: PathAnalysis; w: PathWords }) {
  const { scn, paths } = useGame();
  const decided = paths[wi].result.applied.some((x) => x.fromPlayer);
  return (
    <div className={`pv w${wi}`}>
      <p className="pv-head"><span className="pv-name"><i aria-hidden="true" />{scn!.options[wi].name}</span>你这条路比 100 种未来里的 <b className="pv-n">{w.betterThan}</b> 种好。</p>
      <DotRow wi={wi} a={a} />
      <p className="pv-luck"><b>{w.luckWord}</b>：同样的运气如果全交给自动选择，会比 {w.luckRank} 种未来好。</p>
      <p className="pv-luck">{choicesSentence(w.choices, decided)}</p>
    </div>
  );
}

export function Results() {
  const { scn, ens, paths, weights, setWeights, replay, go } = useGame();
  const [fresh, setFresh] = useState<string[]>([]);
  const [note, setNote] = useState(() => { try { return localStorage.getItem(`note:${scn?.id}`) ?? ''; } catch { return ''; } });
  const [area, setArea] = useState<ChartArea>('money');
  const [cursor, setCursor] = useState<number>(() => scn?.horizonMonths ?? 0);
  const [focus, setFocus] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [editGuesses, setEditGuesses] = useState(false);
  const [timeCurve, setTimeCurve] = useState<TimeCurve>('linear');
  const [rateId, setRateId] = useState<HousingRateId>('cautious');
  const [rateCache, setRateCache] = useState<Record<string, Ensemble>>({});
  const [rateBusy, setRateBusy] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const rateSeq = useRef(0);
  const chartRef = useRef<HTMLElement>(null);

  const ready = !!scn && !!ens && paths.every((p) => p.result.complete && p.result.months.length > 0);
  const rateKey = scn ? `${scn.id}:${scn.updatedAt}:${rateId}` : '';
  const activeEns = scn?.pack === 'housing' && rateId !== 'cautious' ? (rateCache[rateKey] ?? ens) : ens;
  const analyses = useMemo(() => (ready ? scn!.options.map((_, wi) => analyzePath(scn!, CONTENT, ens!, wi, paths[wi].result, weights, timeCurve)) : []), [ready, scn, ens, paths, weights, timeCurve]);
  const facts = useMemo(() => (ready ? paths.map((p) => worldFacts(scn!, p.result)) : []), [ready, scn, paths]);
  const turns = useMemo(() => (ready ? paths.map((p, wi) => turningPoints(scn!, CONTENT, wi, p.result, p.decisions, {
    badLuck: p.meta.kind === 'badluck' ? BAD_LUCK[scn!.pack] : undefined,
  })) : []), [ready, scn, paths]);
  const words = useMemo(() => (ready ? analyses.map((a, wi) => pathWords(scn!, CONTENT, ens!, wi, paths[wi].result, a, ens!.worlds[wi].summaries.map((s) => scoreOf(s, weights, timeCurve)))) : []),
    [ready, analyses, scn, ens, paths, weights, timeCurve]);
  const cmp = useMemo(() => (ready && activeEns ? compareWorlds(activeEns, weights, 3, 2, timeCurve) : null), [ready, activeEns, weights, timeCurve]);
  const readout = useMemo(() => styleReadout(paths.flatMap((p) => p.result.applied)), [paths]);

  const endingSig = ready ? paths.map((p) => `${p.meta.id}:${p.meta.kind}:${p.result.summary?.endingId ?? ''}`).join('|') : '';
  useEffect(() => {
    if (!ready) return;
    playSfx('fanfare');
    const now = new Date().toISOString();
    // Never record unrestored bad-luck branches into the Album (Replay copy promises "不计入图鉴和评分").
    const normalItems = paths.flatMap((p, wi) => (p.meta.kind === 'badluck' ? [] : [{
      endingId: p.result.summary!.endingId, title: `${scn!.title} · ${scn!.options[wi].name}`,
      lines: p.decisions.map((d) => d.note).filter((n): n is string => !!n),
      proof: makeProof(scn!, wi, p.run, p.decisions, p.result.summary!.endingId, false),
    }]));
    if (normalItems.length) {
      void recordEndings(normalItems, now).then(setFresh);
      void awardBadge('first_ending', now);
    }
    const activeChal = challengeOfScenario(scn!);
    if (activeChal && activeChal.evaluate(paths.map((p) => p.result)).passed) {
      recordClearedChallenge(activeChal.id);
    }
  }, [ready, endingSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickHousingRate = async (next: HousingRateId) => {
    setRateId(next);
    const mySeq = ++rateSeq.current;
    if (!scn || scn.pack !== 'housing' || next === 'cautious') { setRateBusy(false); return; }
    const key = `${scn.id}:${scn.updatedAt}:${next}`;
    if (rateCache[key]) { setRateBusy(false); return; }
    const preset = HOUSING_RATES.find((r) => r.id === next)!;
    const altScn = {
      ...scn,
      options: scn.options.map((w) => (w.housing ? {
        ...w,
        housing: {
          ...w.housing,
          appreciation: { ...w.housing.appreciation, value: preset.value, min: preset.min, max: preset.max, source: 'user' as const },
        },
      } : w)),
    };
    setRateBusy(true);
    try {
      const nextEns = await ensembleAsync(altScn);
      if (mySeq !== rateSeq.current) return;
      setRateCache((prev) => ({ ...prev, [key]: nextEns }));
    } catch {
      /* keep previous ensemble on failure */
    } finally {
      if (mySeq === rateSeq.current) setRateBusy(false);
    }
  };

  if (!ready || !cmp) return <div className="center">还有世界没走完，回去继续吧。<button className="btn" onClick={() => go('play')}>返回</button></div>;
  const H = scn!.horizonMonths;
  const years = Math.round(H / 12);
  const chal = challengeOfScenario(scn!);
  const chalEval = chal ? chal.evaluate(paths.map((p) => p.result)) : null;
  const tacticsCount = scn!.plannedEvents.filter((e) => e.id.startsWith('tac:')).length;
  const avgChoiceDelta = analyses.reduce((s, a) => s + a.choices, 0) / Math.max(1, analyses.length);
  const persona = personaOf(readout, tacticsCount, avgChoiceDelta);
  const shareSummary = [
    `我在「人生沙盘」推演了《${scn!.title}》（${years}年）：`,
    ...analyses.map((a, wi) => `· ${scn!.options[wi].name} → 「${ENDING_BY_ID[a.endingId]?.zh ?? a.endingId}」（净资产 ${yenShort(facts[wi].lnwEnd)}，打败 ${Math.round(a.betterThan * 100)}% 同路未来）`),
    chalEval ? `挑战结果：${chalEval.label}` : '',
    `我的决策画像：${persona.icon} ${persona.title}`,
  ].filter(Boolean).join('\n');
  const A = 0;
  const area10 = (wi: number, f: (s: RunSummary) => number, src = activeEns!) => {
    const v = Float64Array.from(src.worlds[wi].summaries.map(f)).sort();
    return [percentileSorted(v, 10), percentileSorted(v, 50), percentileSorted(v, 90)];
  };
  const drivers = (wi: number) => {
    const sum = (k: number) => paths[k].result.months.reduce<Record<string, number>>((acc, m) => { for (const l of m.ledger) acc[l.cat] = (acc[l.cat] ?? 0) + l.amount; return acc; }, {});
    const a = sum(A), b = sum(wi);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].map((k) => ({ k, d: (b[k] ?? 0) - (a[k] ?? 0) })).filter((x) => Math.abs(x.d) > 1).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 3);
  };
  const setW = (k: keyof typeof weights, v: number) => {
    const others = (Object.keys(weights) as (keyof typeof weights)[]).filter((x) => x !== k);
    const rest = others.reduce((s, x) => s + weights[x], 0);
    const next = { ...weights, [k]: v };
    for (const x of others) next[x] = rest > 0 ? (weights[x] / rest) * (1 - v) : (1 - v) / others.length;
    setWeights(next);
  };
  const ranked = [...cmp.scores].sort((x, y) => y.median - x.median);
  const pickTurn = (wi: number, t: number) => {
    setCursor(t); setFocus(wi);
    chartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const runway0 = facts.map((f) => f.runway0);
  // mean free hours and mood from the 0–100 stats (manual 6.10: Time = free/50·100, Mood = (mood+10)·5)
  const RANGES: { label: string; f: (s: RunSummary) => number; fmt: (v: number) => string }[] = [
    { label: `💰 ${years}年后净资产`, f: (s) => s.endLnw, fmt: yenShort },
    { label: '⏰ 平均每周空闲', f: (s) => s.meanTime / 2, fmt: (v) => (v >= 49.5 ? '50小时以上' : `${Math.round(v)}小时`) },
    { label: '😊 平均心情', f: (s) => s.meanMood / 5 - 10, fmt: moodWord },
  ];

  return (
    <div className="results rs">
      <header className="topbar">
        <button className="link" onClick={() => go('play')}>← 回到沙盘</button>
        <h1 className="title">{scn!.title}</h1>
        <button className="btn ghost" onClick={() => go('album')}>结局图鉴</button>
      </header>

      <section className="rs-heroes" aria-label="结局">
        <p className="rs-kicker">{years} 年过去了，每个世界走到了这里</p>
        <div className={`rs-hero-grid n${analyses.length}`}>
          {analyses.map((a, wi) => <EndingHero key={wi} wi={wi} a={a} fresh={fresh.includes(a.endingId)} facts={facts} />)}
        </div>
        {chal && chalEval && (
          <div className={`rs-chal${chalEval.passed ? ' pass' : ''}`} role="status">
            <div className="rs-chal-main">
              <strong>{chalEval.label}</strong>
              <span>{chalEval.detail}</span>
              <small className="muted">目标：{chal.goalText}</small>
            </div>
            <button type="button" className="btn ghost" onClick={() => void startAndPlay(RANDOM_CHALLENGE.build())}><UiIcon name="dice" size={14} /> 再抽一局盲盒</button>
          </div>
        )}
        <div className="rs-persona">
          <span className="rs-p-icon" aria-hidden="true"><UiIcon name={persona.icon} size={20} /></span>
          <div className="rs-p-body">
            <b>决策画像：{persona.title}</b>
            <p>{persona.line}</p>
          </div>
          <button type="button" className="btn ghost rs-share-btn" onClick={() => {
            void navigator.clipboard?.writeText(shareSummary).then(() => {
              setCopiedShare(true);
              setTimeout(() => setCopiedShare(false), 2400);
            }).catch(() => {});
          }}>
            {copiedShare ? <><UiIcon name="check" size={14} /> 已复制战绩</> : <><UiIcon name="copy" size={14} /> 复制战绩文案</>}
          </button>
        </div>
      </section>

      <section className="panel rs-sec">
        <h2>和现在比</h2>
        <p className="muted rs-lead">从做决定那天（空闲和心情从第1个月）到{years}年后，四个方面各变成了什么样。</p>
        <VsToday facts={facts} />
      </section>

      <section className="panel rs-sec" ref={chartRef}>
        <h2>放在一条时间线上比</h2>
        <p className="muted rs-lead">几个世界放在同一条时间轴上，一个月一个月地比。点图上任意一个月，看看那个月各个世界发生了什么；点下面的世界名字，只看它。</p>
        <MergedTimeline area={area} setArea={setArea} cursor={cursor} setCursor={setCursor} focus={focus} setFocus={setFocus} runway0={runway0} />
      </section>

      <section className="panel rs-sec">
        <h2>关键节点：影响最大的事</h2>
        <p className="muted rs-lead">每个世界里最要紧的几个时刻，按时间排。你的选择是和"换个选法、运气不变"重新算一遍比出来的。点一条，在上面的图里看那个月。</p>
        <div className={`tp-grid n${turns.length}`}>
          {turns.map((list, wi) => <TurningPoints key={wi} wi={wi} list={list} active={focus === wi ? cursor : null} onPick={pickTurn} />)}
        </div>
      </section>

      {scn!.pack === 'housing' && <HousingDebrief />}

      <section className="panel rs-sec">
        <h2>你这条路，和另外 100 种未来比</h2>
        <p className="muted rs-lead">同一个选择，换一种运气就是另一种未来。每个点是一种未来，从差到好排，圈出来的是你走的这条。好坏按钱、空闲、心情、抗风险四样一起算。</p>
        {analyses.map((a, wi) => <PathVsFutures key={wi} wi={wi} a={a} w={words[wi]} />)}
      </section>

      {scn!.options.length > 1 && (
        <section className="panel rs-sec rs-whatif" aria-label="换个假设再算一遍">
          <div className="wi-head">
            <h2><UiIcon name="sliders" size={16} /> 换个假设，看看结论会不会翻盘</h2>
            {rateBusy && <span className="wi-busy">重新推演中…</span>}
          </div>
          <p className="muted rs-lead">结论往往藏在你的前提里。切换下面的看法，实时重算 {activeEns!.runs} 种可能的未来（不影响上面你亲手走出的结局）。</p>
          <div className="wi-rows">
            <div className="wi-row">
              <span className="wi-label">你在乎什么</span>
              <div className="wi-pills">
                {Object.entries(PRESETS).map(([k, v]) => (
                  <button key={k} className={`chip${sameWeights(weights, v) ? ' on' : ''}`} onClick={() => setWeights(v)}>{k}</button>
                ))}
              </div>
            </div>
            <div className="wi-row">
              <span className="wi-label">空闲时间怎么算</span>
              <div className="wi-pills">
                <button className={`chip${timeCurve === 'linear' ? ' on' : ''}`} onClick={() => setTimeCurve('linear')}>每多1小时都很值钱（默认）</button>
                <button className={`chip${timeCurve === 'diminishing' ? ' on' : ''}`} onClick={() => setTimeCurve('diminishing')}>够用就行，高薪更容易追平</button>
              </div>
            </div>
            {scn!.pack === 'housing' && (
              <div className="wi-row">
                <span className="wi-label">未来房价怎么看</span>
                <div className="wi-pills">
                  {HOUSING_RATES.map((r) => (
                    <button key={r.id} className={`chip${rateId === r.id ? ' on' : ''}`} onClick={() => void pickHousingRate(r.id)} title={r.hint}>
                      {r.label} <span className="wi-sub">{r.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="wi-result">
            <p className="wi-verdict">
              {cmp.tooClose
                ? '按目前这套条件，几条路难分高下（综合分差不到 3 分）。决定权在你。'
                : <>按目前这套条件：<b>{scn!.options.find((w) => w.id === ranked[0].worldId)!.name}</b> 综合分更高。决定权在你。</>}
            </p>
            <div className={`wi-cards n${cmp.scores.length}`}>
              {cmp.scores.map((s, i) => {
                const winVsOther = cmp.scores.length === 2 ? Math.round(cmp.beats[i][1 - i] * 100) : null;
                const medLnw = scn!.pack === 'housing' ? area10(i, (x) => x.endLnw)[1] : null;
                return (
                  <div key={s.worldId} className={`wi-card w${i}${!cmp.tooClose && s.worldId === ranked[0].worldId ? ' lead' : ''}`}>
                    <span className="wi-name"><i aria-hidden="true" />{scn!.options[i].name}</span>
                    <strong className="wi-score">{Math.round(s.median)} 分</strong>
                    <span className="wi-meta">
                      {winVsOther !== null ? `100 种未来里领先 ${winVsOther} 种` : `100 种里后悔 ${Math.round(s.regret * 100)} 种`}
                    </span>
                    {medLnw !== null && <span className="wi-meta">{years}年后常见净资产 {yenShort(medLnw)}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="panel actions rs-actions">
        <button className="btn primary" onClick={() => replay('same')}>换个选择再玩一次</button>
        <button className="btn" onClick={() => replay('another')}>换一种运气</button>
        <button className="btn" onClick={() => replay('hard')}>看看运气差的未来</button>
        <button className="btn ghost" onClick={() => setEditGuesses(true)}>改真实情况重新算</button>
      </section>
      {FEATURES.shop && (
        <ResultsShopLinks />
      )}

      <details className="rs-more" onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
        <summary>更多分析<span className="muted">：按你在乎的打分、100 种未来的范围、钱花在哪、决策风格、人生地图、回到过去、倒霉年、海报</span></summary>

        {moreOpen && (
          <>
            <section className="panel">
              <h2>什么对你更重要？</h2>
              <p className="muted">综合分 0–100：把钱、空闲、心情、抗风险四样的分数按下面的比例加起来。只是帮你想清楚，不替你做决定。</p>
              <div className="presets">{Object.entries(PRESETS).map(([k, v]) => <button key={k} className="chip" onClick={() => setWeights(v)}>{k}</button>)}</div>
              <div className="weights">
                {(['money', 'time', 'risk', 'emotion'] as const).map((k) => (
                  <label key={k}>
                    <span>{{ money: '钱', time: '空闲', risk: '抗风险', emotion: '心情' }[k]}</span>
                    <input type="range" min={0} max={1} step={0.05} value={weights[k]} onChange={(e) => setW(k, Number(e.target.value))} />
                    <span className="w-val">{pct(weights[k])}</span>
                  </label>
                ))}
              </div>
              <div className="scores">
                {cmp.tooClose
                  ? <p className="tie">按你的比例，几条路难分高下（差不到 3 分）。</p>
                  : <p>按你的比例：<b>{scn!.options.find((w) => w.id === ranked[0].worldId)!.name}</b> 的分更高。决定权在你。</p>}
                {cmp.scores.map((s, i) => (
                  <p key={s.worldId}>{scn!.options[i].name}：一般情况 <b>{Math.round(s.median)}</b> 分<span className="muted">（运气差 {Math.round(s.p10)}，运气好 {Math.round(s.p90)}）</span>
                    {cmp.scores.length > 1 && <>；100 种未来里有 <b>{Math.round(s.regret * 100)}</b> 种，选别的路会明显更好</>}</p>
                ))}
              </div>
            </section>

            <section className="panel">
              <h2>100 种未来的范围</h2>
              <p className="muted">全交给自动选择、只换运气：运气差（100 种里排第 10）/ 一般（第 50）/ 运气好（第 90）。</p>
              <div className="rs-table-wrap">
                <table className="areas">
                  <thead><tr><th />{scn!.options.map((w) => <th key={w.id}>{w.name}</th>)}</tr></thead>
                  <tbody>
                    {RANGES.map((r) => (
                      <tr key={r.label}>
                        <th>{r.label}</th>
                        {scn!.options.map((_, wi) => { const [p10, p50, p90] = area10(wi, r.f); return <td key={wi}><span className="muted">{r.fmt(p10)}</span> / <b>{r.fmt(p50)}</b> / <span className="muted">{r.fmt(p90)}</span></td>; })}
                      </tr>
                    ))}
                    <tr>
                      <th>🛡️ 出现"存款撑不过3个月"</th>
                      {scn!.options.map((_, wi) => <td key={wi}><b>{Math.round(activeEns!.worlds[wi].pRunwayLt3 * 100)}</b> / 100 种</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {scn!.options.length > 1 && (
              <section className="panel">
                <h2>钱花在哪不一样</h2>
                {scn!.options.slice(1).map((w, i) => (
                  <div key={w.id}>
                    <p className="muted">{years}年加起来，{w.name} 比 {scn!.options[A].name} 差别最大的三项（你玩的这两条路）：</p>
                    <ul className="drivers">{drivers(i + 1).map((x) => <li key={x.k}>{CAT_ZH[x.k as LedgerCategory] ?? '其他'}<b className={x.d >= 0 ? 'pos' : 'neg'}>{x.d >= 0 ? '+' : '−'}{yen(Math.abs(x.d))}</b></li>)}</ul>
                  </div>
                ))}
              </section>
            )}

            <section className="panel">
              <h2>你的决策风格</h2>
              {readout.decisions === 0 ? <p className="muted">这一局你没有亲自做选择，全交给了自动选择。</p> : (
                <p>你做了 <b>{readout.decisions}</b> 个选择：
                  {(['cautious', 'balanced', 'bold'] as Style[]).map((s) => <span key={s} className={readout.best.includes(s) ? 'chip on' : 'chip'}>{STYLE_LABEL[s]} {readout.matches[s]}/{readout.decisions}</span>)}
                  {readout.best.length > 0 && <> —— 最像「{readout.best.map((s) => STYLE_LABEL[s]).join('」和「')}」。</>}
                </p>
              )}
              <p className="muted">只描述你怎么选，不评判好坏。</p>
            </section>

            <Suspense fallback={<p className="muted" style={{ textAlign: 'center' }}>正在加载更多分析…</p>}>
              <section className="panel">
                <h2>人生地图</h2>
                <p className="muted">一格是一个月，一行是一年，颜色是那个月的心情。</p>
                <div className="lifemaps">{scn!.options.map((w, wi) => <LifeMap key={w.id} wi={wi} />)}</div>
              </section>

              <section className="panel">
                <h2>如果已经选了，你会更轻松还是更后悔？</h2>
                <textarea value={note} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem(`note:${scn!.id}`, e.target.value); } catch { /* private mode */ } }}
                  placeholder="写点此刻的想法，只保存在当前设备" rows={3} />
              </section>

              <BranchPanel />
              <BadLuckPanel />
              <PosterStudio />
            </Suspense>
          </>
        )}
      </details>

      {editGuesses && <Suspense fallback={null}><GuessEditor worldIndex={null} object="all" onClose={() => setEditGuesses(false)} /></Suspense>}

      <p className="disclaimer">仅供推演参考，不构成投资建议。结果基于你的输入和公开参考数据（截至2026年11月），概率多为估算值。</p>
    </div>
  );
}

/** Keepsake links under the replay buttons (D55, D56): 人生纪念册 and 打印海报 with lock chips when not owned. Only on
 *  the results page, after the endings — never during play. */
function ResultsShopLinks() {
  const ownBook = useOwned('keepsake_book');
  return (
    <p className="rs-shop">
      <span className="rs-shop-item">
        <button className="link" onClick={() => (ownBook ? openKeepsake() : openPaywall('keepsake_book'))}>📖 把这一局做成纪念册</button>
        <PaidBadge itemId="keepsake_book" />
      </span>
      <span className="rs-shop-item">
        <button className="link" onClick={() => openPaywall('poster_print')}>🖼️ 打印成海报</button>
        <PaidBadge itemId="poster_print" />
      </span>
      <button className="link" onClick={() => openShop()}>🛍 小铺</button>
    </p>
  );
}
