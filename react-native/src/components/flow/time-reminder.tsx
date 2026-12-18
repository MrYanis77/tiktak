import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { View } from 'react-native';

import { ActionButton } from './action-button';
import { ProgressTrack } from './bits';
import { CloseIcon, HourglassIcon } from './icons';

type TimeReminderProps = {
  used: number;
  limit: number;
  onClose?: () => void;
};

/** Rappel de temps d'écran. */
export function TimeReminder({ used, limit, onClose }: TimeReminderProps) {
  const left = Math.max(0, limit - used);
  return (
    <View className="gap-4 rounded-[18px] bg-surface p-4">
      <View className="flex-row items-center gap-2.5">
        <HourglassIcon size={18} />
        <Typography className="flex-1 font-semibold text-[15px] text-foreground">Rappel temps</Typography>
        <PressableFeedback onPress={onClose} accessibilityLabel="Fermer" className="size-8 items-center justify-center rounded-full">
          <CloseIcon size={18} color="muted" />
        </PressableFeedback>
      </View>

      <View className="gap-2.5">
        <View className="flex-row items-baseline justify-between">
          <Typography className="font-semibold text-[26px] tracking-[-0.6px] text-foreground">{`${used} min`}</Typography>
          <Typography className="text-[13px] text-muted">{`sur ${limit} · il reste ${left} min`}</Typography>
        </View>
        <ProgressTrack value={used / limit} color="foreground" />
      </View>

      <Typography className="text-[14px] leading-[20px] text-muted">Une pause aide aussi à retenir ce que tu viens d’apprendre.</Typography>
      <View className="flex-row gap-2">
        <ActionButton variant="outline" className="flex-1" compact onPress={() => router.push('/profil/parametres')}>
          Ma limite
        </ActionButton>
        <ActionButton className="flex-1" compact onPress={() => router.replace('/pause')}>
          Faire une pause
        </ActionButton>
      </View>
    </View>
  );
}
