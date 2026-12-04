// Foolproof 1-step AI settings (manual 5.3 S8, 8.4, 8.6):
//   Mode 1 (0–1 step): built-in same-origin Cloudflare relay (/api/ai) when configured (auto-enables when no passcode).
//   Mode 2 (1 step): paste ANY platform key or a friend's share code → auto-detect platform, verify & enable.
//   Bonus: when active, copy a 1-tap shareable friend link (#ai=...) so family/friends need zero setup.
//   Manual platform picker & advanced fields stay collapsed.
import { useEffect, useRef, useState } from 'react';
import {
  aiPresets, aiReady, applyPreset, builtinAiSettings, fetchBuiltinAiStatus, isBuiltinAi, setAiExplicitOff, useAi, validateBaseUrl, verifyBuiltinAiPass,
  type AiPreset, type AiSettings, type BuiltinAiStatus,
} from '../../ai/settings.ts';
import { autoConnectByInput, buildAiShareUrl } from '../../ai/quickConnect.ts';
import { aiErrorText, pingAi } from '../../ai/client.ts';
import { UiIcon } from '../shared/Icons.tsx';
import './ai.css';

function initialDraft(saved: AiSettings, presets: AiPreset[]): AiSettings {
  if (!saved.baseUrl.trim() || isBuiltinAi(saved)) {
    const def = presets.find((p) => p.id === 'siliconflow') ?? presets[0];
    if (def) return { ...saved, baseUrl: def.baseUrl, model: def.model, timeoutSec: def.timeoutSec, apiKey: '', sessionOnly: true };
  }
  return saved;
}

function currentLabel(saved: AiSettings, presets: AiPreset[], status: BuiltinAiStatus | null): string {
  if (isBuiltinAi(saved)) return status?.providerLabel || '内置体验 AI';
  const hit = presets.find((p) => p.baseUrl === saved.baseUrl.trim());
  return hit ? hit.label : saved.model || '自定义接口';
}

export function AiSettingsSheet({ onClose }: { onClose: () => void }) {
  const { settings, quota, save } = useAi();
  const presets = aiPresets(import.meta.env.DEV);
  const featured = presets.filter((p) => p.featured);

  const [s, setS] = useState<AiSettings>(() => initialDraft(settings, presets));
  const [quickInput, setQuickInput] = useState(() => (!isBuiltinAi(settings) ? settings.apiKey : ''));
  const [status, setStatus] = useState<BuiltinAiStatus | null>(null);
  const [passcode, setPasscode] = useState(() => (isBuiltinAi(settings) ? settings.apiKey : ''));
  const [proCode, setProCode] = useState('');
  const [busyText, setBusyText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const pingAbort = useRef<AbortController | null>(null);
  const onCloseRef = useRef(onClose);
  const aliveRef = useRef(true);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  const active = aiReady(settings);
  const usingBuiltin = active && isBuiltinAi(settings);
  const livePro = quota?.pro ?? status?.pro ?? false;
  const liveLimit = quota?.limit ?? (livePro ? (status?.proDailyLimit ?? 100) : (status?.dailyLimit ?? 3));
  const liveRem = quota?.remaining ?? status?.remaining ?? liveLimit;
  const proPrice = quota?.proPriceCny ?? status?.proPriceCny ?? 9.9;
  const proDaily = quota?.proDailyLimit ?? status?.proDailyLimit ?? 100;
  const payUrl = quota?.payUrl ?? status?.payUrl;
  const expiresAt = quota?.expiresAt ?? status?.expiresAt;
  const preset = presets.find((p) => p.baseUrl === s.baseUrl.trim());
  const urlErr = s.baseUrl.trim() ? validateBaseUrl(s.baseUrl, import.meta.env.DEV) : null;
  const host = (() => { try { return new URL(s.baseUrl, location.href).host; } catch { return s.baseUrl; } })();
  const upd = (p: Partial<AiSettings>) => { setS((cur) => ({ ...cur, ...p })); setFeedback(null); };

  // Mount-only lifecycle: never re-run on parent re-renders (avoids aborting active verifications & spamming /api/ai/status).
  useEffect(() => {
    aliveRef.current = true;
    void fetchBuiltinAiStatus(true).then((st) => { if (aliveRef.current) setStatus(st); });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      aliveRef.current = false;
      window.removeEventListener('keydown', onKey);
      pingAbort.current?.abort();
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    };
  }, []);

  const verifyManual = (candidate: AiSettings) => {
    pingAbort.current?.abort();
    const ctrl = new AbortController();
    pingAbort.current = ctrl;
    setBusyText('正在验证连接…');
    setFeedback(null);
    const next: AiSettings = { ...candidate, enabled: true, consented: true };
    pingAi(next, undefined, ctrl.signal)
      .then((ms) => {
        if (ctrl.signal.aborted) return;
        setAiExplicitOff(false);
        save(next);
        setFeedback({ ok: true, text: `已连上并开启 AI（用时 ${(ms / 1000).toFixed(1)} 秒）` });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setFeedback({ ok: false, text: aiErrorText(e) });
      })
      .finally(() => {
        if (pingAbort.current === ctrl) { pingAbort.current = null; setBusyText(null); }
      });
  };

  const probeBuiltin = () => {
    setStatus(null);
    void fetchBuiltinAiStatus(true).then((st) => { if (aliveRef.current) setStatus(st); });
  };

  const enableBuiltin = () => {
    if (status?.needsPasscode && !passcode.trim()) {
      setFeedback({ ok: false, text: '请先输入朋友给的体验口令' });
      return;
    }
    if (!status?.needsPasscode) {
      // Preserve any previously saved Pro Pass token even when re-enabling after turnOff().
      const preservedKey = isBuiltinAi(settings) ? settings.apiKey : '';
      setAiExplicitOff(false);
      save(builtinAiSettings(preservedKey));
      void fetchBuiltinAiStatus(true, preservedKey).then((st) => { if (aliveRef.current) setStatus(st); });
      setFeedback({
        ok: true,
        text: status?.available
          ? `已开启免费内置 AI（今日剩余 ${liveRem}/${liveLimit} 次）`
          : '已开启免费内置 AI（每人每天免费 3 次）',
      });
      return;
    }
    verifyManual(builtinAiSettings(passcode));
  };

  const activateProPass = () => {
    const code = proCode.trim();
    if (!code) {
      setFeedback({ ok: false, text: '请先粘贴或输入 AI 畅玩卡解锁码' });
      return;
    }
    pingAbort.current?.abort();
    const ctrl = new AbortController();
    pingAbort.current = ctrl;
    setBusyText('正在验证畅玩卡解锁码…');
    setFeedback(null);
    void verifyBuiltinAiPass(code, ctrl.signal)
      .then((res) => {
        if (ctrl.signal.aborted) return;
        if (res.ok) {
          setProCode('');
          void fetchBuiltinAiStatus(true, code).then((st) => { if (aliveRef.current) setStatus(st); });
          setFeedback({ ok: true, text: `💎 AI 畅玩卡已激活！今日可用 ${res.remaining ?? proDaily}/${res.proDailyLimit ?? proDaily} 次${res.expiresAt ? `（有效期至 ${res.expiresAt}）` : ''}` });
        } else {
          setFeedback({ ok: false, text: res.message || '解锁码无效' });
        }
      })
      .finally(() => {
        if (pingAbort.current === ctrl) { pingAbort.current = null; setBusyText(null); }
      });
  };

  const enableQuick = () => {
    const raw = quickInput.trim();
    if (!raw) {
      setFeedback({ ok: false, text: '请先粘贴密钥（一般以 sk- 开头）或朋友发来的体验码' });
      return;
    }
    pingAbort.current?.abort();
    const ctrl = new AbortController();
    pingAbort.current = ctrl;
    setBusyText('正在自动识别平台…');
    setFeedback(null);
    autoConnectByInput(raw, s, presets, {
      preferredId: preset?.id,
      dev: import.meta.env.DEV,
      signal: ctrl.signal,
      onStep: (label) => { if (!ctrl.signal.aborted) setBusyText(label); },
    })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        setAiExplicitOff(false);
        save(res.settings);
        setS(res.settings);
        setQuickInput(isBuiltinAi(res.settings) ? '' : res.settings.apiKey);
        setFeedback({
          ok: true,
          text: `${res.fromShareCode ? '已用好友体验码' : `已自动识别为「${res.presetLabel.split('（')[0]}」`}并开启 AI（用时 ${(res.ms / 1000).toFixed(1)} 秒）`,
        });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setFeedback({ ok: false, text: e instanceof Error ? e.message : aiErrorText(e) });
      })
      .finally(() => {
        if (pingAbort.current === ctrl) { pingAbort.current = null; setBusyText(null); }
      });
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) { setQuickInput(text.trim()); setFeedback(null); }
      else setFeedback({ ok: false, text: '剪贴板是空的，请先复制密钥或体验码' });
    } catch {
      setFeedback({ ok: false, text: '请长按输入框直接粘贴' });
    }
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(buildAiShareUrl(settings));
      setCopiedShare(true);
      if (copyTimer.current !== null) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => { copyTimer.current = null; if (aliveRef.current) setCopiedShare(false); }, 2600);
    } catch {
      setFeedback({ ok: false, text: '当前浏览器不支持自动复制，请展开下方「手动选平台、本机模型与隐私说明」查看' });
    }
  };

  const turnOff = () => {
    pingAbort.current?.abort();
    setAiExplicitOff(true);
    save({ ...settings, enabled: false });
    setFeedback({ ok: true, text: '已关闭 AI，照常可以正常玩' });
  };

  const quickPlatforms = presets.filter((p) => ['siliconflow', 'deepseek', 'bailian', 'kimi', 'openai'].includes(p.id));
  const quickCard = (
    <div className="ai-card">
      <div className="ai-card-head">
        <h3>⚡ 1 步快速开启</h3>
        <span className="ai-badge">直连你选的平台 · 密钥不发给别人</span>
      </div>
      <p className="muted small">先选你领密钥的平台，再粘贴密钥（好友体验码直接贴就行）；密钥只会发给你选的这一家。</p>
      <div className="ai-presets" role="group" aria-label="选择密钥所属平台">
        {quickPlatforms.map((p) => (
          <button key={p.id} type="button" className={`chip${preset?.id === p.id ? ' on' : ''}`}
            onClick={() => upd(applyPreset(s, p))}>{p.label.split('（')[0]}</button>
        ))}
      </div>
      <div className="ai-key-row">
        <input
          type="password"
          value={quickInput}
          onChange={(e) => { setQuickInput(e.target.value); setFeedback(null); }}
          placeholder="粘贴密钥（sk-...）或体验码"
          autoComplete="off"
          aria-label="密钥或体验码"
        />
        {quickInput
          ? <button type="button" className="link" onClick={() => setQuickInput('')}>清除</button>
          : <button type="button" className="link" onClick={() => void pasteFromClipboard()}>粘贴</button>}
      </div>
      <label className="ai-row check">
        <input type="checkbox" checked={!!s.sessionOnly} onChange={(e) => upd({ sessionOnly: e.target.checked })} />
        关掉页面后自动清除密钥（更安全）
      </label>
      <button type="button" className="btn primary ai-cta" disabled={busyText !== null} onClick={enableQuick}>
        {busyText ?? '✨ 验证并开启 AI'}
      </button>
      <div className="ai-free-links">
        <span className="muted small">还没有密钥？1 分钟免费领：</span>
        {featured.map((p) => p.keyUrl && (
          <a key={p.id} className="ai-key-link" href={p.keyUrl} target="_blank" rel="noopener noreferrer">
            {p.label.split('（')[0]} ↗
          </a>
        ))}
      </div>
      <p className="muted small">不想折腾密钥也没关系，不开 AI 也能正常玩；自定义决定时还能直接复制给手机里的豆包 / DeepSeek / Kimi 帮填。</p>
    </div>
  );

  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="AI 设置" onClick={onClose}>
      <div className="sheet ai-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>🤖 开启 AI 助手</h2><button className="link" onClick={onClose}>关闭</button></div>

        {active && (
          <div className="ai-status-bar">
            <span>✅ AI 已开启 · 当前：<b>{currentLabel(settings, presets, status)}</b></span>
            <span className="ai-status-acts">
              <button type="button" className="link" onClick={() => void copyShareLink()}>
                {copiedShare ? '✓ 已复制分享链接' : '🔗 复制分享链接给朋友'}
              </button>
              <button type="button" className="link danger" onClick={turnOff}>关闭</button>
            </span>
          </div>
        )}
        {copiedShare && <p className="muted small">发给信任的亲友，点开即可一键开启同样的 AI（链接含当前密钥/口令，请勿发公开群）。</p>}

        <p className="muted small">不开 AI 也能玩全部场景；开了 AI 只是帮你把开头和剧情估得更细。<b>所有账目和结局都按真实规则算出</b>，AI 不瞎编，也不替你做决定。</p>

        <div className="ai-where small">
          <b>开启 AI 后，在游戏里这 4 个地方会用到：</b>
          <ul>
            <li><b>首页底部「自己写一个决定」</b>：写一句你纠结的事，AI 帮你拆路线、估参考数字</li>
            <li><b>沙盘右上角「调整 → 🤖 AI 细化剧情」</b>：给当前这局补全专属意外和日记</li>
            <li><b>关键选择卡底部「自己写个做法」</b>：自己写办法，让 AI 换算成对存款/时间/心情的影响</li>
            <li><b>沙盘右上角「调整 → 📌 加一个计划」</b>：输入未来大事，让 AI 帮你排进时间线</li>
          </ul>
        </div>

        {(status === null || status.probeError) && !import.meta.env.DEV && (
          <div className="ai-card ai-card-builtin">
            <div className="ai-card-head">
              <h3>✨ 内置体验 AI</h3>
              <span className="ai-badge accent">{status === null ? '正在查询额度…' : '查询超时'}</span>
            </div>
            <p className="muted small">
              {status === null
                ? '每人每天免费试用 3 次，不用注册和密钥。正在连云端核对今日剩余次数，也可以先点下面按钮直接开启。'
                : '刚才查剩余次数超时了（当前网络偏慢）。你也可以直接点下面按钮开启，或者重新查询一下额度。'}
            </p>
            <div className="ai-pro-acts">
              {!usingBuiltin && (
                <button type="button" className="btn primary ai-cta" disabled={busyText !== null} onClick={enableBuiltin}>
                  {busyText ?? '✨ 一键开启免费试用（每天 3 次）'}
                </button>
              )}
              {status?.probeError && (
                <button type="button" className="link small" onClick={probeBuiltin}>🔄 重新检查免费额度</button>
              )}
            </div>
          </div>
        )}

        {status?.available && (
          <div className={`ai-card ai-card-builtin${livePro ? ' pro' : liveRem === 0 ? ' exhausted' : ''}`}>
            <div className="ai-card-head">
              <h3>{livePro ? '💎 AI 畅玩卡已开通' : `✨ ${status.providerLabel}`}</h3>
              <span className={`ai-badge${livePro ? ' gold' : ' accent'}`}>
                {livePro ? `今日剩余 ${liveRem}/${liveLimit} 次` : `免费试用 · 剩 ${liveRem}/${liveLimit} 次`}
              </span>
            </div>
            {livePro ? (
              <p className="muted small">
                每天可用 {proDaily} 次内置 AI，不用填密钥，打开就能用{expiresAt ? ` · 有效期：${expiresAt}` : ''}。
              </p>
            ) : (
              <>
                <p className="muted small">
                  每人每天免费试用 <b>{status.dailyLimit} 次</b>（不用注册和密钥，打开就能用），第二天早 8 点刷新；用完可开畅玩卡，或贴自己的密钥继续。
                </p>
                {status.needsPasscode && (
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => { setPasscode(e.target.value); setFeedback(null); }}
                    placeholder="输入朋友给的体验口令"
                    autoComplete="off"
                    aria-label="体验口令"
                  />
                )}
                {usingBuiltin ? (
                  <p className="pos small">✅ 内置免费 AI 已开启，直接去游戏里体验就行。</p>
                ) : (
                  <button type="button" className="btn primary ai-cta" disabled={busyText !== null} onClick={enableBuiltin}>
                    {busyText ?? `✨ 一键开启免费试用（今日剩 ${liveRem}/${status.dailyLimit} 次）`}
                  </button>
                )}
                <div className="ai-pro-box">
                  <div className="ai-pro-head">
                    <b>💎 开通 AI 畅玩卡 · ¥{proPrice}/月</b>
                    <span className="muted small">每天 {proDaily} 次 · 告别 {status.dailyLimit} 次限制</span>
                  </div>
                  {liveRem === 0 && (
                    <p className="neg small" role="status">今日 {status.dailyLimit} 次免费试用已用完，开通畅玩卡或使用下方自己的密钥即可继续。</p>
                  )}
                  <div className="ai-pro-acts">
                    {payUrl ? (
                      <a className="btn primary ai-pay-btn" href={payUrl} target="_blank" rel="noopener noreferrer">
                        立即开通（¥{proPrice}/月）↗
                      </a>
                    ) : (
                      <p className="muted small">在线支付还在接入中，拿到解锁码后直接在下面输入就能激活。</p>
                    )}
                  </div>
                  <div className="ai-key-row">
                    <input
                      value={proCode}
                      onChange={(e) => { setProCode(e.target.value); setFeedback(null); }}
                      placeholder="输入已购解锁码（如 RSAI-...）"
                      autoComplete="off"
                      aria-label="AI 畅玩卡解锁码"
                    />
                    <button type="button" className="btn ghost" disabled={busyText !== null || !proCode.trim()} onClick={activateProPass}>
                      激活
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {feedback && <p className={feedback.ok ? 'pos ai-feedback' : 'neg ai-feedback'} role="status">{feedback.text}</p>}

        {(status?.available || ((status === null || status.probeError) && !import.meta.env.DEV)) ? (
          <details className="ai-fold">
            <summary>或者，粘贴你自己的密钥（无次数限制，1 步开启）</summary>
            {quickCard}
          </details>
        ) : (
          quickCard
        )}

        <details className="ai-fold">
          <summary>⚙️ 手动选平台、本机模型与隐私说明</summary>
          <div className="ai-adv-body">
            <p className="ai-guide-link">第一次找密钥？<a href={`${import.meta.env.BASE_URL}ai-guide.html`} target="_blank" rel="noopener noreferrer">📖 看图文教程（3 分钟，零基础）</a></p>
            <div className="ai-presets" role="group" aria-label="选择 AI 平台">
              {presets.map((p) => (
                <button key={p.id} type="button" className={`chip${preset?.id === p.id ? ' on' : ''}`}
                  onClick={() => upd(applyPreset(s, p))}>{p.label}</button>
              ))}
            </div>
            {preset && <p className="muted small">{preset.hint}</p>}
            <label className="ai-row"><span>接口地址</span>
              <input value={s.baseUrl} onChange={(e) => upd({ baseUrl: e.target.value })} placeholder="https://…/v1" spellCheck={false} aria-label="AI 地址" /></label>
            {urlErr && <p className="neg small" role="alert">{urlErr}</p>}
            <label className="ai-row"><span>模型</span>
              <input value={s.model} onChange={(e) => upd({ model: e.target.value })} placeholder="例如 Qwen/Qwen3-8B" spellCheck={false} aria-label="模型名" /></label>
            <label className="ai-row"><span>密钥</span>
              <input type="password" value={s.apiKey} onChange={(e) => upd({ apiKey: e.target.value })} placeholder={preset && !preset.needsKey ? '本机模型无需密钥' : 'sk-...'} autoComplete="off" aria-label="手动密钥" /></label>
            <label className="ai-row check">
              <input type="checkbox" checked={!!s.sessionOnly} onChange={(e) => upd({ sessionOnly: e.target.checked })} />
              关掉页面后自动清除密钥（更安全）
            </label>
            <label className="ai-row"><span>最多等 {s.timeoutSec} 秒</span>
              <input type="range" min={5} max={180} step={5} value={s.timeoutSec} onChange={(e) => upd({ timeoutSec: Number(e.target.value) })} aria-label="超时秒数" /></label>
            <div className="ai-privacy small">
              <b>会发出去什么？</b>
              <ul>
                <li>只发你写的那句话和选项概况（手机号、身份证号、银行卡号、邮箱会先被抹掉），绝不发存款、真实工资和存档。</li>
                <li>发往：<code>{active && isBuiltinAi(settings) ? '本站自带的 AI 服务' : host || '（未填地址）'}</code>。</li>
              </ul>
            </div>
            <div className="ai-actions">
              <button type="button" className="btn ghost" disabled={!!urlErr || !s.baseUrl.trim() || !s.model.trim() || busyText !== null}
                onClick={() => verifyManual(s)}>测试并开启</button>
              <button type="button" className="btn ghost" disabled={!!urlErr || !s.baseUrl.trim() || !s.model.trim()}
                onClick={() => { pingAbort.current?.abort(); pingAbort.current = null; setBusyText(null); setAiExplicitOff(false); save({ ...s, enabled: true, consented: true }); setFeedback({ ok: true, text: '已保存设置（未测试连接）' }); }}>
                仅保存
              </button>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}

/** A link that opens the settings sheet; shows whether AI is on. */
export function AiSettingsLink({ label, className }: { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ready = useAi((st) => aiReady(st.settings));
  return (
    <>
      <button type="button" className={className ?? 'link'} onClick={() => setOpen(true)}>
        <UiIcon name="ai" size={14} /> {label ?? `AI：${ready ? '已开启' : '关闭'}`}
      </button>
      {open && <AiSettingsSheet onClose={() => setOpen(false)} />}
    </>
  );
}
