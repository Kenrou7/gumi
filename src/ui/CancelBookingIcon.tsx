import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

/** Calendar with a cross. Its own file so the big Material Community glyph list loads on demand. */
export function CancelBookingIcon({ color }: { color: string }) {
  return <MaterialCommunityIcons name="calendar-remove" size={24} color={color} />;
}
