/**
 * @page Écran 16 · Pause : limite quotidienne de temps atteinte, les onglets sont désactivés jusqu’au lendemain.
 */
import { Typography } from 'heroui-native';
import { View } from 'react-native';

import { ProgressTrack } from '@/components/flow/bits';
import { MoonIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';

/** 16 · Pause · Tous profils (limite quotidienne atteinte : onglets désactivés) */
export default function PauseScreen() {
  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={MoonIcon} title="La pause du jour">
        Tu as fait le plein de découvertes. Prends le temps de laisser les idées se poser.
      </Hero>

      <View className="gap-2.5 rounded-[18px] bg-surface p-4">
        <View className="flex-row justify-between">
          <Typography className="text-[14px] text-muted">Limite du jour atteinte</Typography>
          <Typography className="font-medium text-[14px] text-foreground">45 / 45 min</Typography>
        </View>
        <ProgressTrack value={1} color="foreground" />
      </View>

      <Note className="text-center">La pause s’applique aux profils majeur, mineur et enfant. À demain pour un nouveau déclic.</Note>
    </Screen>
  );
}
