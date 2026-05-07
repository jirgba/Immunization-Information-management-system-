const { calculateAgeInMonths, toDateOnly } = require('./date');

describe('Date Utilities', () => {
    describe('calculateAgeInMonths', () => {
        test('calculates correct age in months for a date 3 months ago', () => {
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            expect(calculateAgeInMonths(threeMonthsAgo)).toBe(3);
        });

        test('returns NaN for invalid date', () => {
            expect(calculateAgeInMonths('invalid-date')).toBeNaN();
        });
    });

    describe('toDateOnly', () => {
        test('returns a date object with time set to midnight UTC', () => {
            const date = toDateOnly('2023-01-01T15:30:00');
            expect(date.getUTCHours()).toBe(0);
            expect(date.getUTCMinutes()).toBe(0);
            expect(date.getUTCFullYear()).toBe(2023);
        });

        test('returns null for invalid date', () => {
            expect(toDateOnly('invalid-date')).toBeNull();
        });
    });
});
