import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { IconButton } from '@/ui/IconButton';

import { geocodeAddress } from './locationApi';
import { locationStatus, type Coordinates, type LocationCandidate } from './locationLogic';

type Props = {
  address: string;
  location: Coordinates | null;
  onChange: (location: Coordinates | null) => void;
};

/**
 * Under the address: finds the point for it (Nominatim) and lets the teacher confirm it. The point
 * is saved with the form; an unconfirmed address just has no location (no distance for students).
 */
export function LocationField({ address, location, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState<LocationCandidate | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const status = locationStatus(address, location);

  if (status === 'no-address') return null;

  async function search() {
    setBusy(true);
    setMessage(null);
    try {
      const found = await geocodeAddress(getSupabase(), address.trim());
      setCandidate(found);
      if (!found) setMessage('No encontramos esa dirección. Probá sumando la ciudad o la altura.');
    } catch (error) {
      console.error('No se pudo buscar la ubicación', error);
      setMessage('No pudimos buscar la ubicación. Probá de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!candidate) return;
    onChange({ latitude: candidate.latitude, longitude: candidate.longitude });
    setCandidate(null);
  }

  if (candidate) {
    return (
      <View className="gap-2 self-stretch">
        <Text className="font-bodyStrong text-body text-ink">Ubicación encontrada</Text>
        <Text className="font-body text-body text-inkSoft">{candidate.label}</Text>
        <View className="flex-row items-center gap-2">
          <Text className="shrink font-body text-caption text-inkSoft">¿Es la de tu comercio?</Text>
          <IconButton icon="checkmark" label="Confirmar ubicación" onPress={confirm} />
          <IconButton icon="close" label="Descartar ubicación" onPress={() => setCandidate(null)} />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-1 self-stretch">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="shrink font-body text-caption text-inkSoft">
          {status === 'confirmed'
            ? 'Ubicación confirmada.'
            : 'Sin ubicación: confirmala para mostrar la distancia a tus alumnos.'}
        </Text>
        <IconButton
          icon="locate"
          label={status === 'confirmed' ? 'Buscar la ubicación de nuevo' : 'Buscar ubicación'}
          disabled={busy}
          onPress={() => void search()}
        />
      </View>
      {message ? <Text className="font-body text-caption text-ink">{message}</Text> : null}
    </View>
  );
}
