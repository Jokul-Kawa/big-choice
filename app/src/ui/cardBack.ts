// Card backs (shop decoration, D55): the class list a card adds for the equipped card back. Styles in cardbacks.css.
import type { CardBackId } from '../shop/cosmetics.ts';
import './cardbacks.css';

/** ' cb cb-<id>' for a decorated card back, '' for the default (the card looks exactly as before). */
export const cardBackClass = (id: CardBackId): string => (id === 'default' ? '' : ` cb cb-${id}`);
