// Key-moment card (manual 5.3 S3): opens over the picture of the world it belongs to; only that world
// pauses (worlds have separate clocks since 2026-11-19; until then every world froze, D23);
// 2–3 options with preview tags, "let it decide" with its rule named, an optional line to yourself, and a "Why?" back.
import { useEffect, useId, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { HELP_LINE, STYLE_LABEL } from '../../content/copy.ts';
import type { PreviewTags } from '../../engine/blocks.ts';
import { monthLabel, yen, yenShort } from '../../lib/format.ts';
import { CustomOption } from './CustomOption.tsx';
import { useCosmetics } from '../../shop/cosmetics.ts';
import { cardBackClass } from '../cardBack.ts';
import { useScrollMore } from './useScrollMore.ts';
import { kmText, situationForKeyMoment, worldCtx, yearHours } from '../../content/situation.ts';
import { playSfx } from '../../lib/sfx.ts';
import { StatIcon, UiIcon } from '../shared/Icons.tsx';
import type { StatKey } from '../../content/copy.ts';
import { avatarUrl, useCharacter } from '../world/characters.ts';

function Tags({ t }: { t: PreviewTags }) {
  const one = (n: number, stat: StatKey, name: string) => {
    const arrows = n === 0 ? '−' : (n > 0 ? '↑' : '↓').repeat(Math.abs(n));
    return <span className={`ptag ${n > 0 ? 'up' : n < 0 ? 'down' : ''}`} aria-label={`${name} ${n > 0 ? '增加' : n < 0 ? '减少' : '不变'}`}><StatIcon stat={stat} size={12} /> {arrows}</span>;
  };
  return <span className="ptags">{one(t.money, 'wealth', '钱')}{one(t.time, 'time', '时间')}{one(t.mood, 'mood', '心情')}</span>;
}

/** For check-in moments: what the past year looked like in this world, so the question has something to answer to. */
function YearSoFar({ wi }: { wi: number }) {
  const { paths } = useGame();
  const r = paths[wi].result;
  const months = r.months.slice(-12);
  if (!months.length) return null;
  const startCash = r.months.length > 12 ? r.months[r.months.length - 13].cash : r.series.cash[0];
  const saved = months[months.length - 1].cash - startCash;
  const avg = (f: (m: (typeof months)[number]) => number) => months.reduce((s, m) => s + f(m), 0) / months.length;
  const mood = avg((m) => m.mood);
  const h = yearHours(months); // what the year was mostly spent on (D58): work, study, or neither
  const moodWord = mood >= 3 ? '挺开心' : mood >= 1 ? '还不错' : mood > -1 ? '一般般' : mood > -3 ? '有点累' : '很疲惫';
  return (
    <ul className="km-year" aria-label="这一年">
      <li><StatIcon stat="wealth" size={13} /> 存款 <b className={saved >= 0 ? 'pos' : 'neg'}>{saved >= 0 ? '+' : ''}{yenShort(saved)}</b></li>
      {h.kind === 'work' ? <li><StatIcon stat="time" size={13} /> 平均每周工作 <b>{Math.round(h.work)}</b> 小时，通勤 <b>{Math.round(h.commute)}</b> 小时{h.monthsOut >= 3 ? `（有 ${h.monthsOut} 个月没上班）` : ''}</li>
        : h.kind === 'study' ? <li><StatIcon stat="time" size={13} /> 平均每周学习 <b>{Math.round(h.study)}</b> 小时</li>
        : <li><StatIcon stat="time" size={13} /> 这一年大多没上班，平均每周空闲 <b>{Math.round(h.free)}</b> 小时</li>}
      <li><StatIcon stat="mood" size={13} /> 心情 <b>{moodWord}</b></li>
    </ul>
  );
}

/** `turn` (phone layout's shared clock, D61): every world has stopped and waits for this answer; the head says so
 *  plainly (该你选了) with the place in the line of questions, e.g. "决定 1/2". */
export function KeyMomentCard({ wi: pendingWorld, turn }: { wi: number; turn?: string }) {
  const titleId = useId();
  const { scn, ens, paths, decide } = useGame();
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [back, setBack] = useState(false);
  const [custom, setCustom] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  const cardBack = useCosmetics((s) => s.cardBack);
  const charId = useCharacter((s) => s.id);
  const scrollMore = useScrollMore<HTMLDivElement>();
  const t = paths[pendingWorld]?.result.pending?.t;
  useEffect(() => {
    // Bring the card into view (it may be under the sticky dock on a phone) without stealing focus from another world's card.
    const h = setTimeout(() => {
      const card = first.current?.closest('.km-card');
      // Phone layout (D60): the card already sits inside its world's screen; scrolling it into view would swipe to
      // that world, and the player is never switched away from the world they are looking at.
      const swiped = !!card?.closest('.swipe');
      if (!swiped) card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (swiped && card?.closest('.world.off')) return;
      if (!document.activeElement || document.activeElement === document.body) first.current?.focus({ preventScroll: true });
    }, 350);
    return () => clearTimeout(h);
  }, [pendingWorld, t]);
  if (!scn || !paths[pendingWorld]?.result.pending) return null;
  const p = paths[pendingWorld].result.pending!;
  const km = CONTENT.keyMoments[p.keyMomentId];
  const world = scn.options[pendingWorld];
  // Wording for this world and situation (D58): e.g. 考公 vs 考研, still studying vs already working.
  const txt = kmText(km, situationForKeyMoment(paths[pendingWorld].result.months, worldCtx(scn, pendingWorld), p.t, p.view, p.roll?.stageId, p.cause));
  const risk = world.risks.find((r) => r.keyMoment === km.id);
  const share = ens?.worlds[pendingWorld].keyMomentShares[km.id] ?? 0;
  const autoId = p.autoPicks[scn.style];
  const autoLabel = txt.label(autoId);
  const choose = (pick: Parameters<typeof decide>[1]) => { playSfx('tap'); decide(pendingWorld, pick, note); setNote(''); setNoteOpen(false); setBack(false); setCustom(false); };

  return (
    <div key={`${p.keyMomentId}-${p.t}`} ref={scrollMore} className={`km-card inline w${pendingWorld}${km.heavy ? ' heavy' : ''}${cardBackClass(cardBack)}`} role="group" aria-labelledby={titleId}>
        <div className="km-head">
          {turn !== undefined
            ? <span className="km-world km-turn"><b>👉 该你选了</b>{turn && <span className="km-turn-n">{turn}</span>}<span className="km-turn-w">{world.name} · {monthLabel(p.t, scn!)}</span></span>
            : <span className="km-world">◆ 关键时刻 · {world.name} · {monthLabel(p.t, scn!)}</span>}
          <button className="link" onClick={() => setBack(!back)}>{back ? '返回' : '为什么？'}</button>
        </div>
        <div className="km-title-row">
          <span className="km-avatar" aria-hidden="true"><img src={avatarUrl(charId)} alt="" decoding="async" /></span>
          <div className="km-title-copy">
            <h2 id={titleId}>{txt.title}</h2>
            {!back && <p className="km-story">{txt.story}{p.eventAmount > 0 && <> 涉及金额约 <b>{yen(p.eventAmount)}</b>。</>}</p>}
          </div>
        </div>
        {!back ? (
          <>
            {p.roll && <p className="km-roll">🎲 {p.roll.name}：通过机会约 <b>{Math.round(p.roll.prob * 100)}%</b>，这次没过（第 {p.roll.attempt} 次）。</p>}
            {km.trigger.kind === 'checkin' && <YearSoFar wi={pendingWorld} />}
            {custom ? <CustomOption key={`${p.keyMomentId}-${p.t}`} pending={p} keyMomentTitle={txt.title} onConfirm={choose} onCancel={() => setCustom(false)} /> : <>
            <div className="km-options">
              {p.options.map((o, i) => (
                <button key={o.id} ref={i === 0 ? first : undefined} className="km-opt" onClick={() => choose({ kind: 'option', optionId: o.id })}>
                  <span className="km-opt-text">
                    <span className="km-opt-label">{txt.label(o.id)}</span>
                    {txt.hint(o.id) && <span className="km-opt-hint">{txt.hint(o.id)}</span>}
                  </span>
                  <Tags t={o.tags} />
                </button>
              ))}
            </div>
            <div className="km-more">
              <button className="km-auto" onClick={() => choose({ kind: 'auto', optionId: autoId })}>
                <UiIcon name="dice" size={14} /> 让它替我决定 <span className="muted">（{STYLE_LABEL[scn.style]}：会选「{autoLabel}」）</span>
              </button>
              {km.allowCustom && <button className="km-custom-btn" onClick={() => setCustom(true)}><UiIcon name="edit" size={13} /> 我自己的办法</button>}
              {!noteOpen && <button className="link km-note-btn" onClick={() => setNoteOpen(true)}><UiIcon name="pen" size={13} /> 写一句给自己</button>}
            </div>
            </>}
            {noteOpen ? (
              <label className="km-note">
                <span>此刻想对自己说一句（会出现在结局里）</span>
                <input autoFocus value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="比如：先稳住再说" />
              </label>
            ) : custom && <button className="link km-note-btn" onClick={() => setNoteOpen(true)}>✍️ 写一句给自己</button>}
            {km.heavy && <p className="help-line">{HELP_LINE}</p>}
          </>
        ) : (
          <div className="km-back">
            <p>{km.trigger.kind === 'risk' && risk
              ? <>这件事每年发生的机会：<b>{risk.baseRate.label}</b>。</>
              : p.roll ? <>考试结果：这一关通过的机会约 <b>{Math.round(p.roll.prob * 100)}%</b>（{world.exams?.find((x) => x.id === p.roll!.trackId)?.baseRate.label ?? '假设'}），这次掷出来没过。</>
              : km.trigger.kind === 'scheduled' || km.trigger.kind === 'exam' ? <>这是你之前的选择安排好的时刻（{monthLabel(p.t, scn!)}）。</>
              : km.trigger.kind === 'checkin' ? <>这是固定的回顾时刻（{monthLabel(p.t, scn!)}）。</>
                : km.trigger.kind === 'age' ? <>你在这个时间点满 {km.trigger.age} 岁。</> : <>你的心情连续几个月很低，触发了这个时刻。</>}</p>
            <p>在 100 种可能的未来里，大约 <b>{Math.round(share * 100)}</b> 种会遇到它。</p>
            <ul className="km-why-opts">
              {p.options.map((o) => (
                <li key={o.id}><b>{txt.label(o.id)}</b>：<Tags t={o.tags} />
                  {(['cautious', 'balanced', 'bold'] as const).filter((s) => p.autoPicks[s] === o.id).map((s) => <span key={s} className="chip small">{STYLE_LABEL[s]}会选</span>)}
                </li>
              ))}
            </ul>
            <p className="muted">箭头 = 未来12个月相对"什么都不改、照现在这样过"的变化，一个箭头≥10%，两个≥30%。概率是假设值，可在设置里看来源。</p>
          </div>
        )}
    </div>
  );
}
