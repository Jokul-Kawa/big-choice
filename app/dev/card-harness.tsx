// Dev-only harness for the card backs (shop decorations, D55): open /dev/card-harness.html on the dev server.
// Shows the key-moment card, a results ending card and an album card with each card back, using the real styles.
// URL params: back=default|starry|ink|laser (only that one), dark=1 (dark theme).
/* oxlint-disable react/only-export-components -- a page entry, not a module */
import { createRoot } from 'react-dom/client';
import { CARD_BACK_IDS, type CardBackId } from '../src/shop/cosmetics.ts';
import { cardBackClass } from '../src/ui/cardBack.ts';
import '../src/index.css';
import '../src/ui/play/play.css';
import '../src/ui/results/results.css';

const q = new URLSearchParams(location.search);
if (q.get('dark') === '1') document.documentElement.dataset.theme = 'dark';
const backs = (q.get('back') ? [q.get('back')] : CARD_BACK_IDS) as CardBackId[];
const NAME: Record<CardBackId, string> = { default: '默认', starry: '星空', ink: '水墨', laser: '镭射' };

function Km({ b, wi }: { b: CardBackId; wi: number }) {
  return (
    <div className={`km-card inline w${wi}${cardBackClass(b)}`} role="group">
      <div className="km-head"><span className="km-world">◆ 关键时刻 · 跳槽去大厂 · 2027年10月</span><button className="link">为什么？</button></div>
      <h2>猎头又来电话了</h2>
      <p className="km-story">一家更大的公司开出 +30% 的薪水，但要搬去另一个城市。</p>
      <div className="km-options">
        <button className="km-opt"><span className="km-opt-text"><span className="km-opt-label">去面试</span><span className="km-opt-hint">先聊聊再说</span></span><span className="ptags"><span className="ptag up">💰↑</span><span className="ptag down">⏰↓</span><span className="ptag">😊−</span></span></button>
        <button className="km-opt"><span className="km-opt-text"><span className="km-opt-label">婉拒</span><span className="km-opt-hint">现在挺好</span></span><span className="ptags"><span className="ptag">💰−</span><span className="ptag">⏰−</span><span className="ptag up">😊↑</span></span></button>
      </div>
      <div className="km-more"><button className="km-auto">🎲 让它替我决定 <span className="muted">（稳妥：会选「婉拒」）</span></button></div>
    </div>
  );
}
function Hero({ b, wi }: { b: CardBackId; wi: number }) {
  return (
    <article className={`hero w${wi} r-rare${cardBackClass(b)}`}>
      <div className="hero-top"><span className="hero-world"><i />换工作</span><span className="hero-new">第一次解锁</span></div>
      <div className="hero-icon">🏙️</div>
      <h3 className="hero-name">大城小家</h3>
      <p className="hero-line">房子不大，灯总是亮的。</p>
      <p className="hero-sentence">存款翻了一倍，每周多出 6 小时空闲。</p>
      <p className="hero-rarity"><span className="hero-pill r-rare">稀有</span>100 种未来里有 12 种走到这里。</p>
    </article>
  );
}
function Album({ b }: { b: CardBackId }) {
  return (
    <article className={`a-card got${cardBackClass(b)}`}>
      <div className="e-icon">🌱</div><h3>慢慢来</h3><p className="e-line">比别人慢一点，也挺好。</p><p className="muted">第一次：2026/11/26 · 共 2 次</p>
    </article>
  );
}

function App() {
  return (
    <div className="rs" style={{ display: 'grid', gridTemplateColumns: `repeat(${backs.length}, 330px)`, gap: 18, padding: 18, alignItems: 'start' }}>
      {backs.map((b, i) => (
        <div key={b} style={{ display: 'grid', gap: 14, padding: 12, background: 'var(--surface)', borderRadius: 16 }}>
          <h3 style={{ margin: 0 }}>{NAME[b]}</h3>
          <Km b={b} wi={i % 3} />
          <Hero b={b} wi={i % 3} />
          <Album b={b} />
        </div>
      ))}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
