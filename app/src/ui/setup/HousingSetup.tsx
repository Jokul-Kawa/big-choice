// Quick setup for Pack 3 租房 vs 买房 (manual 5.2 Journey C, 7.6; D59): city, savings and price on the first
// screen, already answered (sentence, last game or "?" guess); style, couple and salaries under 更多情况. No AI needed.
import { useMemo } from 'react';
import { useGame } from '../../state/game.ts';
import { draftPrice, housingScenarioFromDraft, useHousingSetup } from './housingSetupStore.ts';
import { HOUSING_CITIES, HOUSING_DEFAULTS, HOUSING_SAVINGS_BANDS, MOVE_IN_MONTHS, SAVINGS_BY_AGE, type HousingSavingsBand } from '../../content/locale-cn.ts';
import { housingConfig, typicalPrice } from '../../content/packs/housing.ts';
import { purchasePreview } from '../../engine/housing.ts';
import { STYLE_LABEL, STYLE_RULE_HINT } from '../../content/copy.ts';
import type { Style } from '../../engine/types.ts';
import { yen, yenShort } from '../../lib/format.ts';
import { Chips, NumField, PickTag, Q, StartRow } from './fields.tsx';
import { typicalSalary, HOUSING_CITY_BY_NAME } from '../../content/locale-cn.ts';
import { typicalTakeHome } from '../../content/packs/housing.ts';
import { GUESS, pickState, rememberTapped, tap } from './answers.ts';
import { startAndPlay, useOpenAtTop } from './startNow.ts';
import { CharacterPicker } from './CharacterPicker.tsx';
import './setup.css';

const PRICE_FACTORS: Array<[number, string]> = [[0.6, '小一点'], [0.8, ''], [1, '主流'], [1.3, ''], [1.7, '大一点']];

export function HousingSetup() {
  const d = useHousingSetup();
  const { go } = useGame();
  useOpenAtTop();
  const r = d.reading;
  const price = draftPrice(d);
  const dp = r.downPaymentPct?.value ?? HOUSING_DEFAULTS.downPaymentPct.value;
  const preview = useMemo(() => purchasePreview(housingConfig(d.city, price, 'own'), price.value, dp), [d.city, price, dp]);
  const typicalSavings = SAVINGS_BY_AGE['30-34'].value * (d.couple ? 2 : 1);
  const savingsValue = d.savings && d.savings !== 'skip' ? HOUSING_SAVINGS_BANDS[d.savings].value : r.savings?.value ?? typicalSavings;
  const short = savingsValue < preview.upfront;
  const stated: string[] = [];
  if (r.cityQuote) stated.push(`城市：${r.cityQuote}${r.cityQuote !== r.city ? `（按${r.city}一档的房价房租）` : ''}`);
  if (r.price) stated.push(`房子总价 ${yenShort(r.price.value)}`);
  if (r.savings) stated.push(`存款 ${yenShort(r.savings.value)}`);
  if (r.downPaymentPct) stated.push(`首付 ${Math.round(r.downPaymentPct.value * 100)}%`);
  if (r.rent) stated.push(`房租 ${yen(r.rent.value)}/月`);
  const typical = typicalPrice(d.city);
  const typicalGross = typicalSalary(HOUSING_CITY_BY_NAME[d.city]?.tier ?? 2, '30-34').value;
  const cityState = r.city && !d.picks.tapped.includes('housingCity') ? 'stated' as const
    : d.picks.tapped.includes('housingCity') ? 'mine' as const : d.picks.remembered.includes('housingCity') ? 'remembered' as const : 'guess' as const;
  const savingsState = d.savings === null && r.savings ? 'stated' as const : pickState(d.savings, 'housingSavings', d.picks);
  const priceState = d.priceFactor !== null ? 'mine' as const : r.price ? 'stated' as const : 'guess' as const;
  const guesses = [cityState, savingsState, priceState, d.style === null ? 'guess' : 'mine'].filter((s) => s === 'guess').length;
  const begin = () => {
    const s = useHousingSetup.getState();
    rememberTapped(s.picks, { housingCity: s.city, housingSavings: s.savings ?? undefined, style: s.style ?? undefined, session: s.session, couple: s.couple });
    void startAndPlay(housingScenarioFromDraft(s));
  };

  return (
    <div className="setup">
      <header className="topbar"><button className="link" onClick={() => go('home')}>← 返回</button><h1 className="title">租房 vs 买房 · 10年</h1></header>

      <section className="panel understood">
        <h2>我理解的是…</h2>
        {d.sentence && <p className="quote">「{d.sentence}」</p>}
        {stated.length ? <ul className="stated">{stated.map((s) => <li key={s}>✓ {s}</li>)}</ul>
          : <p className="muted">两个平行世界：一边继续租房，一边现在买房。没写到的数字先按当地常见行情估算，玩的时候点「填真实情况」就能改。</p>}
        <div className="worlds-edit">
          <div className="w-edit w0"><span className="w-tag">世界 A</span><span>继续租</span></div>
          <div className="w-edit w1"><span className="w-tag">世界 B</span><span>买房（第1个月过户，第2个月开始还贷）</span></div>
        </div>
      </section>

      <section className="panel quick-qs">
        <p className="qs-lead">下面已经先帮你选好了，不对就点一下改；直接开始也行。</p>
        <Q state={cityState}>在哪个城市？</Q>
        <Chips label="城市" value={cityState === 'guess' ? null : d.city} guess={d.city} options={HOUSING_CITIES.map((c) => [c.name, c.name] as [string, string])}
          onPick={(v) => d.patch({ city: v, priceFactor: d.priceFactor, picks: tap(d.picks, 'housingCity') })} />
        <Q state={savingsState}>家里现在大概有多少存款？</Q>
        {/* A value stated in the sentence shows as a pre-selected "你说的" chip, so the player sees it is already
            answered and a band tap is a deliberate override (not a silent replacement). */}
        <Chips label="存款" value={d.savings ?? (r.savings ? 'stated' : null)} guess="skip" onPick={(v) => d.patch({ savings: v === 'stated' ? null : v, picks: v === 'stated' ? d.picks : tap(d.picks, 'housingSavings') })}
          options={[
            ...(r.savings ? [['stated', `✓ 你说的 ${yenShort(r.savings.value)}`] as ['stated', string]] : []),
            ...(Object.keys(HOUSING_SAVINGS_BANDS) as HousingSavingsBand[]).map((k) => [k, HOUSING_SAVINGS_BANDS[k].label] as [HousingSavingsBand | 'skip', string]),
            ['skip', `先不填（按${d.couple ? '两个人' : '一个人'}常见水平约${yenShort(typicalSavings)}估算）`],
          ]} />
        <Q state={priceState}>想买多少钱的房子？</Q>
        <Chips label="总价" value={d.priceFactor ?? (r.price ? -1 : null)} guess={1} onPick={(v) => d.patch({ priceFactor: v === -1 ? null : v })}
          options={[...(r.price ? [[-1, `✓ 你说的 ${yenShort(r.price.value)}`] as [number, string]] : []), ...PRICE_FACTORS.map(([f, tag]) => [f, `${yenShort(Math.round((typical * f) / 10000) * 10000)}${tag ? ` ${tag}` : ''}`] as [number, string])]} />
        <p className="muted">
          {price.source === 'user' ? '按你选的' : `没选就先按${d.city}约89㎡的常见总价`} {yenShort(price.value)}：
          首付{Math.round(dp * 100)}%加税费、装修、搬家约要 <b>{yenShort(preview.upfront)}</b>，
          贷款 {yenShort(preview.loan)}（公积金 {yenShort(preview.provident)} + 商贷 {yenShort(preview.commercial)}，30年等额本息），
          月供约 <b>{yen(preview.payment)}</b>。过户和装修期间搬不进去，头 {MOVE_IN_MONTHS} 个月还要照交房租。
        </p>
        {short && <p className="warn-line">⚠️ 存款可能不够付首付和税费：买房这条路一开局就得借钱填坑（年利率18%），建议换套便宜点的再试。</p>}
        <details className="more">
          <summary>更多情况（选填，越多越真实）<span className="muted">　{STYLE_LABEL[d.style ?? GUESS.style]}{d.style === null ? '?' : ''} · {d.couple ? '两个人一起还' : '一个人还'}{d.gross !== undefined || d.partnerNet !== undefined ? ' · 已填工资' : ''}</span></summary>
          <h3 className="q-head">你通常是… <PickTag state={pickState(d.style, 'style', d.picks)} /></h3>
          <Chips label="风格" value={d.style} guess={GUESS.style} options={(Object.keys(STYLE_LABEL) as Style[]).map((s) => [s, STYLE_LABEL[s]])} onPick={(v) => d.patch({ style: v, picks: tap(d.picks, 'style') })} />
          <p className="muted">{STYLE_RULE_HINT[d.style ?? GUESS.style]}。自动推演的 500 种未来，都会按这个习惯帮你做选择。</p>
          <div className="small-row">
            <label className="check"><input type="checkbox" checked={d.couple} onChange={(e) => d.patch({ couple: e.target.checked, picks: tap(d.picks, 'couple') })} /> 两个人一起还（双职工）</label>
          </div>
          <div className="cs-grid">
            <NumField label="你的月薪（税前）" unit="元" value={d.gross} onChange={(v) => d.patch({ gross: v })} placeholder={`估算 ${typicalGross.toLocaleString()}`} />
            {d.couple && <NumField label="另一半每月到手" unit="元" value={d.partnerNet} onChange={(v) => d.patch({ partnerNet: v })} placeholder={`估算 ${Math.round(typicalTakeHome(typicalGross, 0)).toLocaleString()}`} />}
          </div>
        </details>
      </section>

      <CharacterPicker />

      <StartRow session={d.session} onSession={(s) => d.patch({ session: s, picks: tap(d.picks, 'session') })} onStart={begin} guesses={guesses} />
    </div>
  );
}
