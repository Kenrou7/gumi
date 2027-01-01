import { useId, useState } from 'react';
import { Text, View, type TextInputKeyPressEvent } from 'react-native';

import { TextField } from '@/ui/TextField';

import { AddressMapPreview } from './AddressMapPreview';
import { nextActiveIndex } from './addressSearchLogic';
import { AddressSuggestions, optionId } from './AddressSuggestions';
import { locationAfterAddressEdit, locationStatus, type LocationCandidate } from './locationLogic';
import { useAddressSearch } from './useAddressSearch';
import type { BusinessProfileErrors, BusinessProfileInput } from './validation';

type Props = {
  value: BusinessProfileInput;
  onChange: (value: BusinessProfileInput) => void;
  errors: BusinessProfileErrors;
};

/**
 * The one address field (crear comercio and Datos del comercio): a combobox whose suggestions drop
 * down under the input while typing. Editing the text by hand drops the confirmed point; picking a
 * suggestion fills in both. Arrows move through the list, Enter picks, Escape or leaving closes it.
 */
export function AddressField({ value, onChange, errors }: Props) {
  const listId = useId();
  // The address just filled in from a suggestion: no need to search for it again.
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const search = useAddressSearch(value.address, value.location, picked);
  const phase = open ? search.phase : 'idle';
  const status = locationStatus(value.address, value.location);

  function pick(candidate: LocationCandidate) {
    setPicked(candidate.label);
    setOpen(false);
    setActiveIndex(-1);
    onChange({
      ...value,
      address: candidate.label,
      location: { latitude: candidate.latitude, longitude: candidate.longitude },
    });
  }

  function edit(address: string) {
    setOpen(true);
    setActiveIndex(-1);
    onChange({
      ...value,
      address,
      location: locationAfterAddressEdit(value.address, address, value.location),
    });
  }

  function onKeyPress(event: TextInputKeyPressEvent) {
    const { key } = event.nativeEvent;
    if (key === 'Escape' && phase !== 'idle') {
      event.preventDefault();
      setOpen(false);
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && search.phase === 'results') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(nextActiveIndex(activeIndex, key, search.suggestions.length));
    } else if (key === 'Enter' && phase === 'results' && search.suggestions[activeIndex]) {
      // Keeps react-native-web from also submitting (and blurring) the field.
      event.preventDefault();
      pick(search.suggestions[activeIndex]);
    }
  }

  const highlighted = phase === 'results' && activeIndex >= 0;
  // ARIA combobox wiring; react-native-web passes these through to the DOM input.
  const comboboxAria = {
    'aria-autocomplete': 'list',
    'aria-controls': phase === 'results' ? listId : undefined,
    'aria-activedescendant': highlighted ? optionId(listId, activeIndex) : undefined,
  } as object;

  return (
    <View className="z-10 gap-1 self-stretch">
      <TextField
        label="Dirección"
        clearLabel="Borrar dirección"
        hint="Opcional."
        value={value.address}
        onChangeText={edit}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyPress={onKeyPress}
        error={errors.address}
        autoComplete="street-address"
        role="combobox"
        aria-expanded={phase !== 'idle'}
        {...comboboxAria}
        belowInput={
          <AddressSuggestions
            listId={listId}
            phase={phase}
            suggestions={search.suggestions}
            activeIndex={activeIndex}
            onPick={pick}
          />
        }
      />
      {status === 'no-address' ? null : (
        <Text className="font-body text-caption text-inkSoft">
          {status === 'confirmed'
            ? 'Ubicación confirmada.'
            : 'Sin ubicación: elegí una sugerencia para ver el mapa y mostrar la distancia.'}
        </Text>
      )}
      {value.location && status === 'confirmed' ? (
        <AddressMapPreview location={value.location} />
      ) : null}
    </View>
  );
}
