// Pure helpers for mapping scenario IDs to vector icons and cleaning leading emojis from data titles.
import type { UiIconName } from './Icons.tsx';

/** Strip leading emoji sequence from data titles so cards render crisp vector icons alongside clean Chinese titles. */
export function stripLeadEmoji(text: string): string {
  return text.replace(/^(?:\p{Extended_Pictographic}|\u2600-\u27BF|\uFE0F|\u200D)+\s*/u, '').trim();
}

/** Map challenge / template IDs to sleek vector icons. */
export function scenarioIconFor(id: string): UiIconName {
  const map: Record<string, UiIconName> = {
    job: 'briefcase', study: 'grad', housing: 'home',
    crisis35: 'flame', dali: 'palm', grad3: 'grad',
    sixwallets: 'home', fire_baby: 'baby', abroad_bet: 'plane',
    hometown: 'home', startup: 'rocket', gap: 'palm', abroad: 'plane',
    baby: 'baby', reskill: 'wrench', sidejob: 'bulb', car: 'car', system: 'building',
    relocate: 'heart', freelance: 'film', fire: 'compass',
  };
  return map[id] ?? 'compass';
}
