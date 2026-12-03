// Character choice: 12 cohesive dark-studio editorial portraits + 3-tap customization (hair, outfit tone, accessory).
// High-resolution studio bust portraits in /avatars/<id>.jpg; customization syncs live to the 3D figurine & poster.
import type { CSSProperties } from 'react';
import {
  ACCESSORY_OPTIONS, CHARACTERS, CHARACTER_IDS, HAIR_SWATCHES, TOP_SWATCHES, avatarUrl, resolveCharacter, useCharacter,
  type Accessory, type CharacterLook, type Face,
} from '../world/characters.ts';
import { useCosmetics, type OutfitId } from '../../shop/cosmetics.ts';
import { LookRow } from '../shop/LookPicker.tsx';
import { UiIcon, type UiIconName } from '../shared/Icons.tsx';
import { saveAnswers } from './answers.ts';

const ACC_ICON: Record<Accessory, UiIconName> = {
  none: 'ban',
  glasses: 'glasses',
  headphones: 'headphones',
  scarf: 'scarf',
  beard: 'beard',
  glasses_beard: 'glasses',
};

const OUTFIT_NAME: Record<OutfitId, string> = {
  default: '',
  street: '街头潮牌',
  formal: '西装革履',
  cozy: '居家毛衣',
  pet_cat: '带只猫',
};

export function Portrait({ look, size = 64, outfit = 'default', animate = true }: {
  look: CharacterLook; face?: Face; size?: number; outfit?: OutfitId; animate?: boolean; blinkDelay?: number;
}) {
  const accent = outfit === 'street' ? '#C4583B' : outfit === 'formal' ? '#60A5FA' : outfit === 'cozy' ? '#C88A4B' : outfit === 'pet_cat' ? '#F59E0B' : look.top;
  return (
    <span
      className={`portrait-frame${animate ? ' live' : ''}`}
      style={{ '--p-size': `${size}px`, '--p-accent': accent } as CSSProperties}
      aria-hidden="true"
    >
      <img src={avatarUrl(look.id)} alt="" className="portrait-img" decoding="async" loading="lazy" />
    </span>
  );
}

/** Collapsed by default (D59): a character is already chosen (the last one picked, else the default); picking is optional. */
export function CharacterPicker() {
  const { id, custom, pick, setCustom, resetCustom } = useCharacter();
  const outfit = useCosmetics((s) => s.outfit);
  const me = resolveCharacter(id, custom);
  const hasCustom = Boolean(custom.hair || custom.top || custom.accessory);
  const outfitLabel = OUTFIT_NAME[outfit];
  const mirrorTag = [hasCustom ? '自定义配色' : '原版造型', outfitLabel].filter(Boolean).join(' · ');
  const activeTop = outfit === 'street' ? '#C4583B' : outfit === 'formal' ? '#1E273B' : outfit === 'cozy' ? '#B87B4B' : me.top;

  return (
    <details className="panel char-picker">
      <summary className="char-sum">
        <span className="char-sum-art"><Portrait look={me} size={38} outfit={outfit} animate={false} /></span>
        <span>替你过这几年的形象：<b>{me.name}</b>{(hasCustom || outfit !== 'default') && <span className="muted"> · {outfitLabel || '已定制'}</span>}</span>
        <span className="link char-sum-more">切换 / 定制</span>
      </summary>
      <div className="char-grid" role="radiogroup" aria-label="角色">
        {CHARACTER_IDS.map((cid) => {
          const on = cid === id;
          const c = on ? me : CHARACTERS[cid];
          return (
            <button key={cid} type="button" role="radio" aria-checked={on} className={on ? 'char on' : 'char'} onClick={() => { pick(cid); saveAnswers({ character: cid }); }}>
              <span className="char-art">
                <img src={avatarUrl(cid)} alt="" className="char-portrait" decoding="async" loading="lazy" />
                {on && <span className="char-check" aria-hidden="true">✓</span>}
              </span>
              <span className="char-meta">
                <b>{c.name}</b>
                <span className="char-blurb">{c.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Obsidian editorial wardrobe studio */}
      <div className="char-custom">
        <div className="char-custom-head">
          <span><UiIcon name="spark" size={14} /> 形象工作台 · 外观微调 <span className="muted small">3D 沙盘与海报同步生效</span></span>
          {hasCustom && <button type="button" className="link small" onClick={resetCustom}><UiIcon name="refresh" size={13} /> 恢复原色</button>}
        </div>
        <div className="char-studio">
          <div className="char-mirror" style={{ '--mirror-accent': activeTop } as CSSProperties} aria-hidden="true">
            <span className="char-mirror-ring" key={`${id}-${custom.hair ?? ''}-${custom.top ?? ''}-${custom.accessory ?? ''}-${outfit}`}>
              <img src={avatarUrl(me.id)} alt="" className="char-mirror-img" decoding="async" />
              <span className="mirror-specs">
                <i className="mirror-chip" style={{ background: me.hair }} title="发色" />
                <i className="mirror-chip" style={{ background: activeTop }} title="上衣" />
                {me.accessory !== 'none' && <span className="mirror-acc"><UiIcon name={ACC_ICON[me.accessory]} size={11} /></span>}
              </span>
              {outfit === 'pet_cat' && <span className="mirror-cat" title="带只猫"><UiIcon name="cat" size={12} /></span>}
            </span>
            <b>{me.name}</b>
            <span className="muted">{mirrorTag}</span>
          </div>
          <div className="char-controls">
            <div className="char-swatch-row">
              <span className="char-row-label">发色</span>
              <div className="char-dots" role="group" aria-label="自定义发色">
                <button type="button" className={`dot-reset${!custom.hair ? ' on' : ''}`} aria-pressed={!custom.hair} onClick={() => setCustom({ hair: undefined })}>原色</button>
                {HAIR_SWATCHES.map(([hex, label]) => {
                  const on = custom.hair === hex;
                  return (
                    <button key={hex} type="button" className={`color-dot${on ? ' on' : ''}`} style={{ '--dot': hex } as CSSProperties}
                      aria-label={`发色：${label}`} aria-pressed={on} title={label}
                      onClick={() => setCustom({ hair: hex })}>
                      {on && <span className="dot-check" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="char-swatch-row">
              <span className="char-row-label">上衣</span>
              <div className="char-dots" role="group" aria-label="自定义上衣颜色">
                <button type="button" className={`dot-reset${!custom.top ? ' on' : ''}`} aria-pressed={!custom.top} onClick={() => setCustom({ top: undefined })}>原色</button>
                {TOP_SWATCHES.map(([hex, label]) => {
                  const on = custom.top === hex;
                  return (
                    <button key={hex} type="button" className={`color-dot${on ? ' on' : ''}`} style={{ '--dot': hex } as CSSProperties}
                      aria-label={`上衣：${label}`} aria-pressed={on} title={label}
                      onClick={() => setCustom({ top: hex })}>
                      {on && <span className="dot-check" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="char-swatch-row">
              <span className="char-row-label">配饰</span>
              <div className="char-dots" role="group" aria-label="自定义配饰">
                <button type="button" className={`acc-pill${!custom.accessory ? ' on' : ''}`} aria-pressed={!custom.accessory} onClick={() => setCustom({ accessory: undefined })}>默认</button>
                {ACCESSORY_OPTIONS.map(([acc, label]) => {
                  const on = custom.accessory === acc;
                  return (
                    <button key={acc} type="button" className={`acc-pill${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setCustom({ accessory: acc })}>
                      <UiIcon name={ACC_ICON[acc]} size={13} />{label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 装扮 (D56): outfits; locked ones open the paywall pop-up. Hidden with features.shop off. */}
      <LookRow slot="outfit" title="装扮" />
    </details>
  );
}
