import { useMemo } from 'react';
import { View } from 'react-native';

import { darkRuns, qrMatrix, QUIET_ZONE } from './qr';

type Props = { value: string; size?: number; label: string };

/** The QR drawn with plain views (no SVG dependency), black on white so any scanner reads it. */
export function QrCode({ value, size = 220, label }: Props) {
  const { runs, modules } = useMemo(() => {
    const matrix = qrMatrix(value);
    return { runs: darkRuns(matrix), modules: matrix.length + QUIET_ZONE * 2 };
  }, [value]);
  const unit = size / modules;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="self-center rounded-card border-2 border-hairline bg-white"
      style={{ width: size, height: size, overflow: 'hidden' }}
    >
      {runs.map((run) => (
        <View
          key={`${run.row}-${run.col}`}
          className="absolute bg-black"
          style={{
            left: (run.col + QUIET_ZONE) * unit,
            top: (run.row + QUIET_ZONE) * unit,
            width: run.length * unit,
            height: unit,
          }}
        />
      ))}
    </View>
  );
}
