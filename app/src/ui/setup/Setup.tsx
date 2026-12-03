// Quick setup (manual 5.3 S1, D59): what we understood, ≤3 tap questions (age, savings, style) that are already
// answered — by the player's last game or as "?" guesses — so 直接开始推演 works at once. Everything else is
// under 「更多情况（选填）」 or in the play screen's ✏️ 改数字.
import { useSetup } from './setupStore.ts';
import { useGame } from '../../state/game.ts';
import { scenarioFromDraft } from './sample.ts';
import { CharacterPicker } from './CharacterPicker.tsx';
import { SAVINGS_BANDS, SAVINGS_BY_AGE, type SavingsBand } from '../../content/locale-cn.ts';
import { STYLE_LABEL, STYLE_RULE_HINT } from '../../content/copy.ts';
import type { Style } from '../../engine/types.ts';
import { AiReadNote } from '../ai/AiReadNote.tsx';
import { JobMore } from './JobMore.tsx';
import { AGES, GUESS, pickState, rememberTapped, tap } from './answers.ts';
import { Chips, Q, StartRow } from './fields.tsx';
import { startAndPlay, useOpenAtTop } from './startNow.ts';
import { yenShort } from '../../lib/format.ts';
import './setup.css';

const TRAITS: Array<[string, string]> = [['other', '普通公司'], ['big_company', '大厂'], ['state_job', '国企/体制内'], ['startup', '创业公司']];

export function Setup() {
  const d = useSetup();
  const { go } = useGame();
  useOpenAtTop();
  const r = d.reading;
  const stated: string[] = [];
  if (r.b.commuteMinutesOneWay) stated.push(`新工作单程通勤 ${r.b.commuteMinutesOneWay.value} 分钟`);
  if (r.b.grossRatio) stated.push(`新工作工资 ×${r.b.grossRatio.ratio}`);
  if (r.a.grossMonthly) stated.push(`现在月薪 ¥${r.a.grossMonthly.value.toLocaleString()}`);
  if (r.b.grossMonthly) stated.push(`新工作月薪 ¥${r.b.grossMonthly.value.toLocaleString()}`);
  if (r.b.workHoursPerWeek) stated.push(`新工作每周 ${r.b.workHoursPerWeek.value} 小时`);
  if (r.a.workHoursPerWeek) stated.push(`现在每周 ${r.a.workHoursPerWeek.value} 小时`);
  if (r.a.commuteMinutesOneWay) stated.push(`现在单程通勤 ${r.a.commuteMinutesOneWay.value} 分钟`);
  if (r.city) stated.push(`城市：${r.city}`);
  const setWorld = (i: number, p: Partial<{ name: string; trait: string }>) => d.patch({ worlds: d.worlds.map((w, j) => (j === i ? { ...w, ...p } : w)) });
  const age = d.ageBand ?? GUESS.ageBand;
  const guesses = [d.ageBand, d.savings, d.style].filter((v) => v === null).length;
  const begin = () => {
    const s = useSetup.getState();
    s.skipAi();
    rememberTapped(s.picks, { ageBand: s.ageBand ?? undefined, savings: s.savings ?? undefined, style: s.style ?? undefined, session: s.session, cityTier: s.cityTier, hasPartner: s.hasPartner });
    void startAndPlay(scenarioFromDraft(s));
  };

  return (
    <div className="setup">
      <header className="topbar"><button className="link" onClick={() => go('home')}>← 返回</button><h1 className="title">换工作 · 5年</h1></header>

      <section className="panel understood">
        <h2>我理解的是…</h2>
        {d.sentence && <p className="quote">「{d.sentence}」</p>}
        {d.sentence && <AiReadNote />}
        {stated.length ? <ul className="stated">{stated.map((s) => <li key={s}>✓ {s}</li>)}</ul>
          : <p className="muted">没读到具体数字也没关系，先用你所在城市和年龄的典型值，玩的时候点「?」就能改。</p>}
        <div className="worlds-edit">
          {d.worlds.map((w, i) => (
            <div key={i} className={`w-edit w${i}`}>
              <span className="w-tag">世界 {String.fromCharCode(65 + i)}</span>
              <input value={w.name} onChange={(e) => setWorld(i, { name: e.target.value })} aria-label={`世界${String.fromCharCode(65 + i)}的名字`} />
              <select value={w.trait} onChange={(e) => setWorld(i, { trait: e.target.value })} aria-label="公司类型">
                {TRAITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {i >= 2 && <button className="link danger" onClick={() => d.patch({ worlds: d.worlds.filter((_, j) => j !== i) })} aria-label={`去掉${w.name}`}>去掉</button>}
            </div>
          ))}
          {d.worlds.length < 3 && <button className="link" onClick={() => d.patch({ worlds: [...d.worlds, { name: '第三种可能', trait: 'other' }] })}>+ 再加一个世界</button>}
        </div>
      </section>

      <section className="panel quick-qs">
        <p className="qs-lead">下面已经先帮你选好了，不对就点一下改；直接开始也行。</p>
        <Q state={pickState(d.ageBand, 'ageBand', d.picks)}>你多大？</Q>
        <Chips label="年龄段" value={d.ageBand} guess={GUESS.ageBand} options={AGES.map((a) => [a, `${a}岁`])} onPick={(v) => d.patch({ ageBand: v, picks: tap(d.picks, 'ageBand') })} />
        <Q state={pickState(d.savings, 'savings', d.picks)}>现在大概有多少存款？</Q>
        <Chips label="存款" value={d.savings} guess="skip"
          options={[...(Object.keys(SAVINGS_BANDS) as SavingsBand[]).map((k) => [k, SAVINGS_BANDS[k].label] as [SavingsBand | 'skip', string]), ['skip', `不想说（按${age}岁常见的约${yenShort(SAVINGS_BY_AGE[age].value)}）`]]}
          onPick={(v) => d.patch({ savings: v, picks: tap(d.picks, 'savings') })} />
        <Q state={pickState(d.style, 'style', d.picks)}>你通常是…</Q>
        <Chips label="风格" value={d.style} guess={GUESS.style} options={(Object.keys(STYLE_LABEL) as Style[]).map((s) => [s, STYLE_LABEL[s]])} onPick={(v) => d.patch({ style: v, picks: tap(d.picks, 'style') })} />
        <p className="muted">{STYLE_RULE_HINT[d.style ?? GUESS.style]}。后台的 500 种未来会按这个风格自动做选择。</p>
        <JobMore />
      </section>

      <CharacterPicker />

      <StartRow session={d.session} onSession={(s) => d.patch({ session: s, picks: tap(d.picks, 'session') })} onStart={begin} guesses={guesses} />
    </div>
  );
}
