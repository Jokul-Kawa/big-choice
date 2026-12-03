// Placeholder wording for setup boxes left empty.
/** Placeholder text for a default: "你说的 25" for a stated value, "典型 48" for a table value. */
export function defaultText(src: string | undefined, v: number, unit = ''): string {
  const tag = src === 'user' ? '你说的' : src === 'template' ? '模板' : src === 'derived' ? '推算' : '典型';
  return `${tag} ${Math.round(v).toLocaleString()}${unit}`;
}
