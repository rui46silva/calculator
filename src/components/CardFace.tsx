import type { CSSProperties, ReactNode } from 'react';
import type { PaymentCard } from '../data/types';
import { CARD_COLORS, CARD_KIND_LABELS } from '../lib/finance/cards';

/** A bank-card-shaped tile in the card's colour. */
export function CardFace({ card, children, small = false }: { card: PaymentCard; children?: ReactNode; small?: boolean }) {
  const c = CARD_COLORS[card.color] ?? CARD_COLORS.black;
  return (
    <div className={small ? 'card-face small' : 'card-face'} style={{ '--card-bg': c.bg, '--card-fg': c.fg } as CSSProperties}>
      <div className="card-face-top">
        <strong>{card.name}</strong>
        <span className="card-chip" aria-hidden />
      </div>
      <div className="card-face-body">{children}</div>
      <div className="card-face-foot">
        <span>{CARD_KIND_LABELS[card.kind]}</span>
        <span>{card.last4 ? `•••• ${card.last4}` : ''}</span>
      </div>
    </div>
  );
}
