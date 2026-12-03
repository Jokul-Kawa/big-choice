// Preset characters (12 distinct personas + lightweight 3-tap hair/outfit/accessory customization).
// Plain data, drawn in code (both 3D Three.js and SVG portraits / posters).
import { create } from 'zustand';

export type CharacterId =
  | 'ajie' | 'xiaoyu' | 'daxiong' | 'yuanyuan'
  | 'linzhi' | 'azhe' | 'susu' | 'laochen'
  | 'momo' | 'xiaok' | 'tiantian' | 'jingjing';
export type HairStyle = 'spiky' | 'ponytail' | 'beanie' | 'bun' | 'bob' | 'short' | 'long' | 'twin';
export type Accessory = 'glasses' | 'none' | 'beard' | 'scarf' | 'glasses_beard' | 'headphones';

export interface CharacterLook {
  id: CharacterId;
  name: string;
  blurb: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** Hat / scarf / headphone accent colour where the style has one. */
  extra: string;
  top: string;
  bottom: string;
  shoes: string;
  accessory: Accessory;
  /** Body width factor (1 = default). */
  build: number;
}

export interface CharCustom {
  hair?: string;
  top?: string;
  accessory?: Accessory;
}

export const HAIR_SWATCHES: Array<[string, string]> = [
  ['#1C1F26', '曜石黑'], ['#4A3228', '深栗棕'], ['#7A543E', '焦糖棕'],
  ['#32425E', '深雾蓝'], ['#6E7480', '冷亚麻'], ['#753240', '暗酒红'],
];
export const TOP_SWATCHES: Array<[string, string]> = [
  ['#3B5882', '深雾蓝'], ['#BD5A44', '赤陶橘'], ['#3C7466', '深鼠尾草'],
  ['#B46F82', '烟熏玫瑰'], ['#6553A6', '冷鸢尾'], ['#B88649', '焦糖驼'],
  ['#2E3545', '石墨黑'], ['#9E424C', '暗砖红'],
];
export const ACCESSORY_OPTIONS: Array<[Accessory, string]> = [
  ['none', '无配饰'], ['glasses', '眼镜'], ['headphones', '耳机'], ['scarf', '围巾'], ['beard', '络腮胡'],
];

export const CHARACTERS: Record<CharacterId, CharacterLook> = {
  ajie: { id: 'ajie', name: '阿杰', blurb: '眼镜程序员 · 刺猬头', skin: '#EBC6A6', hair: '#1E2028', hairStyle: 'spiky', extra: '#1E2028', top: '#3B5882', bottom: '#2B313E', shoes: '#DCE1E8', accessory: 'glasses', build: 1 },
  xiaoyu: { id: 'xiaoyu', name: '小雨', blurb: '马尾 · 开衫 · 爱喝奶茶', skin: '#F0CEB6', hair: '#4B3126', hairStyle: 'ponytail', extra: '#4B3126', top: '#B46F82', bottom: '#3A475C', shoes: '#8C5242', accessory: 'none', build: 0.95 },
  daxiong: { id: 'daxiong', name: '大熊', blurb: '毛线帽 · 络腮胡 · 稳', skin: '#D49E76', hair: '#30241E', hairStyle: 'beanie', extra: '#B87232', top: '#436B4C', bottom: '#433A34', shoes: '#262930', accessory: 'beard', build: 1.18 },
  yuanyuan: { id: 'yuanyuan', name: '圆圆', blurb: '丸子头 · 围巾 · 社牛', skin: '#F2D4BC', hair: '#1D1B24', hairStyle: 'bun', extra: '#D6A446', top: '#6553A6', bottom: '#262C42', shoes: '#B54B4D', accessory: 'scarf', build: 1 },
  linzhi: { id: 'linzhi', name: '林知', blurb: '波波头 · 眼镜 · 干练派', skin: '#EECCB2', hair: '#251F20', hairStyle: 'bob', extra: '#251F20', top: '#2E6E6B', bottom: '#262D38', shoes: '#D5D2CA', accessory: 'glasses', build: 0.96 },
  azhe: { id: 'azhe', name: '阿哲', blurb: '清爽短发 · 卫衣 · 书卷气', skin: '#E9C4A8', hair: '#1E212B', hairStyle: 'short', extra: '#1E212B', top: '#334E73', bottom: '#364152', shoes: '#E2E6EC', accessory: 'none', build: 1.02 },
  susu: { id: 'susu', name: '苏苏', blurb: '栗色马尾 · 奶油围巾', skin: '#F3D6C0', hair: '#5E3826', hairStyle: 'ponytail', extra: '#DEC8AC', top: '#B8664E', bottom: '#453B38', shoes: '#B58D6B', accessory: 'scarf', build: 0.94 },
  laochen: { id: 'laochen', name: '老陈', blurb: '短发 · 眼镜胡须 · 老江湖', skin: '#D8A882', hair: '#2E2C2E', hairStyle: 'short', extra: '#2E2C2E', top: '#594238', bottom: '#282C35', shoes: '#232020', accessory: 'glasses_beard', build: 1.1 },
  momo: { id: 'momo', name: '莫莫', blurb: '长发 · 耳机 · 文艺自由', skin: '#F1D2BA', hair: '#292122', hairStyle: 'long', extra: '#7C6CD4', top: '#3C7466', bottom: '#2F3A47', shoes: '#DFDBD2', accessory: 'headphones', build: 0.95 },
  xiaok: { id: 'xiaok', name: '小K', blurb: '刺猬头 · 头戴耳机 · 潮酷', skin: '#E4BC9A', hair: '#1C1D24', hairStyle: 'spiky', extra: '#3268C4', top: '#BD5A44', bottom: '#222732', shoes: '#E6E9EF', accessory: 'headphones', build: 1.02 },
  tiantian: { id: 'tiantian', name: '甜甜', blurb: '双丸子头 · 元气开衫', skin: '#F3D6BE', hair: '#422B22', hairStyle: 'twin', extra: '#C86475', top: '#C48648', bottom: '#38465C', shoes: '#DFDCD5', accessory: 'none', build: 0.94 },
  jingjing: { id: 'jingjing', name: '静静', blurb: '长发 · 圆框眼镜 · 温柔学霸', skin: '#F0CFB6', hair: '#1E1D24', hairStyle: 'long', extra: '#D1AF7A', top: '#476A94', bottom: '#2C3340', shoes: '#D6D0C6', accessory: 'glasses', build: 0.96 },
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];
export const DEFAULT_CHARACTER: CharacterId = 'ajie';
export const isCharacterId = (x: unknown): x is CharacterId => typeof x === 'string' && x in CHARACTERS;

/** Applies optional lightweight customization on top of a base preset look. */
export function resolveCharacter(id: CharacterId, custom?: CharCustom): CharacterLook {
  const base = CHARACTERS[id] ?? CHARACTERS[DEFAULT_CHARACTER];
  if (!custom) return base;
  const accessory = custom.accessory ?? base.accessory;
  const extra = accessory === 'scarf' && base.accessory !== 'scarf' ? '#F2C14E'
    : accessory === 'headphones' && base.accessory !== 'headphones' ? '#4C7BD9'
    : base.extra;
  return {
    ...base,
    hair: custom.hair ?? base.hair,
    top: custom.top ?? base.top,
    accessory,
    extra,
  };
}

/** Complementary companion preset when the player has a partner in the scenario. */
const PARTNER_PAIR: Record<CharacterId, CharacterId> = {
  ajie: 'xiaoyu', xiaoyu: 'ajie', daxiong: 'yuanyuan', yuanyuan: 'daxiong',
  linzhi: 'azhe', azhe: 'linzhi', susu: 'laochen', laochen: 'susu',
  momo: 'xiaok', xiaok: 'momo', tiantian: 'azhe', jingjing: 'ajie',
};
export const partnerLookFor = (id: CharacterId): CharacterLook => CHARACTERS[PARTNER_PAIR[id] ?? 'xiaoyu'];

const CUSTOM_KEY = 'bigchoice.char.custom.v1';
function loadCustom(): CharCustom {
  try {
    const raw = globalThis.localStorage?.getItem(CUSTOM_KEY);
    if (!raw) return {};
    const j = JSON.parse(raw) as CharCustom;
    return {
      ...(typeof j.hair === 'string' ? { hair: j.hair } : {}),
      ...(typeof j.top === 'string' ? { top: j.top } : {}),
      ...(typeof j.accessory === 'string' ? { accessory: j.accessory } : {}),
    };
  } catch {
    return {};
  }
}
function saveCustom(c: CharCustom): void {
  try {
    if (!c.hair && !c.top && !c.accessory) globalThis.localStorage?.removeItem(CUSTOM_KEY);
    else globalThis.localStorage?.setItem(CUSTOM_KEY, JSON.stringify(c));
  } catch { /* ignore private mode */ }
}

/** Public URL for a character's dark-studio editorial portrait. */
export const avatarUrl = (id: CharacterId): string => `${import.meta.env.BASE_URL}avatars/${id}.jpg`;

/** Face bands of manual 9.2: > 4 / 1..4 / −1..1 / −4..−1 / < −4. */
export type Face = 'joy' | 'smile' | 'flat' | 'sad' | 'cry';
export const moodFace = (mood: number): Face => (mood > 4 ? 'joy' : mood > 1 ? 'smile' : mood >= -1 ? 'flat' : mood >= -4 ? 'sad' : 'cry');

interface CharacterState {
  id: CharacterId;
  custom: CharCustom;
  pick: (id: CharacterId) => void;
  setCustom: (p: Partial<CharCustom>) => void;
  resetCustom: () => void;
}
export const useCharacter = create<CharacterState>((set, get) => ({
  id: DEFAULT_CHARACTER,
  custom: loadCustom(),
  pick: (id) => set({ id: isCharacterId(id) ? id : DEFAULT_CHARACTER }),
  setCustom: (p) => {
    const next: CharCustom = { ...get().custom, ...p };
    if (p.hair === undefined && 'hair' in p) delete next.hair;
    if (p.top === undefined && 'top' in p) delete next.top;
    if (p.accessory === undefined && 'accessory' in p) delete next.accessory;
    saveCustom(next);
    set({ custom: next });
  },
  resetCustom: () => { saveCustom({}); set({ custom: {} }); },
}));
