// Home (manual 5.3 S0; updated for template-first mobile hierarchy):
//   1. Compact header + AI status quick button
//   2. Ready-to-play templates immediately above the fold (3 deep packs + 8 common life templates + blank custom)
//   3. One-sentence custom entry below, with offline custom-option parsing + optional AI auto-drafting
//   4. Saved games, LookPanel, footer
import { useEffect, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { useSetup } from '../setup/setupStore.ts';
import { deleteGame, listGames, type SavedGame } from '../../lib/storage.ts';
import { AiSettingsLink } from '../ai/AiSettings.tsx';
import { aiReady, autoEnableBuiltinAi, isBuiltinAi, useAi } from '../../ai/settings.ts';
import { importAiFromLocationHash } from '../../ai/quickConnect.ts';
import { useStudySetup } from '../setup/studySetupStore.ts';
import { readStudySentence } from '../../content/packs/studySentence.ts';
import { useHousingSetup } from '../setup/housingSetupStore.ts';
import { isHousingSentence } from '../../content/packs/housingSentence.ts';
import { useCustomSetup } from '../setup/customSetupStore.ts';
import { CUSTOM_TEMPLATES, matchCustomTemplate } from '../../content/packs/customTemplates.ts';
import { LIFE_CHALLENGES, RANDOM_CHALLENGE, loadClearedChallenges, type ClearedMap } from '../../content/packs/challenges.ts';
import { isJobSentence } from '../../content/packs/customSentence.ts';
import { startAndPlay } from '../setup/startNow.ts';
import { CharacterPicker } from '../setup/CharacterPicker.tsx';
import { FEATURES } from '../../features.ts';
import { openShop } from '../shop/shopNav.ts';
import { LookPanel } from '../shop/LookPicker.tsx';
import { UiIcon } from '../shared/Icons.tsx';
import { scenarioIconFor, stripLeadEmoji } from '../shared/iconHelpers.ts';

const EXAMPLES = [
  '去上海陪对象，还是留在成都？',
  '辞职去大理开民宿，还是留杭州上班？',
  '花20万环游世界半年，还是继续攒钱？',
  '读博还是直接进研究所？',
];

export function Home() {
  const start = useGame((s) => s.start);
  const go = useGame((s) => s.go);
  const error = useGame((s) => s.error);
  const begin = useSetup((s) => s.begin);
  const beginStudy = useStudySetup((s) => s.begin);
  const beginHousing = useHousingSetup((s) => s.begin);
  const beginCustom = useCustomSetup((s) => s.begin);
  const closeCustom = useCustomSetup((s) => s.close);
  const aiSettings = useAi((st) => st.settings);
  const aiQuota = useAi((st) => st.quota);
  const hasAi = aiReady(aiSettings);
  const aiPillLabel = !hasAi
    ? '开启 AI'
    : isBuiltinAi(aiSettings) && aiQuota
      ? aiQuota.pro
        ? `AI 畅玩 · 剩 ${aiQuota.remaining}`
        : aiQuota.remaining > 0
          ? `AI 试用 · 剩 ${aiQuota.remaining}/${aiQuota.limit}`
          : '今日免费已用完 · 升级'
      : 'AI 已开启';
  const openCustom = (id: string, s = '') => { beginCustom(id, s); go('setup'); };
  const [text, setText] = useState('');
  const [games, setGames] = useState<SavedGame[]>([]);
  const [cleared] = useState<ClearedMap>(() => loadClearedChallenges());
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [aiToast, setAiToast] = useState<string | null>(() => (importAiFromLocationHash() ? '✨ 已通过好友链接一键开启 AI 助手！' : null));
  useEffect(() => {
    void listGames().then(setGames);
    void autoEnableBuiltinAi().then((on) => {
      if (on) {
        const lim = useAi.getState().quota?.limit ?? 3;
        setAiToast(`✨ 已为你开启免费内置 AI（每人每天免费试用 ${lim} 次）！`);
      }
    });
  }, []);

  const submit = (s: string) => {
    const trimmed = s.trim();
    if (!trimmed) { closeCustom(); begin(''); go('setup'); return; }
    const tpl = matchCustomTemplate(trimmed); // 创业 / 回老家 / 出国 / 生孩子 / 裸辞 / 转行 / 副业 / 买车
    if (tpl) { openCustom(tpl.id, trimmed); return; }
    if (readStudySentence(trimmed).isStudy) { beginStudy(trimmed); go('studySetup'); return; } // Pack 2
    if (isHousingSentence(trimmed)) { beginHousing(trimmed); go('setup_housing'); return; } // Pack 3
    if (isJobSentence(trimmed)) { closeCustom(); begin(trimmed); go('setup'); return; } // Pack 1
    // Free-form custom decision: pre-fill options offline (and let AI draft parameters if enabled) instead of dumping into Pack 1.
    openCustom('blank', trimmed);
  };

  return (
    <div className="home">
      <header className="hero hero-compact">
        <div className="hero-top">
          <p className="kicker">人生沙盘</p>
          <AiSettingsLink className={`ai-pill${hasAi ? ' on' : ''}`} label={aiPillLabel} />
        </div>
        <h1>选一个你在纠结的事</h1>
        <p className="sub">不用接 AI 也能直接玩，看几个平行世界替你把未来几年过一遍。</p>
        {aiToast && (
          <p className="ai-toast" role="status">
            <span>{aiToast}</span>
            <button type="button" className="link small" onClick={() => setAiToast(null)}>知道了</button>
          </p>
        )}
      </header>

      <section className="home-sec home-sec-blindbox" aria-label="命运盲盒与趣味挑战">
        <h2 className="sec-label"><UiIcon name="dice" size={14} /> 命运盲盒 · 一键直接开玩</h2>
        <button className="chal-card random chal-hero" onClick={() => void startAndPlay(RANDOM_CHALLENGE.build())}>
          <span className="chal-top">
            <b><span className="ico-badge w2"><UiIcon name="dice" size={15} /></span>{RANDOM_CHALLENGE.title}</b>
            <span className="chal-badges">
              {cleared.random ? <span className="chal-win">已通关 {cleared.random} 局</span> : null}
              <span className="chal-badge">{RANDOM_CHALLENGE.badge} · 1秒开局</span>
            </span>
          </span>
          <span className="chal-tag">{RANDOM_CHALLENGE.tagline}</span>
          <span className="chal-hero-foot">
            <span className="chal-goal"><UiIcon name="target" size={13} /> {RANDOM_CHALLENGE.goalText}</span>
            <span className="chal-go" aria-hidden="true">抽一局 <UiIcon name="arrowRight" size={13} /></span>
          </span>
        </button>
        <div className="chal-grid">
          {LIFE_CHALLENGES.map((c) => (
            <button key={c.id} className={`chal-card${cleared[c.id] ? ' cleared' : ''}`} onClick={() => void startAndPlay(c.build())}>
              <span className="chal-top">
                <b><span className="ico-badge w1"><UiIcon name={scenarioIconFor(c.id)} size={14} /></span>{stripLeadEmoji(c.title)}</b>
                <span className="chal-badges">
                  {cleared[c.id] ? <span className="chal-win">已通关</span> : <span className="chal-badge">{c.badge}</span>}
                </span>
              </span>
              <span className="chal-tag">{c.tagline}</span>
              <span className="chal-goal"><UiIcon name="target" size={12} /> {c.goalText}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="home-sec" aria-label="热门深度推演">
        <h2 className="sec-label"><UiIcon name="compass" size={14} /> 深度推演 · 专属事件与结局</h2>
        <div className="packs packs-featured">
          <button className="pack pack-main" onClick={() => { closeCustom(); begin(''); go('setup'); }}>
            <div className="pack-head"><span className="ico-badge"><UiIcon name="briefcase" size={14} /></span><b>换工作</b></div>
            <span>跳槽 · 留下 · 5年</span>
          </button>
          <button className="pack pack-main" onClick={() => { beginStudy(''); go('studySetup'); }}>
            <div className="pack-head"><span className="ico-badge"><UiIcon name="grad" size={14} /></span><b>考研 / 考公 / 工作</b></div>
            <span>大学生 · 3个世界 · 7年</span>
          </button>
          <button className="pack pack-main" onClick={() => { beginHousing(''); go('setup_housing'); }}>
            <div className="pack-head"><span className="ico-badge"><UiIcon name="home" size={14} /></span><b>租房 vs 买房</b></div>
            <span>房贷 · 房价 · 10年</span>
          </button>
        </div>
      </section>

      <section className="home-sec" aria-label="常见人生选择模板">
        <h2 className="sec-label"><UiIcon name="sliders" size={14} /> 更多常见选择</h2>
        <div className="packs">
          {CUSTOM_TEMPLATES.map((t) => (
            <button key={t.id} className="pack" onClick={() => openCustom(t.id)}>
              <div className="pack-head"><span className="ico-badge"><UiIcon name={scenarioIconFor(t.id)} size={14} /></span><b>{stripLeadEmoji(t.title)}</b></div>
              <span>{t.blurb} · {t.horizonYears}年</span>
            </button>
          ))}
        </div>
      </section>

      <section className="ask-card" aria-label="自定义一个决定">
        <div className="ask-head">
          <h2><UiIcon name="pen" size={16} /> 上面没有？自己定义一个决定</h2>
          <button type="button" className="link small" onClick={() => openCustom('blank')}>空白表单手动填 →</button>
        </div>
        <form className="ask" onSubmit={(e) => { e.preventDefault(); if (text.trim()) submit(text.trim()); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="比如：去上海陪对象还是留在成都" aria-label="用一句话说出你的选择" />
          <button className="btn primary" type="submit" disabled={!text.trim()}>开始</button>
        </form>
        <div className="examples">
          {EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => submit(x)}>{x}</button>)}
        </div>
        <p className="ask-note muted">
          {hasAi ? (
            <><UiIcon name="ai" size={14} /> AI 已开启：直接说你在纠结什么，会自动拆出 2–3 个平行世界并估算参考参数。</>
          ) : (
            <>直接说你在纠结什么，会自动识别城市、收入与节奏带你进自定义页；想让 AI 细化数字？ <AiSettingsLink label="1 步开启 AI →" /></>
          )}
        </p>
      </section>

      {error && <p className="error">出了点问题：{error}</p>}

      {games.length > 0 && (
        <section className="saved">
          <h2>继续之前的决定</h2>
          <ul>
            {games.map((g) => (
              <li key={g.id}>
                <button className="link" onClick={() => void start(g.scn, g)}>{g.title}</button>
                <span className="muted">{g.finished ? '已看结局' : `进行到第${g.month}个月`} · {new Date(g.updatedAt).toLocaleDateString()}</span>
                {confirmDel === g.id ? (
                  <span className="del-confirm">
                    <button className="link danger" onClick={() => { setConfirmDel(null); void deleteGame(g.id).then(() => listGames().then(setGames)); }}>确认删除</button>
                    <button className="link" onClick={() => setConfirmDel(null)}>取消</button>
                  </span>
                ) : (
                  <button className="link danger" aria-label={`删除 ${g.title}`} onClick={() => setConfirmDel(g.id)}>删除</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <CharacterPicker />
      <LookPanel />

      <footer className="home-foot">
        <button className="link" onClick={() => go('album')}><UiIcon name="trophy" size={15} /> 结局图鉴</button>
        {FEATURES.shop && <button className="link" onClick={() => openShop()}><UiIcon name="shop" size={15} /> 小铺</button>}
        <AiSettingsLink />
        <span className="muted">模拟推演，非投资建议 · 数据只存在这台设备上</span>
      </footer>
    </div>
  );
}
