import { describe, expect, it } from 'vitest';
import { isHousingSentence, readHousingSentence } from './housingSentence.ts';

describe('housing sentence reader', () => {
  it('detects housing sentences and leaves job sentences alone', () => {
    expect(isHousingSentence('成都租房还是买房')).toBe(true);
    expect(isHousingSentence('首付够了要不要上车')).toBe(true);
    expect(isHousingSentence('要不要跳去大厂，工资多25%但通勤90分钟')).toBe(false);
  });
  it('reads city, price, savings, down payment and rent with quotes', () => {
    const r = readHousingSentence('我们在杭州，攒了80万，220万的房子首付三成要不要买，现在房租5000');
    expect(r.city).toBe('杭州');
    expect(r.price?.value).toBe(2_200_000);
    expect(r.price?.quote).toContain('220万');
    expect(r.savings?.value).toBe(800_000);
    expect(r.downPaymentPct?.value).toBeCloseTo(0.3, 9);
    expect(r.rent?.value).toBe(5000);
    expect(r.couple).toBe(true);
    for (const v of [r.price, r.savings, r.downPaymentPct, r.rent]) expect(v?.source).toBe('user');
  });
  it('does not mistake savings for the price, and maps other cities to their tier', () => {
    const r = readHousingSentence('存款60万，在苏州要不要买房');
    expect(r.price).toBeUndefined();
    expect(r.savings?.value).toBe(600_000);
    expect(r.city).toBe('成都'); // tier fallback for a new-tier-1 city
    expect(r.cityQuote).toBe('苏州');
  });
  it('handles yuan savings, 10k rent, car-purchase exclusion, and non-couple phrases safely', () => {
    expect(isHousingSentence('买车首付3万月供2500要不要上车')).toBe(false);
    const r1 = readHousingSentence('在我们城市买房，找了一家中介，存款50000元，房租1.2万');
    expect(r1.savings?.value).toBe(50_000);
    expect(r1.rent?.value).toBe(12_000);
    expect(r1.couple).toBeUndefined();
    const r2 = readHousingSentence('首付80万买一套300万的房子，首付两成半');
    expect(r2.price?.value).toBe(3_000_000);
    expect(r2.downPaymentPct?.value).toBeCloseTo(0.25, 9);
  });
});
