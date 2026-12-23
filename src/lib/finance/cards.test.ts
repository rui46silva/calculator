import { describe, expect, it } from 'vitest';
import { emptyData, type AppData } from '../../data/types';
import { cardNameFor, cardSummaries } from './cards';

const today = new Date(2026, 9, 10);
const data: AppData = {
  ...emptyData(),
  cards: [
    { id: 'c1', name: 'Visa CGD', kind: 'debit', color: 'black', balance: 20 },
    { id: 'c2', name: 'Revolut', kind: 'prepaid', color: 'blue' },
  ],
  subscriptions: [
    { id: 's1', name: 'Netflix', category: 'Streaming', amount: 15, frequency: 'monthly', nextRenewal: '2026-10-20', rarelyUsed: false, cardId: 'c1' },
    { id: 's2', name: 'iCloud', category: 'Cloud', amount: 36, frequency: 'annual', nextRenewal: '2027-03-01', rarelyUsed: false, cardId: 'c2' },
    { id: 's3', name: 'Spotify', category: 'Música', amount: 11, frequency: 'monthly', nextRenewal: '2026-10-05', rarelyUsed: false, cardId: 'gone' },
  ],
  expenses: [{ id: 'e1', name: 'Luz', category: 'Habitação', amount: 60, frequency: 'monthly', dueDate: '2026-01-25', cardId: 'c1' }],
};

describe('cardSummaries', () => {
  it('adds up what each card needs and flags a shortfall', () => {
    const r = cardSummaries(data, today);
    const [cgd, rev] = r.cards;
    expect(cgd.monthly).toBe(75);
    expect(cgd.leftThisMonth).toBe(75);
    expect(cgd.next).toMatchObject({ name: 'Netflix', date: '2026-10-20' });
    expect(cgd.shortfall).toBe(55);
    expect(rev.monthly).toBe(3);
    expect(rev.leftThisMonth).toBe(0);
    expect(rev.shortfall).toBeNull();
    // A charge on a deleted card counts as unassigned.
    expect(r.unassigned.map((c) => c.name)).toEqual(['Spotify']);
    expect(r.total).toBe(89);
  });

  it('names the card for reminders', () => {
    expect(cardNameFor(data, 'e1')).toBe('Visa CGD');
    expect(cardNameFor(data, 's3')).toBeNull();
  });
});
