// The setup's start button (D59): pressing 直接开始推演 is the player's 开始推演, so the worlds start playing
// as soon as the play screen is ready. D50 still holds: nothing plays until the player has pressed a start.
import { useEffect } from 'react';
import type { Scenario } from '../../engine/types.ts';
import { useGame } from '../../state/game.ts';
import { coachPending } from '../play/coach.ts';

/** Opens a setup screen at its top (a home card low on the page used to open the setup half scrolled). */
export function useOpenAtTop(): void {
  useEffect(() => { try { globalThis.scrollTo?.(0, 0); } catch { /* no window in tests */ } }, []);
}

export async function startAndPlay(scn: Scenario): Promise<void> {
  await useGame.getState().start(scn);
  const g = useGame.getState();
  // First time on a phone (D61): the three coach marks come first and their last step starts the game.
  if (g.screen === 'play' && g.scn === scn && !coachPending()) g.play();
}
