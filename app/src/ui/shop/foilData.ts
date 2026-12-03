// Data and PNG saving for the 典藏结局卡 (FoilCard.tsx). Only album entries (earned endings) become foil cards.
import { ENDING_BY_ID } from '../../engine/endings.ts';
import type { AlbumEntry } from '../../lib/storage.ts';
import { posterPng } from '../poster/posterPng.ts';
import { savePngBlob } from '../shared/imageSave.ts';

export interface FoilData { endingId: string; line: string; title: string; firstAt: string; count: number; code?: string }
export const foilFrom = (e: AlbumEntry): FoilData => ({
  endingId: e.endingId, line: e.lines[e.lines.length - 1] ?? '', title: e.lastTitle, firstAt: e.firstAt, count: e.count, code: e.proof?.code,
});

/** Saves the PNG twin of a foil card (direct download on desktop, long-press preview on WeChat/mobile). */
export async function saveFoilPng(svg: SVGSVGElement, d: FoilData): Promise<'downloaded' | 'preview'> {
  const blob = await posterPng(svg);
  const name = ENDING_BY_ID[d.endingId]?.zh ?? d.endingId;
  return savePngBlob(blob, `人生沙盘-典藏结局卡-${name}.png`, `典藏结局卡 · ${name}`);
}
