// Where the shop and the keepsake book were opened from, so 返回 goes back there. Entry points: Home footer,
// Results (after the endings, never during play), Album. The shop is never reachable from the play screen.
import { create } from 'zustand';
import { FEATURES } from '../../features.ts';
import { useGame, type Screen } from '../../state/game.ts';

interface ShopNav { from: Screen; section?: string; keepsakeFrom: Screen }
export const useShopNav = create<ShopNav>(() => ({ from: 'home', keepsakeFrom: 'shop' }));

/** Opens the shop, optionally scrolled to a section ('keepsake', 'decor', 'physical', 'support', 'soon'). */
export function openShop(section?: string) {
  if (!FEATURES.shop) return;
  const from = useGame.getState().screen;
  useShopNav.setState({ from: from === 'shop' || from === 'keepsake' || from === 'play' ? 'home' : from, section });
  useGame.getState().go('shop');
}

/** Opens the keepsake book for the decision currently loaded (it must be finished). */
export function openKeepsake() {
  if (!FEATURES.shop) return;
  const from = useGame.getState().screen;
  useShopNav.setState({ keepsakeFrom: from === 'keepsake' ? 'shop' : from });
  useGame.getState().go('keepsake');
}
