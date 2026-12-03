// Text helpers for the self-contained SVGs (keepsake pages, foil card) that are serialised to PNG.
export const SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
export const KAI = '"Kaiti SC","STKaiti","KaiTi","楷体","Noto Serif SC","Songti SC",serif';
export const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

/** Width of a character in ems: CJK and emoji 1, Latin letters and digits about 0.56. */
const w = (ch: string) => ((ch.codePointAt(0) ?? 0) < 0x2e80 ? 0.56 : 1);

/** Breaks `text` into lines at most `em` ems wide; at most `maxLines` lines (the last one ends with "…"). */
export function wrap(text: string, em: number, maxLines = 99): string[] {
  const lines: string[] = [];
  let cur = '', width = 0;
  for (const ch of text) {
    if (ch === '\n') { lines.push(cur); cur = ''; width = 0; continue; }
    if (width + w(ch) > em && cur) { lines.push(cur); cur = ''; width = 0; }
    cur += ch; width += w(ch);
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = [...kept[maxLines - 1]].slice(0, -1).join('') + '…';
    return kept;
  }
  return lines;
}

/** One line, shortened with "…". */
export function clip(text: string, em: number): string {
  return wrap(text, em, 1)[0] ?? '';
}
