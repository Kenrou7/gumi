import { isTestEnvironment } from './EnvironmentBanner';

describe('isTestEnvironment', () => {
  it('is true only for the development environment', () => {
    expect(isTestEnvironment('development')).toBe(true);
    expect(isTestEnvironment('production')).toBe(false);
    expect(isTestEnvironment(undefined)).toBe(false);
  });
});
