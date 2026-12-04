// Typed view of the item catalogue (catalog.json is plain data, manual §15.3 / §16.3). Rules (manual §15.1):
// nothing here may change odds, results, accuracy, options, endings or medals. `requires` names something the player
// must have *earned* first ('ending' = at least one ending in the album, 'finished' = at least one finished decision);
// money never replaces it.
import raw from './catalog.json' with { type: 'json' };
import type { CosmeticSlot } from './cosmetics.ts';

export type ItemKind = 'keepsake' | 'theme' | 'outfit' | 'cardBack' | 'physical' | 'support' | 'badgeFrame' | 'soon';
export type Requirement = 'ending' | 'finished';

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  icon: string;
  name: string;
  blurb: string;
  /** Planned price after the beta, in CNY (0 for items that are not sold). */
  priceCny: number;
  requires?: Requirement;
  /** Cosmetic id in cosmetics.ts for theme / outfit / cardBack items. */
  cosmetic?: string;
  /** Entitlement granted alongside this one (the tip jar grants the thank-you frame). */
  grants?: string;
  /** Not listed in the shop (granted by another item). */
  hidden?: boolean;
}

export const CATALOG: CatalogItem[] = (raw as { version: number; items: CatalogItem[] }).items;
export const CATALOG_VERSION: number = (raw as { version: number }).version;
export const ITEM_BY_ID: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((i) => [i.id, i]));

export const SLOT_OF: Partial<Record<ItemKind, CosmeticSlot>> = { theme: 'theme', outfit: 'outfit', cardBack: 'cardBack' };

/** Shop sections in display order. */
export const SECTIONS: { id: string; title: string; kinds: ItemKind[]; lead: string }[] = [
  { id: 'keepsake', title: '纪念品', kinds: ['keepsake'], lead: '给你走完的这趟人生留个念想，只能用你自己亲手玩出的结局来做。' },
  { id: 'decor', title: '装扮', kinds: ['theme', 'outfit', 'cardBack'], lead: '只换样子，不改任何数字：同样多的钱，金币堆还是一样高。' },
  { id: 'physical', title: '实物', kinds: ['physical'], lead: '现在还不能下单。先看看有没有人想要。' },
  { id: 'support', title: '支持开发者', kinds: ['support'], lead: '这是一个人做的业余小游戏。' },
  { id: 'soon', title: '即将推出', kinds: ['soon'], lead: '还没做，想要哪个点一下，开发者会先做票数多的。' },
];

/** Price line under an item. Beta: everything is free and the planned price is shown for reference. */
export function priceLabel(item: CatalogItem, beta: boolean): string {
  if (item.priceCny <= 0) return beta ? '内测免费' : '免费';
  if (item.kind === 'physical') return `预计 ¥${item.priceCny} · 还不能下单`;
  if (item.kind === 'support') return beta ? `¥${item.priceCny} 一杯 · 内测不收钱` : `¥${item.priceCny} 一杯`;
  return beta ? `正式版 ¥${item.priceCny} · 内测免费` : `¥${item.priceCny}`;
}
