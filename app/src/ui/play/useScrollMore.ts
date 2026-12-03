// A panel with a fixed footprint whose content scrolls inside (the key-moment card and the ✏️ 改数字 panel on a desktop,
// D57): adds the class `more` while there is more below, so CSS can fade the bottom edge as a hint to scroll.
import { useCallback, useRef } from 'react';

export function useScrollMore<T extends HTMLElement>() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((el: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    const check = () => el.classList.toggle('more', el.scrollHeight - el.clientHeight - el.scrollTop > 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    // content changes (为什么？ back side, ✏️ 我自己的办法, ✍️ note) change scrollHeight without resizing the panel
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(check) : null;
    mo?.observe(el, { childList: true, subtree: true });
    cleanup.current = () => { el.removeEventListener('scroll', check); ro?.disconnect(); mo?.disconnect(); };
  }, []);
}
