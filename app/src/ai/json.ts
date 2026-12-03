// Getting one JSON object out of a chat model's reply (manual 8.2). Models wrap JSON in prose,
// code fences or Qwen3 <think> blocks, and sometimes leave trailing commas. Pure, no DOM.

/** Every balanced {…} substring found starting at each candidate `{`, skipping braces inside strings. */
function balancedObjects(s: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < s.length) {
    const start = s.indexOf('{', i);
    if (start < 0) break;
    let depth = 0, inStr = false, esc = false, found = -1;
    for (let j = start; j < s.length; j++) {
      const c = s[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') { inStr = true; continue; }
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth === 0) { found = j; break; }
      }
    }
    if (found >= 0) {
      out.push(s.slice(start, found + 1));
      i = found + 1;
    } else {
      // Unclosed stray `{` in prose: advance past it so a real JSON object later in the reply is still found.
      i = start + 1;
    }
  }
  return out;
}

/** Removes <think>…</think> (or <thought>/<reasoning>) blocks, including an unclosed one at the start. */
export function stripThinking(text: string): string {
  let s = text.replace(/<(think|thought|reasoning)>[\s\S]*?<\/\1>/gi, '');
  // A lone closing tag means the opening one was swallowed by the template: drop everything before it.
  const close = s.match(/<\/(think|thought|reasoning)>/i);
  if (close && close.index !== undefined) s = s.slice(close.index + close[0].length);
  // An unclosed opening tag: drop the thought, keeping the last complete top-level JSON object if one follows.
  const open = s.match(/<(think|thought|reasoning)>/i);
  if (open && open.index !== undefined) {
    const after = s.slice(open.index + open[0].length);
    const objs = balancedObjects(after);
    const keep = objs.length ? objs[objs.length - 1] : '';
    s = s.slice(0, open.index) + keep;
  }
  return s;
}

const stripTrailingCommas = (s: string): string => s.replace(/,\s*([}\]])/g, '$1');
const repairQuotesAndCommas = (s: string): string => stripTrailingCommas(s.replace(/[“”]/g, '"'));

export class AiJsonError extends Error {}

/**
 * Parses the first JSON object in a reply. Order: the whole text, fenced blocks, then each balanced
 * {…} span (largest first). Trailing commas are repaired BEFORE touching smart quotes so valid Chinese
 * curly quotes inside JSON string values are never broken.
 */
export function extractJson(reply: string): Record<string, unknown> {
  const text = stripThinking(reply).trim();
  const candidates: string[] = [text];
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) candidates.push(m[1].trim());
  candidates.push(...balancedObjects(text).sort((a, b) => b.length - a.length));
  for (const c of candidates) {
    if (!c) continue;
    for (const v of [c, stripTrailingCommas(c), repairQuotesAndCommas(c)]) {
      try {
        const j: unknown = JSON.parse(v);
        if (j && typeof j === 'object' && !Array.isArray(j)) return j as Record<string, unknown>;
      } catch { /* try the next repair / candidate */ }
    }
  }
  throw new AiJsonError('回复里没有可读的 JSON 对象');
}

// Small typed readers for untrusted JSON.
export const asNum = (v: unknown): number | undefined => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};
export const asStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
export const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const asObj = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
