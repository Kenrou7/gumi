import { classifyResendStatus, RESEND_PROBE_BODY } from './resendCheck';

describe('classifyResendStatus', () => {
  it('takes the validation error of an empty mail as proof that the key authenticates', () => {
    expect(classifyResendStatus(422)).toBe('valid');
  });

  it.each([401, 403])('says the key is rejected on %i', (status) => {
    expect(classifyResendStatus(status)).toBe('rejected');
  });

  it.each([200, 429, 500, 502])('proves nothing on %i', (status) => {
    expect(classifyResendStatus(status)).toBe('unexpected');
  });

  it('probes with a body that can never send a mail', () => {
    expect(JSON.parse(RESEND_PROBE_BODY)).toEqual({});
  });
});
