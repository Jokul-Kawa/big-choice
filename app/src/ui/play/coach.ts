// First-time coach marks on the phone play screen (D61): seen once per device. Storage is guarded: in private mode the
// marks simply show again next time.
import { PHONE_QUERY } from './usePhoneLayout.ts';

const KEY = 'big-choice:coach:v1';
export const coachSeen = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const rememberCoach = (): void => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode: show it again next time */ } };
/** The coach marks will show on the next play screen (phone layout, not seen yet): the quick start then waits for them. */
export function coachPending(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia(PHONE_QUERY).matches && !coachSeen();
}
