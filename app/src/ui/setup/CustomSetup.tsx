// Custom decision builder (manual 7.8; shortened in D59): name the decision and its 2–3 options with one or two
// key numbers each (when the income starts, the income); everything else is in a collapsed 「更多数字」 per option
// and filled by the template or the typical table. The shared profile and style are already answered (last game
// or "?" guesses), so 直接开始推演 works at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { customScenarioFromDraft, guessAge, useCustomSetup, type CustomDraftWorld } from './customSetupStore.ts';
import { CharacterPicker } from './CharacterPicker.tsx';
import { FEELING, SAVINGS_BANDS, SAVINGS_BY_AGE, STABILITY, type Feeling, type SavingsBand, type Stability, type Tier } from '../../content/locale-cn.ts';
import { CUSTOM_BLANK, CUSTOM_TEMPLATES, CUSTOM_TEMPLATE_BY_ID, type CustomExtra } from '../../content/packs/customTemplates.ts';
import type { CustomUserValues } from '../../content/packs/custom.ts';
import { typicalTakeHome } from '../../content/packs/housing.ts';
import { STYLE_LABEL, STYLE_RULE_HINT } from '../../content/copy.ts';
import type { Style, World } from '../../engine/types.ts';
import { aiReady, isBuiltinAi, useAi } from '../../ai/settings.ts';
import { aiDraftCustom } from '../../ai/customDraft.ts';
import { buildChatAppPrompt, parseChatAppReply } from '../../ai/quickConnect.ts';
import { AiError, aiErrorText } from '../../ai/client.ts';
import { AiSettingsLink } from '../ai/AiSettings.tsx';
import { yen, yenShort } from '../../lib/format.ts';
import { Chips, NumField, PickTag, Q, StartRow } from './fields.tsx';
import { defaultText } from './defaultText.ts';
import { AGES, GUESS, pickState, rememberTapped, tap } from './answers.ts';
import { startAndPlay, useOpenAtTop } from './startNow.ts';
import './setup.css';

const TIERS: Array<[Tier, string]> = [[1, '北上广深'], [2, '新一线'], [3, '二线'], [4, '三线及以下']];
const HORIZONS = [3, 5, 10];
const LETTER = (i: number) => String.fromCharCode(65 + i);
const OUT_HINT: Record<'rest' | 'study' | 'build', string> = {
  rest: '这几个月没有工资，也不上班、不通勤',
  study: '这几个月没有工资，时间花在学习上',
  build: '这几个月没有工资，但照样按下面的每周工作时间忙、照样通勤',
};

const expenseOf = (w: World, id: string) => w.expenses.find((x) => x.id === id)?.amount;

function extraLine(x: CustomExtra, w: World, k: number): string {
  const item = [...w.expenses, ...w.incomes].find((c) => c.id === `x${k}`);
  const time = w.timeItems.find((t) => t.id === `x${k}`);
  const when = x.from && x.from > 1 ? `第${x.from}个月起` : '';
  const until = x.whileOut ? '（只在没工作的月份）' : x.to ? `到第${x.to}个月` : '';
  if (x.kind === 'cost' || x.kind === 'income') {
    const v = item?.amount.value ?? x.amount ?? 0;
    return `${x.name}：${x.kind === 'cost' ? '−' : '+'}${yen(v)}${x.once ? '（一次）' : '/月'} ${when}${until}`;
  }
  if (x.kind === 'time') return `${x.name}：每周 ${Math.round(time?.hoursPerWeek.value ?? x.hours ?? 0)} 小时 ${when}${until}`;
  return `${x.name}：心情${(x.score ?? 0) > 0 ? '+' : ''}${x.score} ${when}${until}`;
}

/** Values typed in an option's collapsed 「更多数字」 (shown on its summary line). */
const MORE_KEYS: Array<keyof CustomUserValues> = ['startKind', 'outKind', 'hours', 'commute', 'housing', 'living', 'oneOff', 'stability', 'feeling', 'extrasOff'];

function WorldCard({ i, dw, world, canRemove, blank }: { i: number; dw: CustomDraftWorld; world: World | undefined; canRemove: boolean; blank: boolean }) {
  const { setWorld, setUser, patch, worlds } = useCustomSetup();
  const u = dw.user;
  const set = (p: Partial<CustomUserValues>) => setUser(i, p);
  const e = world?.employment;
  const gross = e?.grossMonthly;
  const net = u.incomeKind === 'net';
  const notes = dw.spec.notes ?? {};
  const noteFor = (k: keyof NonNullable<typeof dw.spec.notes>, typed: boolean) => (!typed && notes[k] ? notes[k] : undefined);
  const oneOffSpec = dw.spec.oneOff ?? 0;
  const oneOffVal = u.oneOff ?? oneOffSpec;
  const [oneOffDir, setOneOffDir] = useState<-1 | 1>(() => (oneOffVal > 0 ? 1 : -1));
  const oneOffSign: -1 | 1 = oneOffVal > 0 ? 1 : oneOffVal < 0 ? -1 : oneOffDir;
  const startAfter = u.startAfter ?? dw.spec.startAfter ?? 0;
  const startKind = u.startKind ?? dw.spec.startKind ?? 'start';
  const outKind = u.outKind ?? dw.spec.outKind ?? (startKind === 'start' ? 'build' : 'rest');
  // With months without income first, the pay field is the pay after them (D51: 裸辞 read as if resting paid ¥10,900).
  const incomeLabel = startAfter <= 0 ? '月收入' : startKind === 'search' ? '找到工作后的月收入' : '开始赚钱后的月收入';
  const stability = u.stability ?? dw.spec.stability ?? 'normal';
  const feeling = u.feeling ?? dw.spec.feeling ?? 'neutral';
  // Rough first-year picture from the values the builder will use (shown so the numbers feel concrete).
  const takeHome = gross && gross.value > 0 ? typicalTakeHome(gross.value, 1500) : 0;
  const monthly = world ? (expenseOf(world, 'rent')?.value ?? 0) + (expenseOf(world, 'living')?.value ?? 0) : 0;
  // Key numbers on the card (D59): the income, plus "几个月后才有收入" when the option starts without income
  // (or on a blank option, where it is one of the two things that make options differ most).
  const keyStart = blank || (dw.spec.startAfter ?? 0) > 0 || u.startAfter !== undefined;
  const filled = MORE_KEYS.filter((k) => u[k] !== undefined).length + (!keyStart && u.startAfter !== undefined ? 1 : 0);

  const startAfterField = (
    <NumField label="几个月后才有收入" unit="个月" value={u.startAfter} placeholder={defaultText('template', dw.spec.startAfter ?? 0)}
      onChange={(v) => set({ startAfter: v === undefined ? undefined : Math.round(v) })} hint={noteFor('startAfter', u.startAfter !== undefined) ?? '读书、休息、创业起步时填；这几个月没有工资'} />
  );

  return (
    <div className={`cs-world w${i}`}>
      <div className="w-edit">
        <span className="w-tag">世界 {LETTER(i)}</span>
        <input value={dw.name} onChange={(ev) => setWorld(i, { name: ev.target.value })} aria-label={`世界${LETTER(i)}的名字`} placeholder="给这个选项起个名字" />
        {canRemove && <button className="link danger" onClick={() => patch({ worlds: worlds.filter((_, j) => j !== i) })}>去掉</button>}
      </div>

      <div className="cs-grid">
        {keyStart && startAfterField}
        <div className="cs-field">
          <span className="cs-label">{incomeLabel}</span>
          <span className="cs-input">
            <input type="number" inputMode="numeric" min={0} value={u.income ?? ''} aria-label={incomeLabel}
              placeholder={gross ? `${defaultText(gross.source, gross.value)}（税前）` : ''}
              onChange={(ev) => { const t = ev.target.value.trim(); const v = Number(t); set({ income: t === '' || !Number.isFinite(v) ? undefined : Math.max(0, v) }); }} />
            <span className="cs-unit">元</span>
          </span>
          <span className="seg small" role="group" aria-label="税前还是到手">
            <button className={!net ? 'on' : ''} aria-pressed={!net} onClick={() => set({ incomeKind: 'gross' })}>税前</button>
            <button className={net ? 'on' : ''} aria-pressed={net} onClick={() => set({ incomeKind: 'net' })}>到手</button>
          </span>
          {noteFor('income', u.income !== undefined) && <span className="cs-hint">{notes.income}</span>}
          {u.income === 0 && <span className="cs-hint">填 0 表示这条路没有收入（比如全职在家）</span>}
          {startAfter > 0 && u.income !== 0 && <span className="cs-hint">前 {startAfter} 个月没收入，{startKind === 'search' ? '找到工作后' : '之后'}才按这个数算</span>}
        </div>
      </div>

      <details className="more cs-more">
        <summary>这个选项的更多细节（选填）{filled > 0 && <span className="muted">　已填 {filled} 项</span>}</summary>
        <div className="cs-grid">
          {!keyStart && startAfterField}
          {startAfter > 0 && (
            <div className="cs-field">
              <span className="cs-label">空窗期结束后</span>
              <Chips label="空窗期结束后" value={startKind} options={[['start', '直接有收入'], ['search', '还得先找工作']]} onPick={(v) => set({ startKind: v })} />
            </div>
          )}
          {startAfter > 0 && (
            <div className="cs-field">
              <span className="cs-label">没收入的这几个月</span>
              <Chips label="没收入的这几个月" value={outKind} options={[['rest', '休息'], ['study', '读书学习'], ['build', '自己干（还没赚钱）']]} onPick={(v) => set({ outKind: v })} />
              <span className="cs-hint">{OUT_HINT[outKind]}</span>
            </div>
          )}
          <NumField label="每周工作" unit="小时" value={u.hours} placeholder={e ? defaultText(e.workHoursPerWeek.source, Math.round(e.workHoursPerWeek.value)) : ''}
            onChange={(v) => set({ hours: v })} hint={noteFor('hours', u.hours !== undefined)} />
          <NumField label="单程通勤" unit="分钟" value={u.commute} placeholder={e ? defaultText(e.commuteMinutesOneWay.source, Math.round(e.commuteMinutesOneWay.value)) : ''}
            onChange={(v) => set({ commute: v })} hint={noteFor('commute', u.commute !== undefined)} />
          <NumField label="每月房租或房贷" unit="元" value={u.housing} placeholder={world ? defaultText(expenseOf(world, 'rent')?.source, expenseOf(world, 'rent')?.value ?? 0) : ''}
            onChange={(v) => set({ housing: v })} hint={noteFor('housing', u.housing !== undefined)} />
          <NumField label="每月其他生活费" unit="元" value={u.living} placeholder={world ? defaultText(expenseOf(world, 'living')?.source, expenseOf(world, 'living')?.value ?? 0) : ''}
            onChange={(v) => set({ living: v })} hint={noteFor('living', u.living !== undefined)} />
          <div className="cs-field">
            <span className="cs-label">前期一次性收支</span>
            <span className="cs-input">
              <input type="number" inputMode="numeric" min={0} value={u.oneOff === undefined ? '' : Math.abs(u.oneOff)} aria-label="一次性金额"
                placeholder={defaultText('template', Math.abs(oneOffSpec))}
                onChange={(ev) => { const t = ev.target.value.trim(); const v = Number(t); set({ oneOff: t === '' || !Number.isFinite(v) ? undefined : oneOffSign * Math.abs(v) }); }} />
              <span className="cs-unit">元</span>
            </span>
            <span className="seg small" role="group" aria-label="花钱还是进钱">
              <button className={oneOffSign < 0 ? 'on' : ''} aria-pressed={oneOffSign < 0} onClick={() => { setOneOffDir(-1); if (oneOffVal !== 0) set({ oneOff: -Math.abs(oneOffVal) }); }}>花出去</button>
              <button className={oneOffSign > 0 ? 'on' : ''} aria-pressed={oneOffSign > 0} onClick={() => { setOneOffDir(1); if (oneOffVal !== 0) set({ oneOff: Math.abs(oneOffVal) }); }}>进账</button>
            </span>
            <span className="cs-hint">{noteFor('oneOff', u.oneOff !== undefined) ?? '学费、搬家、启动资金，或者一笔补偿金'}</span>
          </div>
        </div>

        <div className="cs-row">
          <span className="cs-label">收入稳不稳</span>
          <Chips label="收入稳不稳" value={stability} options={(Object.keys(STABILITY) as Stability[]).map((k) => [k, STABILITY[k].label])} onPick={(v) => set({ stability: v })} />
        </div>
        {noteFor('stability', u.stability !== undefined) && <p className="cs-hint">{notes.stability}</p>}
        <div className="cs-row">
          <span className="cs-label">整体感受</span>
          <Chips label="感觉" value={feeling} options={(Object.keys(FEELING) as Feeling[]).map((k) => [k, FEELING[k].label])} onPick={(v) => set({ feeling: v })} />
        </div>
        {noteFor('feeling', u.feeling !== undefined) && <p className="cs-hint">{notes.feeling}</p>}

        {(dw.spec.extras?.length ?? 0) > 0 && world && (
          <div className="cs-extras">
            <span className="cs-label">默认还算上了这些（不需要可以关掉）</span>
            {dw.spec.extras!.map((x, k) => {
              const off = u.extrasOff?.includes(k) ?? false;
              return (
                <label key={k} className={off ? 'cs-extra off' : 'cs-extra'}>
                  <input type="checkbox" checked={!off} onChange={() => set({ extrasOff: off ? (u.extrasOff ?? []).filter((j) => j !== k) : [...(u.extrasOff ?? []), k] })} />
                  <span>{extraLine(x, world, k)}<small>{x.note}</small></span>
                </label>
              );
            })}
          </div>
        )}
      </details>
      {world && <p className="cs-sum muted">{startAfter > 0 ? `前 ${startAfter} 个月没有收入；之后` : '有收入时'}每月到手约 {yen(takeHome)}，房租和生活费约 {yen(monthly)}{stability === 'unstable' ? '（不同未来里收入波动很大）' : ''}</p>}
    </div>
  );
}

export function CustomSetup() {
  const d = useCustomSetup();
  const { go } = useGame();
  const aiSettings = useAi((st) => st.settings);
  const aiQuota = useAi((st) => st.quota);
  const hasAi = aiReady(aiSettings);
  const usingBuiltin = hasAi && isBuiltinAi(aiSettings);
  const trialExhausted = usingBuiltin && !!aiQuota && !aiQuota.pro && aiQuota.remaining <= 0;
  const [drafting, setDrafting] = useState(false);
  const [draftErr, setDraftErr] = useState<string | null>(null);
  const [quotaHit, setQuotaHit] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [pastedReply, setPastedReply] = useState('');
  const [bridgeMsg, setBridgeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const draftAbort = useRef<AbortController | null>(null);
  useOpenAtTop();
  const tpl = CUSTOM_TEMPLATE_BY_ID[d.templateId] ?? CUSTOM_BLANK;
  // Built with a fixed seed only to show the defaults the engine will use.
  const preview = useMemo(() => customScenarioFromDraft(d, 1), [d]);
  const ready = d.worlds.length >= 2;
  const back = () => { draftAbort.current?.abort(); d.close(); go('home'); };
  const ageGuess = guessAge(d.templateId);
  const age = d.ageBand ?? ageGuess;
  const tplCity = !!tpl.profile?.cityTier;
  const cityState = tplCity ? 'stated' as const : d.picks.tapped.includes('cityTier') ? 'mine' as const : d.picks.remembered.includes('cityTier') ? 'remembered' as const : 'guess' as const;
  const guesses = [d.ageBand, d.savings, d.style].filter((v) => v === null).length;

  const runAiDraft = useCallback(() => {
    const cur = useCustomSetup.getState();
    const q = cur.question.trim();
    if (!q || !aiReady(useAi.getState().settings)) return;
    draftAbort.current?.abort();
    const ctrl = new AbortController();
    draftAbort.current = ctrl;
    setDrafting(true);
    setDraftErr(null);
    setQuotaHit(false);
    useCustomSetup.getState().patch({ autoDraftPending: false });
    aiDraftCustom(useAi.getState().settings, {
      question: q,
      ageBand: cur.ageBand ?? guessAge(cur.templateId),
      cityTier: cur.cityTier,
      hasPartner: cur.hasPartner,
    }, ctrl.signal)
      .then((res) => { if (!ctrl.signal.aborted) useCustomSetup.getState().applyAiDraft(res); })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          setQuotaHit(e instanceof AiError && e.code === 'quota');
          setDraftErr(aiErrorText(e));
        }
      })
      .finally(() => { if (draftAbort.current === ctrl) { draftAbort.current = null; setDrafting(false); } });
  }, []);

  useEffect(() => {
    if (d.autoDraftPending && hasAi && d.question.trim()) {
      const h = setTimeout(runAiDraft, 0);
      return () => clearTimeout(h);
    }
    return undefined;
  }, [d.autoDraftPending, hasAi, d.question, runAiDraft]);

  useEffect(() => () => { draftAbort.current?.abort(); }, []);

  const begin = () => {
    draftAbort.current?.abort();
    const s = useCustomSetup.getState();
    const scn = customScenarioFromDraft(s);
    rememberTapped(s.picks, { ageBand: s.ageBand ?? undefined, savings: s.savings ?? undefined, style: s.style ?? undefined, session: s.session, cityTier: s.cityTier, hasPartner: s.hasPartner });
    s.close();
    void startAndPlay(scn);
  };

  return (
    <div className="setup custom-setup">
      <header className="topbar"><button className="link" onClick={back}>← 返回</button><h1 className="title">{tpl.icon} {tpl.id === 'blank' ? '自己写一个决定' : tpl.title} · {d.horizonYears}年</h1></header>

      <section className="panel">
        <h2>你在纠结什么？</h2>
        <input className="cs-question" value={d.question} onChange={(e) => d.patch({ question: e.target.value })} placeholder="比如：要不要搬去另一半的城市？（可以不填）" aria-label="这个决定" />
        {d.offlineSummary && !d.aiDraftSummary && <p className="ai-offline-ok">✨ {d.offlineSummary}</p>}
        <div className={`ai-draft-bar${hasAi ? ' ready' : ''}`}>
          {drafting ? (
            <>
              <span>🤖 AI 正在按你的描述估算各选项情况…</span>
              <button type="button" className="link" onClick={() => { draftAbort.current?.abort(); setDrafting(false); }}>跳过</button>
            </>
          ) : hasAi ? (
            trialExhausted || quotaHit ? (
              <>
                <span>💎 今日 {aiQuota?.limit ?? 5} 次免费 AI 试用已用完，开通畅玩卡或改用自己的密钥即可继续</span>
                <AiSettingsLink className="btn primary" label={`开通 AI 畅玩卡（¥${aiQuota?.proPriceCny ?? 9.9}/月）`} />
              </>
            ) : (
              <>
                <span>
                  {d.aiDraftSummary ? `🤖 ${d.aiDraftSummary}` : '🤖 AI 可以用：写好问题，点一下就能帮你估出各选项的参考数'}
                  {usingBuiltin && aiQuota && (
                    <span className="muted">（{aiQuota.pro ? `💎 畅玩卡剩 ${aiQuota.remaining}/${aiQuota.limit} 次` : `今日免费剩 ${aiQuota.remaining}/${aiQuota.limit} 次`}）</span>
                  )}
                </span>
                <span className="ai-draft-actions">
                  <button type="button" className="btn ghost" disabled={!d.question.trim()} onClick={runAiDraft}>
                    {d.aiDraftSummary ? '重新估算' : '✨ 让 AI 帮我估一下'}
                  </button>
                  {d.preAiWorlds && <button type="button" className="link" onClick={() => d.undoAiDraft()}>撤销</button>}
                </span>
              </>
            )
          ) : (
            <>
              <span className="muted">想让 AI 帮你估得更细？贴上你的 AI 密钥，1 步就能开启</span>
              <AiSettingsLink className="btn ghost" label="🤖 1 步开启 AI" />
            </>
          )}
        </div>
        {(!hasAi || trialExhausted || quotaHit) && (
          <details className="ai-bridge">
            <summary>💬 没密钥？也能用手机里的豆包 / DeepSeek / Kimi 帮填</summary>
            <div className="ai-bridge-body">
              <div className="ai-bridge-row">
                <button type="button" className="btn ghost" onClick={() => {
                  const prompt = buildChatAppPrompt({ question: d.question, ageBand: age, cityTier: d.cityTier, hasPartner: d.hasPartner });
                  void navigator.clipboard?.writeText(prompt).then(() => {
                    setCopiedPrompt(true);
                    setBridgeMsg({ ok: true, text: '已复制提问！切到手机里的豆包 / DeepSeek / Kimi 粘贴发送，再把回复粘回下面。' });
                    setTimeout(() => setCopiedPrompt(false), 3000);
                  }).catch(() => setBridgeMsg({ ok: false, text: '当前浏览器不支持一键复制，建议换个浏览器，或去上方开启 AI。' }));
                }}>
                  {copiedPrompt ? '✓ 已复制提问' : '1. 复制提问（去豆包 / DeepSeek 粘贴）'}
                </button>
              </div>
              <textarea
                rows={3}
                value={pastedReply}
                onChange={(e) => { setPastedReply(e.target.value); setBridgeMsg(null); }}
                placeholder="2. 把豆包 / DeepSeek 的整段回复直接粘贴到这里（不用删多余文字）"
                aria-label="粘贴外部 AI 回复"
              />
              <div className="ai-bridge-row">
                <button type="button" className="btn primary" disabled={!pastedReply.trim()} onClick={() => {
                  try {
                    const draft = parseChatAppReply(pastedReply);
                    d.applyAiDraft(draft);
                    setPastedReply('');
                    setBridgeMsg({ ok: true, text: `已帮你填好 ${draft.worlds.length} 个选项的参考数字！` });
                  } catch {
                    setBridgeMsg({ ok: false, text: '这段回复没认出来，请确认把 AI 完整回复都复制过来了（连同里面的 { } 一起）。' });
                  }
                }}>
                  ✨ 识别并填入
                </button>
                {d.preAiWorlds && <button type="button" className="link" onClick={() => d.undoAiDraft()}>撤销</button>}
              </div>
              {bridgeMsg && <p className={bridgeMsg.ok ? 'pos small' : 'neg small'} role="status">{bridgeMsg.text}</p>}
            </div>
          </details>
        )}
        {draftErr && <p className="neg small" role="status">AI 没帮填成：{draftErr}（不影响你手动修改或直接开始）</p>}
        <p className="muted">每个选项写个名字和一两个关键数就行；空着就按系统参考或同城同龄的常见水平估算（灰字）。其他在「更多细节」里，玩的时候随时能改。</p>
        {d.worlds.map((w, i) => <WorldCard key={i} i={i} dw={w} world={preview.options[i]} canRemove={d.worlds.length > 2} blank={d.templateId === 'blank'} />)}
        {d.worlds.length < 3 && <button className="link" onClick={() => d.patch({ worlds: [...d.worlds, { name: '第三种可能', spec: { name: '第三种可能' }, user: {} }] })}>+ 再加一个世界</button>}
      </section>

      <section className="panel quick-qs">
        <p className="qs-lead">下面已经先帮你选好了，不对就点一下改；直接开始也行。</p>
        <Q state={pickState(d.ageBand, 'ageBand', d.picks)}>你多大？</Q>
        <Chips label="年龄段" value={d.ageBand} guess={ageGuess} options={AGES.map((a) => [a, `${a}岁`])} onPick={(v) => d.patch({ ageBand: v, picks: tap(d.picks, 'ageBand') })} />
        <Q state={pickState(d.savings, 'savings', d.picks)}>现在大概有多少存款？</Q>
        <Chips label="存款" value={d.savings} guess="skip"
          options={[...(Object.keys(SAVINGS_BANDS) as SavingsBand[]).map((k) => [k, SAVINGS_BANDS[k].label] as [SavingsBand | 'skip', string]), ['skip', `先不填（按${age}岁常见水平约${yenShort(SAVINGS_BY_AGE[age].value)}估算）`]]}
          onPick={(v) => d.patch({ savings: v, picks: tap(d.picks, 'savings') })} />
        <Q state={pickState(d.style, 'style', d.picks)}>你通常是…</Q>
        <Chips label="风格" value={d.style} guess={GUESS.style} options={(Object.keys(STYLE_LABEL) as Style[]).map((s) => [s, STYLE_LABEL[s]])} onPick={(v) => d.patch({ style: v, picks: tap(d.picks, 'style') })} />
        <p className="muted">{STYLE_RULE_HINT[d.style ?? GUESS.style]}。自动推演的 500 种未来，都会按这个习惯帮你做选择。</p>
        <details className="more">
          <summary>更多情况（选填）<span className="muted">　{TIERS.find(([v]) => v === d.cityTier)?.[1]}{cityState === 'guess' ? '?' : ''}{d.hasPartner ? ' · 有另一半' : ''} · 看{d.horizonYears}年</span></summary>
          <div className="small-row">
            <span>城市：</span>
            <select value={d.cityTier} onChange={(e) => d.patch({ cityTier: Number(e.target.value) as Tier, picks: tap(d.picks, 'cityTier') })} aria-label="城市级别">
              {TIERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <PickTag state={tplCity ? 'mine' : cityState} />
            <label className="check"><input type="checkbox" checked={d.hasPartner} onChange={(e) => d.patch({ hasPartner: e.target.checked, picks: tap(d.picks, 'hasPartner') })} /> 有另一半</label>
          </div>
          <div className="cs-row">
            <span className="cs-label">看多久</span>
            <Chips label="看多久" value={d.horizonYears} options={HORIZONS.map((y) => [y, `${y}年`])} onPick={(v) => d.patch({ horizonYears: v })} />
          </div>
          <div className="cs-row">
            <span className="cs-label">换个现成场景</span>
          </div>
          <div className="cs-templates" role="radiogroup" aria-label="从现成场景开始">
            {[CUSTOM_BLANK, ...CUSTOM_TEMPLATES].map((t) => (
              <button key={t.id} role="radio" aria-checked={t.id === d.templateId} className={t.id === d.templateId ? 'chip on' : 'chip'} onClick={() => d.begin(t.id, d.sentence)}>{t.icon} {t.id === 'blank' ? '从空白开始' : t.title}</button>
            ))}
          </div>
        </details>
      </section>

      <CharacterPicker />

      <StartRow session={d.session} onSession={(s) => d.patch({ session: s, picks: tap(d.picks, 'session') })} onStart={begin} disabled={!ready} guesses={guesses} />
    </div>
  );
}
