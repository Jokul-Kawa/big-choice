// Phone play layout (D60): one world at a time, switched by swipe or tabs. It applies wherever the desktop
// "fits the window" layout (D53, play.css: min-width 900 px and min-height 600 px) does not: phones in either
// orientation, small tablets and narrow windows. The two queries are exact complements, so every window gets one.
import { useSyncExternalStore } from 'react';

export const PHONE_QUERY = '(max-width: 899px), (max-height: 599px)';

const mq = typeof matchMedia !== 'undefined' ? matchMedia(PHONE_QUERY) : null;
const subscribe = (cb: () => void) => {
  mq?.addEventListener('change', cb);
  return () => mq?.removeEventListener('change', cb);
};
const get = () => !!mq?.matches;

export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, get, () => false);
}
