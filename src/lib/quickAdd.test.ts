import { describe, expect, it } from 'vitest';
import { buildBill, classifyBill, nextOnDay, parseAmount } from './quickAdd';

describe('quick add', () => {
  it('reads amounts the way people type them', () => {
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('12.50')).toBe(12.5);
    expect(parseAmount('1.200,00 €')).toBe(1200);
    expect(parseAmount('')).toBeNaN();
  });

  it('tells subscriptions from fixed expenses by name', () => {
    expect(classifyBill('Netflix')).toEqual({ kind: 'subscription', category: 'Streaming' });
    expect(classifyBill('Luz')).toEqual({ kind: 'expense', category: 'Habitação' });
    expect(classifyBill('MEO fibra')).toEqual({ kind: 'subscription', category: 'Telecomunicações' });
    expect(classifyBill('Explicações')).toEqual({ kind: 'expense', category: 'Outros' });
  });

  it('puts the bill on the next matching day', () => {
    const today = new Date(2026, 1, 20);
    expect(nextOnDay(25, today)).toBe('2026-02-25');
    expect(nextOnDay(20, today)).toBe('2026-02-20');
    expect(nextOnDay(5, today)).toBe('2026-03-05');
    expect(nextOnDay(31, new Date(2026, 1, 1))).toBe('2026-02-28');
    const bill = buildBill('x', 'Spotify', 10.99, 3, today);
    expect(bill.collection).toBe('subscriptions');
    expect(bill.item).toMatchObject({ nextRenewal: '2026-03-03', amount: 10.99, frequency: 'monthly' });
  });
});
