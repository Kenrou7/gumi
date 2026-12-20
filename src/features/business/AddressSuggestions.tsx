import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useMotion } from '@/design/MotionProvider';
import { useColors } from '@/design/ThemeProvider';

import type { SearchPhase } from './addressSearchLogic';
import type { LocationCandidate } from './locationLogic';

type Props = {
  listId: string;
  phase: SearchPhase;
  suggestions: LocationCandidate[];
  activeIndex: number;
  onPick: (candidate: LocationCandidate) => void;
};

const NOT_FOUND = 'No encontramos esa dirección. Probá sumando el barrio o la ciudad.';
const LOOKUP_FAILED = 'No pudimos buscar sugerencias. Probá de nuevo en un rato.';

export function optionId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

// On web, pressing inside the list must not take the focus off the input: that blur would close
// the list before the press lands. react-native-web forwards onMouseDown to the DOM.
const keepInputFocus = {
  onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
} as object;

// "listbox" is missing from React Native's Role type, but react-native-web renders it as is.
const listboxRole = { role: 'listbox' } as object;

/**
 * The dropdown pinned under the address input: floats over the rest of the form (absolute, on top)
 * instead of pushing it down. Shows the search going on, the matches or why there are none.
 */
export function AddressSuggestions({ listId, phase, suggestions, activeIndex, onPick }: Props) {
  if (phase === 'idle') return null;
  return (
    <View
      className="absolute inset-x-0 z-10 mt-1 overflow-hidden rounded-input border-2 border-outline bg-surface"
      style={{ top: '100%' }}
      {...keepInputFocus}
    >
      {phase === 'results' ? (
        <View nativeID={listId} accessibilityLabel="Sugerencias de dirección" {...listboxRole}>
          {suggestions.map((candidate, index) => (
            <SuggestionRow
              key={`${candidate.label}-${candidate.latitude}-${candidate.longitude}`}
              id={optionId(listId, index)}
              candidate={candidate}
              active={index === activeIndex}
              last={index === suggestions.length - 1}
              onPick={onPick}
            />
          ))}
        </View>
      ) : (
        <StatusRow phase={phase} />
      )}
    </View>
  );
}

type RowProps = {
  id: string;
  candidate: LocationCandidate;
  active: boolean;
  last: boolean;
  onPick: (candidate: LocationCandidate) => void;
};

/** The highlighted row changes its pin too (filled), so the highlight is not only a color. */
function SuggestionRow({ id, candidate, active, last, onPick }: RowProps) {
  const colors = useColors();
  return (
    <Pressable
      nativeID={id}
      role="option"
      accessibilityLabel={`Usar la dirección ${candidate.label}`}
      accessibilityState={{ selected: active }}
      aria-selected={active}
      onPress={() => onPick(candidate)}
      className={`min-h-touch flex-row items-center gap-3 px-4 py-2 ${active ? 'bg-sunken' : ''} ${last ? '' : 'border-b border-hairline'}`}
    >
      <Ionicons
        name={active ? 'location' : 'location-outline'}
        size={20}
        color={active ? colors.raspberry : colors.inkSoft}
      />
      <Text className="shrink font-body text-body text-ink">{candidate.label}</Text>
    </Pressable>
  );
}

function StatusRow({ phase }: { phase: Exclude<SearchPhase, 'idle' | 'results'> }) {
  const colors = useColors();
  const { reduced } = useMotion();
  return (
    <View
      accessibilityLiveRegion="polite"
      className="min-h-touch flex-row items-center gap-3 px-4 py-2"
    >
      {phase === 'loading' ? (
        <ActivityIndicator size="small" color={colors.raspberry} animating={!reduced} />
      ) : (
        <Ionicons name="search-outline" size={20} color={colors.inkSoft} />
      )}
      <Text className="shrink font-body text-small text-ink">
        {phase === 'loading'
          ? 'Buscando direcciones…'
          : phase === 'empty'
            ? NOT_FOUND
            : LOOKUP_FAILED}
      </Text>
    </View>
  );
}
