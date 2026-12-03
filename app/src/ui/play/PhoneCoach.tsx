// First-time coach marks on the phone play screen (D61; owner on a phone: "not clear what to do"). Three short steps,
// each pointing at one thing: the picture (one of your lives; swipe for the others), the big ▶ (all lives move
// together), and the promise that the game stops to ask at key moments. Shown once per device (localStorage, guarded:
// private mode just shows it again next time), skippable at any step, never while a sheet or a card is open.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { coachSeen as seen, rememberCoach as remember } from './coach.ts';

interface Step { target: string; title: string; text: string }

export function PhoneCoach({ worldName, n }: { worldName: string; n: number }) {
  const fresh = useGame((s) => s.clocks.every((c) => c === 0) && !s.playing.some(Boolean) && !s.resume.some(Boolean));
  const play = useGame((s) => s.play);
  const [show, setShow] = useState(() => !seen());
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const steps: Step[] = [
    { target: '.world:not(.off) .slot', title: `这是「${worldName}」这条路上的你`, text: `往后每个月的钱、时间、心情都会演在这里。左右滑动（或点上面的标签）看另外 ${n - 1} 种人生。` },
    { target: '.master-play', title: '这个大按钮：开始、暂停、继续', text: `${n} 种人生一起往前走，一个月一个月地过。想停下来看看，就点它暂停。` },
    { target: '.ph-tabs', title: '到关键时刻会停下来问你', text: '所有人生都会停住，等你一个个选完，再自动接着走。走完看结局对比。' },
  ];
  const step = steps[i];
  const open = show && fresh;

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => setBox(document.querySelector(step.target)?.getBoundingClientRect() ?? null);
    measure();
    // the world's picture settles a moment after the screen opens
    const h = setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(h); window.removeEventListener('resize', measure); };
  }, [open, step.target]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { remember(); setShow(false); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  if (!open) return null;
  const done = () => { remember(); setShow(false); };
  // the quick start waited for the coach marks (startNow.ts): the last step (or 跳过) starts the game
  const finish = () => { done(); play(); };
  const last = i === steps.length - 1;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  // the bubble sits below the target when there is room, else above it, else (a target as tall as the picture) over
  // the target's lower part; it never leaves the screen
  const CARD_H = 210;
  const pos = !box ? { top: vh / 3 }
    : box.bottom + 12 + CARD_H < vh ? { top: box.bottom + 12 }
    : box.top - 12 - CARD_H > 0 ? { bottom: vh - box.top + 12 }
    : { bottom: Math.max(12, vh - box.bottom + 16) };
  return (
    <div className="coach" role="dialog" aria-modal="true" aria-label="怎么玩">
      {box && <div className="coach-hole" style={{ left: box.left - 4, top: box.top - 4, width: box.width + 8, height: box.height + 8 }} aria-hidden="true" />}
      <div className="coach-card" style={pos}>
        <span className="coach-n">{i + 1}/{steps.length}</span>
        <b className="coach-t">{step.title}</b>
        <p className="coach-p">{step.text}</p>
        <div className="coach-row">
          <button className="link coach-skip" onClick={finish}>跳过</button>
          <button className="btn primary" autoFocus onClick={() => (last ? finish() : setI(i + 1))}>{last ? '▶ 开始' : '下一步'}</button>
        </div>
      </div>
    </div>
  );
}
