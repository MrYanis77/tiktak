/**
 * @page Écran 15 · Profils enfants d’un compte majeur. Données : GET /api/children.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { IconBadge, ProgressTrack } from '@/components/flow/bits';
import { ChildIcon, LockIcon, PlusIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import type { ChildProfile } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** 15 · Profils enfants */
export default function ProfilsEnfantsScreen() {
  const { data, loading, error } = useApi<ChildProfile[]>('/children');

  return (
    <Screen header={<ScreenHeader back title="Profils enfants" />}>
      <Lead>Des profils sans compte, créés et utilisés sur ton téléphone. Les enfants ne peuvent ni créer de vidéo ni écrire de message.</Lead>
      {loading && !data ? <ActivityIndicator /> : null}
      {error ? <Note>{error}</Note> : null}

      {(data ?? []).map((child) => (
        <View key={child.id} className="gap-4 rounded-[18px] bg-surface p-4">
          <View className="flex-row items-center gap-3">
            <IconBadge icon={ChildIcon} size={44} />
            <View className="flex-1">
              <Typography className="font-semibold text-[16px] text-foreground">{child.name}</Typography>
              <Typography className="text-[13px] text-muted">{`${child.age} ans · ${child.points} points`}</Typography>
            </View>
            <Typography className="text-[13px] text-muted">{`${child.used_min} / ${child.limit_min} min`}</Typography>
          </View>
          <ProgressTrack value={Math.min(1, child.used_min / Math.max(child.limit_min, 1))} color="foreground" />
          <View className="flex-row gap-2">
            <ActionButton variant="outline" compact className="flex-1" onPress={() => router.push({ pathname: '/profil/bilan-enfant', params: { id: String(child.id) } })}>
              Bilan et réglages
            </ActionButton>
            <ActionButton compact className="flex-1" onPress={() => router.push({ pathname: '/profil/ouvrir-profil-enfant', params: { id: String(child.id) } })}>
              Ouvrir
            </ActionButton>
          </View>
        </View>
      ))}

      <PressableFeedback onPress={() => router.push('/profil/creer-profil-enfant')} className="h-14 flex-row items-center justify-center gap-2 rounded-[18px] border border-dashed border-surface-tertiary">
        <PlusIcon size={16} />
        <Typography className="font-medium text-[15px] text-foreground">Ajouter un profil enfant</Typography>
      </PressableFeedback>

      <View className="flex-row items-center gap-2">
        <LockIcon size={14} color="muted" />
        <Note className="flex-1">La sortie d’un profil enfant est protégée par ton code à 4 chiffres.</Note>
      </View>
    </Screen>
  );
}
