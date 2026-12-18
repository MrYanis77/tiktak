import { PressableFeedback, Typography } from 'heroui-native';
import { View } from 'react-native';

import { MinusIcon, PlusIcon, WarningIcon } from './icons';
import { useColor, type ColorName } from './tokens';

type Level = { label: string; color: ColorName; message: string };

/**
 * Appréciation du quota quotidien de vidéos, avec un message de prévention.
 * Seuils plus bas pour les mineurs (13–17 ans).
 */
export function quotaLevel(quota: number, teen: boolean): Level {
  const [ok, high, veryHigh] = teen ? [8, 15, 22] : [10, 20, 35];
  if (quota <= ok) {
    return { label: 'Équilibré', color: 'success', message: 'Un rythme sain : quelques découvertes par jour, le temps de les retenir.' };
  }
  if (quota <= high) {
    return { label: 'Soutenu', color: 'accent', message: 'Pense à faire des pauses entre les vidéos et à garder du temps pour d’autres activités.' };
  }
  if (quota <= veryHigh) {
    return {
      label: 'Élevé',
      color: 'warning',
      message: teen
        ? 'Enchaîner beaucoup de vidéos fatigue l’attention et peut gêner ton sommeil. Essaie de redescendre petit à petit.'
        : 'Enchaîner beaucoup de vidéos fatigue l’attention et le sommeil. Essaie de réduire petit à petit.',
    };
  }
  return {
    label: 'Excessif',
    color: 'danger',
    message: teen
      ? 'Ce quota dépasse largement ce qui est conseillé à ton âge. Si tu as du mal à décrocher, parles-en à un adulte de confiance ou appelle le 3018 (gratuit et anonyme).'
      : 'Ce quota dépasse largement les recommandations. Si tu as du mal à décrocher des écrans, parles-en à un proche ou à un professionnel de santé.',
  };
}

const step = (quota: number) => (quota < 10 ? 1 : 5);

/** Jauge du quota de vidéos par jour : vidéos vues, réglage −/+ et message de prévention. */
export function VideoQuota({
  quota,
  max,
  seenToday,
  teen,
  onChange,
}: {
  quota: number;
  max: number;
  seenToday: number;
  teen: boolean;
  onChange: (quota: number) => void;
}) {
  const level = quotaLevel(quota, teen);
  const color = useColor(level.color);
  const decrease = () => onChange(Math.max(3, quota - step(quota - 1)));
  const increase = () => onChange(Math.min(max, quota + step(quota)));

  return (
    <View className="gap-3 rounded-[18px] bg-surface p-4">
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-0.5">
          <Typography className="font-semibold text-[15px] text-foreground">Quota de vidéos par jour</Typography>
          <Typography className="text-[13px] text-muted">{`Aujourd’hui : ${Math.min(seenToday, quota)} / ${quota} vidéos`}</Typography>
        </View>
        <View className="flex-row items-center gap-1">
          <PressableFeedback
            accessibilityRole="button"
            accessibilityLabel="Réduire le quota"
            isDisabled={quota <= 3}
            onPress={decrease}
            className="size-10 items-center justify-center rounded-full bg-background">
            <MinusIcon size={16} />
          </PressableFeedback>
          <Typography accessibilityLiveRegion="polite" accessibilityLabel={`${quota} vidéos par jour`} className="w-9 text-center font-semibold text-[17px] text-foreground">
            {String(quota)}
          </Typography>
          <PressableFeedback
            accessibilityRole="button"
            accessibilityLabel="Augmenter le quota"
            isDisabled={quota >= max}
            onPress={increase}
            className="size-10 items-center justify-center rounded-full bg-background">
            <PlusIcon size={16} />
          </PressableFeedback>
        </View>
      </View>

      {/* Jauge : remplissage = part du maximum autorisé, couleur = appréciation. */}
      <View className="gap-1.5" accessibilityLabel={`Niveau du quota : ${level.label}`}>
        <View className="h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
          <View className="h-2 rounded-full" style={{ width: `${Math.max(4, (quota / max) * 100)}%`, backgroundColor: color }} />
        </View>
        <View className="flex-row items-center justify-between">
          <Typography className="font-semibold text-[12px]" style={{ color }}>
            {level.label}
          </Typography>
          <Typography className="text-[12px] text-muted">{`max. ${max}`}</Typography>
        </View>
      </View>

      {quota >= max ? (
        <Typography accessibilityLiveRegion="polite" className="text-[13px] leading-[18px] text-danger">
          {`Maximum atteint : ${max} vidéos par jour ${teen ? 'pour un compte mineur' : ''}. Le quota ne peut pas aller plus haut.`}
        </Typography>
      ) : null}
      {seenToday >= quota ? (
        <Typography className="text-[13px] leading-[18px] text-foreground">{'Quota du jour atteint : ton Flux est terminé jusqu’à demain. Les vidéos déjà vues restent dans ton historique.'}</Typography>
      ) : null}

      <View className="flex-row gap-2">
        {level.color === 'warning' || level.color === 'danger' ? <WarningIcon size={16} color={level.color} /> : null}
        <Typography accessibilityLiveRegion="polite" className="flex-1 text-[13px] leading-[19px] text-muted">
          {level.message}
        </Typography>
      </View>
    </View>
  );
}
