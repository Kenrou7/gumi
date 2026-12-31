import { PRODUCTION_TRACES_SAMPLE_RATE, tracesSampleRateFor } from './tracesRate';

describe('tracesSampleRateFor', () => {
  it('samples a small share only in production', () => {
    expect(tracesSampleRateFor('production')).toBe(PRODUCTION_TRACES_SAMPLE_RATE);
    expect(PRODUCTION_TRACES_SAMPLE_RATE).toBeGreaterThan(0);
    expect(PRODUCTION_TRACES_SAMPLE_RATE).toBeLessThanOrEqual(0.1);
  });

  it('sends no traces from dev, local or an unknown environment', () => {
    expect(tracesSampleRateFor('development')).toBe(0);
    expect(tracesSampleRateFor('')).toBe(0);
    expect(tracesSampleRateFor(undefined)).toBe(0);
  });
});
