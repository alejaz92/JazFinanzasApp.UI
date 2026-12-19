import { extraordinaryLabel, fractionToPercent, percentToFraction, ruleLabel, usesDailyWeight, validateRule } from './fund-split-rule.util';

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

    it('asks for the weight of the day to day fund only when it goes by priority', () => {
        expect(usesDailyWeight('PRIORITY')).toBeTrue();
        expect(usesDailyWeight('FUND_PCT')).toBeFalse();
        expect(usesDailyWeight('MANUAL')).toBeFalse();
    });

    it('describes the rule of a fund', () => {
        expect(ruleLabel({ splitRuleKind: 'FIXED_USD', splitRuleValue: 50 })).toBe('USD 50 por mes');
        expect(ruleLabel({ splitRuleKind: 'INCOME_PCT', splitRuleValue: 0.03 })).toBe('3 % de lo que cobrás');
        expect(ruleLabel({ splitRuleKind: 'COMMON_SHARE', splitRuleValue: null })).toBe('Una parte del monto común');
        expect(ruleLabel({ splitRuleKind: 'NONE', splitRuleValue: null })).toBe('Sin regla');
        expect(ruleLabel({})).toBe('Sin regla');
        expect(extraordinaryLabel({ extraordinaryPct: 0.3 })).toBe('30 %');
        expect(extraordinaryLabel({ extraordinaryPct: 0 })).toBe('—');
    });

    it('validates with the same limits as the backend', () => {
        expect(validateRule('FIXED_USD', 0, null)).toContain('mayor que cero');
        expect(validateRule('FIXED_USD', null, null)).toContain('mayor que cero');
        expect(validateRule('FIXED_USD', 50, null)).toBeNull();
        expect(validateRule('INCOME_PCT', 101, null)).toContain('hasta 100');
        expect(validateRule('INCOME_PCT', 3, null)).toBeNull();
        expect(validateRule('COMMON_SHARE', null, null)).toBeNull();
        expect(validateRule('NONE', null, 120)).toContain('entre 0 y 100');
        expect(validateRule('NONE', null, 30)).toBeNull();
    });
});
