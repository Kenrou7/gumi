import { normalizeWhatsapp, whatsappLink } from '../payment/paymentLogic';
import type { StudentContact } from './teacherApi';

export type ContactAction = { key: 'call' | 'whatsapp' | 'email'; label: string; url: string };

/** The links a teacher can use to reach a student; only the ones the stored data supports. */
export function contactActions(contact: StudentContact): ContactAction[] {
  const actions: ContactAction[] = [];
  if (contact.phone) {
    const digits = contact.phone.replace(/[^\d+]/g, '');
    actions.push({ key: 'call', label: 'Llamar', url: `tel:${digits}` });
    const mobile = normalizeWhatsapp(contact.phone);
    if (mobile) actions.push({ key: 'whatsapp', label: 'WhatsApp', url: whatsappLink(mobile) });
  }
  if (contact.email) {
    actions.push({ key: 'email', label: 'Enviar mail', url: `mailto:${contact.email}` });
  }
  return actions;
}
