import { fractionToPercent, percentToFraction, validateRule } from './fund-split-rule.util';


describe('fund-split-rule.util', () => {
    it('converts the percentage to the fraction the API takes and back (3 <-> 0.03)', () => {
        expect(percentToFraction(3)).toBe(0.03);
        expect(percentToFraction(10)).toBe(0.1);
        expect(percentToFraction(0.5)).toBe(0.005);
        expect(percentToFraction(100)).toBe(1);
        expect(fractionToPercent(0.03)).toBe(3);
        expect(fractionToPercent(0.07)).toBe(7);
        expect(fractionToPercent(0.005)).toBe(0.5);
        expect(percentToFraction(null)).toBeNull();
        expect(fractionToPercent(undefined)).toBeNull();
    });

    it('does not drag floating point noise', () => {
        // 0.07 * 100 da 7.000000000000001
        expect(fractionToPercent(0.07)).toBe(7);
        expect(percentToFraction(fractionToPercent(0.29))).toBe(0.29);
    });

    it('validates with the same limits as the backend', () => {
        expect(validateRule('FIXED_USD', 0)).toContain('mayor que cero');
        expect(validateRule('FIXED_USD', null)).toContain('mayor que cero');
        expect(validateRule('FIXED_USD', 50)).toBeNull();
        expect(validateRule('SPLIT_PCT', 101)).toContain('hasta 100');
        expect(validateRule('SPLIT_PCT', 3)).toBeNull();
        expect(validateRule('COMMON_SHARE', null)).toBeNull();
        expect(validateRule('NONE', null)).toBeNull();
    });
});
