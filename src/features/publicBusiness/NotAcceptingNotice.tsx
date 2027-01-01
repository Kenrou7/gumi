import { Linking, Text } from 'react-native';

import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

import { whatsappUrl } from './businessLinks';

/** True when book_session / join_business refused because the shop is not adding new clients. */
export function isNotAcceptingError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('member_limit_reached');
}

type Props = {
  /** Plural word for who books, already in the shop's vocabulary (e.g. "clientes"). */
  bookers: string;
  contactPhone: string;
};

/** A new client arriving by the link: says it without blaming the shop, and offers WhatsApp if it has one. */
export function NotAcceptingNotice({ bookers, contactPhone }: Props) {
  const whatsapp = whatsappUrl(contactPhone);
  return (
    <Card>
      <Text accessibilityRole="alert" className="font-body text-body text-ink">
        {`Este comercio no está sumando ${bookers} nuevos por ahora.`}
      </Text>
      {whatsapp ? (
        <Button
          label="Escribir por WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          onPress={() => void Linking.openURL(whatsapp)}
        />
      ) : null}
    </Card>
  );
}
