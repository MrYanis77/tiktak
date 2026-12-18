import { PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

/** Interrupteur : piste bleue si actif, grise sinon ; pastille blanche qui change de côté. */
export function Toggle({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  accessibilityLabel?: string;
}) {
  return (
    <PressableFeedback
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      className={`h-[28px] w-[46px] justify-center rounded-full px-[3px] ${value ? 'items-end bg-accent' : 'items-start bg-surface-tertiary'}`}>
      <View className="size-[22px] rounded-full bg-white shadow-sm" />
    </PressableFeedback>
  );
}
