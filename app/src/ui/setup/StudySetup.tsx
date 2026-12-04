// Quick setup for Pack 2 (manual 5.2 Journey B, 7.5; D59): what we understood, then 3 tap questions (stage,
// family support, style) that are already answered — from the sentence, the last game or as "?" guesses — so
// 直接开始推演 works at once. Up to 3 worlds; the player can remove one. City and the exact allowance are optional.
import { studyScenarioFromDraft, useStudySetup } from './studySetupStore.ts';
import { useGame } from '../../state/game.ts';
import { FAMILY_SUPPORT, type FamilySupport, type Tier } from '../../content/locale-cn.ts';
import { STAGE_LABEL, STUDY_DEFAULT_WORLDS, STUDY_KIND_LABEL as KIND_LABEL, type StudyStage } from '../../content/packs/study.ts';
import { STYLE_LABEL, STYLE_RULE_HINT } from '../../content/copy.ts';
import type { Style } from '../../engine/types.ts';
import { Chips, NumField, PickTag, Q, StartRow } from './fields.tsx';
import { STUDENT_LIVING } from '../../content/locale-cn.ts';
import { GUESS, pickState, rememberTapped, tap, type AnswerKey } from './answers.ts';
import { startAndPlay, useOpenAtTop } from './startNow.ts';
import { CharacterPicker } from './CharacterPicker.tsx';
import './setup.css';

const TIERS: Array<[Tier, string]> = [[1, '北上广深'], [2, '新一线'], [3, '二线'], [4, '三线及以下']];

export function StudySetup() {
  const d = useStudySetup();
  const { go } = useGame();
  useOpenAtTop();
  const r = d.reading;
  const stated: string[] = [];
  if (r.stage) stated.push(`现在是${STAGE_LABEL[r.stage.value]}（你说的「${r.stage.quote}」）`);
  if (r.family) stated.push(`家里支持：${FAMILY_SUPPORT[r.family.value].label}（「${r.family.quote}」）`);
  if (r.city) stated.push(`城市：${r.city}`);
  const ready = d.worlds.length >= 2;
  const setName = (i: number, name: string) => d.patch({ worlds: d.worlds.map((w, j) => (j === i ? { ...w, name } : w)) });
  const missing = STUDY_DEFAULT_WORLDS.filter((w) => !d.worlds.some((x) => x.kind === w.kind));
  const stateOf = (v: unknown, k: AnswerKey, said: boolean) => (said && v !== null && !d.picks.tapped.includes(k) ? 'stated' as const : pickState(v, k, d.picks));
  const cityState = d.picks.tapped.includes('cityTier') ? 'mine' as const : r.cityTier ? 'stated' as const : d.picks.remembered.includes('cityTier') ? 'remembered' as const : 'guess' as const;
  const family = d.family ?? GUESS.family;
  const guesses = [d.stage, d.family, d.style].filter((v) => v === null).length;
  const begin = () => {
    const s = useStudySetup.getState();
    rememberTapped(s.picks, { stage: s.stage ?? undefined, family: s.family ?? undefined, style: s.style ?? undefined, session: s.session, cityTier: s.cityTier });
    void startAndPlay(studyScenarioFromDraft(s));
  };

  return (
    <div className="setup">
      <header className="topbar"><button className="link" onClick={() => go('home')}>← 返回</button><h1 className="title">考研 / 考公 / 工作 · 7年</h1></header>

      <section className="panel understood">
        <h2>我理解的是…</h2>
        {d.sentence && <p className="quote">「{d.sentence}」</p>}
        {stated.length ? <ul className="stated">{stated.map((s) => <li key={s}>✓ {s}</li>)}</ul>
          : <p className="muted">起薪、房租、上岸率这些先按同城常见水平估算，玩的时候点「填真实情况」就能改。</p>}
        <div className="worlds-edit">
          {d.worlds.map((w, i) => (
            <div key={w.kind} className={`w-edit w${i}`}>
              <span className="w-tag">世界 {String.fromCharCode(65 + i)}</span>
              <input value={w.name} onChange={(e) => setName(i, e.target.value)} aria-label={`世界${String.fromCharCode(65 + i)}的名字`} />
              {d.worlds.length > 2 && <button className="link danger" onClick={() => d.patch({ worlds: d.worlds.filter((_, j) => j !== i) })} aria-label={`去掉${w.name}`}>去掉</button>}
            </div>
          ))}
          {missing.map((w) => <button key={w.kind} className="link" onClick={() => d.patch({ worlds: STUDY_DEFAULT_WORLDS.filter((x) => x.kind === w.kind || d.worlds.some((y) => y.kind === x.kind)).map((x) => d.worlds.find((y) => y.kind === x.kind) ?? x) })}>+ 加回「{KIND_LABEL[w.kind]}」</button>)}
        </div>
      </section>

      <section className="panel quick-qs">
        <p className="qs-lead">下面已经先帮你选好了，不对就点一下改；直接开始也行。</p>
        <Q state={stateOf(d.stage, 'stage', !!r.stage)}>你现在是？</Q>
        <Chips label="阶段" value={d.stage} guess={GUESS.stage} options={(Object.keys(STAGE_LABEL) as StudyStage[]).map((s) => [s, STAGE_LABEL[s]])} onPick={(v) => d.patch({ stage: v, picks: tap(d.picks, 'stage') })} />
        <Q state={stateOf(d.family, 'family', !!r.family)}>家里能支持你多少？</Q>
        <Chips label="家里支持" value={d.family} guess={GUESS.family} options={(Object.keys(FAMILY_SUPPORT) as FamilySupport[]).map((k) => [k, FAMILY_SUPPORT[k].label])} onPick={(v) => d.patch({ family: v, picks: tap(d.picks, 'family') })} />
        <p className="muted">读书、备考和找第一份工作期间，家里每月给的生活费；不够的部分算「先跟家里借」（不算利息）。</p>
        <Q state={pickState(d.style, 'style', d.picks)}>你通常是…</Q>
        <Chips label="风格" value={d.style} guess={GUESS.style} options={(Object.keys(STYLE_LABEL) as Style[]).map((s) => [s, STYLE_LABEL[s]])} onPick={(v) => d.patch({ style: v, picks: tap(d.picks, 'style') })} />
        <p className="muted">{STYLE_RULE_HINT[d.style ?? GUESS.style]}。自动推演的 500 种未来，都会按这个习惯帮你做选择。</p>
        <details className="more">
          <summary>更多情况（选填）<span className="muted">　{r.city && r.cityTier === d.cityTier ? r.city : TIERS.find(([v]) => v === d.cityTier)?.[1]}{cityState === 'guess' ? '?' : ''}{d.allowance !== undefined ? ' · 已填生活费' : ''}</span></summary>
          <div className="small-row">
            <span>城市：</span>
            <select value={d.cityTier} onChange={(e) => d.patch({ cityTier: Number(e.target.value) as Tier, picks: tap(d.picks, 'cityTier') })} aria-label="城市级别">
              {TIERS.map(([v, l]) => <option key={v} value={v}>{l}{r.city && r.cityTier === v ? `（${r.city}）` : ''}</option>)}
            </select>
            <PickTag state={cityState} />
          </div>
          <div className="cs-grid">
            <NumField label="家里每月具体给多少" unit="元" value={d.allowance} onChange={(v) => d.patch({ allowance: v })}
              placeholder={`按「${FAMILY_SUPPORT[family].label}」估算约 ${Math.round(FAMILY_SUPPORT[family].factor * STUDENT_LIVING[d.cityTier].value / 100) * 100}`}
              hint="填了就按实际数算，不用上面的估算" />
          </div>
        </details>
      </section>

      <CharacterPicker />

      <StartRow session={d.session} onSession={(s) => d.patch({ session: s, picks: tap(d.picks, 'session') })} onStart={begin} disabled={!ready} guesses={guesses} />
    </div>
  );
}
