// Mobile & WeChat-safe PNG saving store and helpers (separated from SaveImageModal.tsx for Fast Refresh).
import { create } from 'zustand';

export const isWeChat = (): boolean => typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent);
export const isMobileSaveEnv = (): boolean =>
  typeof navigator !== 'undefined' && /MicroMessenger|iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export interface ImagePreview { url: string; blob: Blob; filename: string; title: string }
interface SaveImageState {
  item: ImagePreview | null;
  open: (blob: Blob, filename: string, title: string) => void;
  close: () => void;
}

export const useSaveImage = create<SaveImageState>((set, get) => ({
  item: null,
  open: (blob, filename, title) => {
    const prev = get().item;
    if (prev) URL.revokeObjectURL(prev.url);
    const url = URL.createObjectURL(blob);
    set({ item: { url, blob, filename, title } });
  },
  close: () => {
    const prev = get().item;
    if (prev) URL.revokeObjectURL(prev.url);
    set({ item: null });
  },
}));

/** Saves a PNG blob: opens long-press preview modal on WeChat/mobile, or triggers file download on desktop. */
export function savePngBlob(blob: Blob, filename: string, title = '保存图片'): 'downloaded' | 'preview' {
  if (isMobileSaveEnv()) {
    useSaveImage.getState().open(blob, filename, title);
    return 'preview';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}
