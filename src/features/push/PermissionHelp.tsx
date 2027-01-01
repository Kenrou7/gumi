import { Text, View } from 'react-native';

import { devicePlatform, permissionSteps } from './pushLogic';

function currentPlatform() {
  return devicePlatform(typeof navigator === 'undefined' ? '' : navigator.userAgent);
}

/** Why push is not on and how to fix it, from the site's permission down to the system's. */
export function PermissionHelp({ problem }: { problem: string }) {
  const steps = permissionSteps(currentPlatform());
  return (
    <View accessibilityRole="alert" className="gap-2">
      <Text className="font-body text-body text-ink">{problem}</Text>
      <Text className="font-body text-caption text-inkSoft">Para activarlos:</Text>
      {steps.map((step, index) => (
        <Text key={step} className="font-body text-caption text-inkSoft">
          {`${index + 1}. ${step}`}
        </Text>
      ))}
      <Text className="font-body text-caption text-inkSoft">
        Después volvé acá y probá activarlos de nuevo.
      </Text>
    </View>
  );
}
