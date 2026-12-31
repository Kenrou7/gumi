import { contactActions } from './contactLinks';

describe('contactActions', () => {
  it('offers call, WhatsApp and mail when there is everything', () => {
    expect(contactActions({ phone: '+54 9 11 5555-1234', email: 'ana@mail.com' })).toEqual([
      { key: 'call', label: 'Llamar', url: 'tel:+5491155551234' },
      { key: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/5491155551234' },
      { key: 'email', label: 'Enviar mail', url: 'mailto:ana@mail.com' },
    ]);
  });

  it('skips WhatsApp when the phone is not an Argentine mobile', () => {
    const keys = contactActions({ phone: '+1 555 0100', email: null }).map((a) => a.key);
    expect(keys).toEqual(['call']);
  });

  it('offers nothing without data', () => {
    expect(contactActions({ phone: null, email: null })).toEqual([]);
  });
});
