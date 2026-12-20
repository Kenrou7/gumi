import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { colors, radii, typeScale } from '@/design/tokens';
import { AddToCalendar } from '@/features/calendar/AddToCalendar';
import { bookedClassToEvent } from '@/features/calendar/calendarEvent';
import { LegalConsent } from '@/features/legal/LegalConsent';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { STATUS_APPEARANCE, type BookingStatus } from '@/ui/status';
import { StatusChip } from '@/ui/StatusChip';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Swatches() {
  return (
    <View className="flex-row flex-wrap gap-3">
      {Object.entries(colors).map(([name, hex]) => (
        <View key={name} className="w-swatch gap-1">
          <View
            className="h-12 border-2 border-hairline"
            style={{ backgroundColor: hex, borderRadius: radii.input }}
          />
          <Text className="font-bodyStrong text-caption text-ink">{name}</Text>
          <Text className="font-body text-caption text-inkSoft">{hex}</Text>
        </View>
      ))}
    </View>
  );
}

const SAMPLE_EVENT = bookedClassToEvent({
  bookingId: 'galeria-1',
  className: 'Alfarería',
  businessName: 'Estudio Sol',
  businessAddress: 'Av. Montes de Oca 900, Barracas',
  start: new Date('2026-12-15T19:00:00-03:00'),
  end: new Date('2026-12-15T20:00:00-03:00'),
});

const TYPE_SAMPLES: { name: keyof typeof typeScale; className: string }[] = [
  { name: 'display', className: 'font-display text-display' },
  { name: 'headline', className: 'font-display text-headline' },
  { name: 'title', className: 'font-heading text-title' },
  { name: 'lead', className: 'font-body text-lead' },
  { name: 'body', className: 'font-body text-body' },
  { name: 'small', className: 'font-body text-small' },
  { name: 'caption', className: 'font-body text-caption' },
];

function ConsentStates() {
  const [accepted, setAccepted] = useState(false);
  return (
    <>
      <LegalConsent checked={accepted} onChange={setAccepted} />
      <LegalConsent checked onChange={() => undefined} />
      <LegalConsent
        checked={false}
        onChange={() => undefined}
        error="Para seguir tenés que aceptar los textos."
      />
    </>
  );
}

export function ComponentGallery() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const emailError = email && !email.includes('@') ? 'Falta la @ en el email.' : undefined;

  return (
    <Screen>
      <ScreenHeader
        title="Componentes"
        subtitle="Vista solo para desarrollo."
        action={<Button label="Probar toast" variant="secondary" onPress={() => toast('Hola!')} />}
      />

      <Section title="Colores">
        <Swatches />
      </Section>

      <Section title="Tipografía">
        {TYPE_SAMPLES.map(({ name, className }) => (
          <Text key={name} className={`text-ink ${className}`}>
            {name}: Alfarería en torno, martes 19 h
          </Text>
        ))}
      </Section>

      <Section title="Botones">
        <View className="flex-row flex-wrap gap-3">
          <Button label="Reservar" onPress={() => toast('Reservaste tu lugar.', 'success')} />
          <Button label="Ver horarios" variant="secondary" onPress={() => {}} />
          <Button label="Cancelar turno" variant="ghost" onPress={() => {}} />
        </View>
        <View className="flex-row flex-wrap gap-3">
          <Button label="Reservando" loading onPress={() => {}} />
          <Button label="Sin cupo" disabled onPress={() => {}} />
        </View>
        <Button label="Confirmar reserva" block onPress={() => {}} />
      </Section>

      <Section title="Campos">
        <TextField
          label="Email"
          placeholder="vos@ejemplo.com"
          hint="Te mandamos un link para entrar."
          value={email}
          onChangeText={setEmail}
          error={emailError}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField label="Nombre" error="Contanos cómo te llamás." />
      </Section>

      <Section title="Aceptación de términos">
        <ConsentStates />
      </Section>

      <Section title="Estados">
        <View className="flex-row flex-wrap gap-2">
          {(Object.keys(STATUS_APPEARANCE) as BookingStatus[]).map((status) => (
            <StatusChip key={status} status={status} />
          ))}
        </View>
      </Section>

      <Section title="Tarjetas">
        <Card tone="highlight">
          <StatusChip status="confirmed" />
          <Text className="font-heading text-title text-ink">Alfarería en torno, martes 19 h</Text>
          <Text className="font-body text-body text-inkSoft">Quedan 3 lugares de 12.</Text>
          <AddToCalendar event={SAMPLE_EVENT} />
          <Button label="Cancelar turno" variant="ghost" onPress={() => {}} />
        </Card>
        <Card>
          <StatusChip status="waitlist" />
          <Text className="font-heading text-title text-ink">Alfarería, jueves 8 h</Text>
          <Text className="font-body text-body text-inkSoft">Sos la 2.ª en la lista.</Text>
        </Card>
      </Section>

      <Section title="Toasts">
        <View className="flex-row flex-wrap gap-3">
          <Button
            label="Éxito"
            variant="secondary"
            onPress={() => toast('Reservaste tu lugar.', 'success')}
          />
          <Button
            label="Error"
            variant="secondary"
            onPress={() => toast('No quedan lugares en esta clase.', 'error')}
          />
          <Button
            label="Info"
            variant="secondary"
            onPress={() => toast('Te avisamos si se libera un lugar.')}
          />
        </View>
      </Section>

      <Section title="Estado vacío">
        <Card>
          <EmptyState
            title="No tenés turnos reservados"
            body="Elegí una clase y reservá tu lugar."
            action={{ label: 'Ver clases', onPress: () => {} }}
          />
        </Card>
      </Section>
    </Screen>
  );
}
