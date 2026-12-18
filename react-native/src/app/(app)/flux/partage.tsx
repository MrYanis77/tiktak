/**
 * @page Écran 27 · Partage par lien (copie ou menu de partage du téléphone). Données : POST /api/contents/{id}/share-link.
 */
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ChatIcon, CheckIcon, CopyIcon, DotsIcon, LinkIcon, MailIcon, type IconComponent } from '@/components/flow/icons';
import { FormError } from '@/components/flow/form-error';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';

function ShareTarget({ icon: Icon, label, onPress }: { icon: IconComponent; label: string; onPress: () => void }) {
  return (
    <PressableFeedback onPress={onPress} className="flex-1 items-center gap-2">
      <View className="size-14 items-center justify-center rounded-full bg-surface">
        <Icon size={22} />
      </View>
      <Typography className="text-[12px] text-foreground">{label}</Typography>
    </PressableFeedback>
  );
}

/** 27 · Partage par lien (menu de partage ouvert par-dessus). */
export default function PartageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [link, setLink] = useState<{ url: string; title: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<{ data: { url: string; title: string } }>(`/contents/${id}/share-link`, { method: 'POST' })
      .then((r) => setLink(r.data))
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const share = async () => {
    if (link) await Share.share({ message: `${link.title} ${link.url}`, url: link.url, title: link.title });
  };

  return (
    <View className="flex-1">
      <Screen header={<ScreenHeader back title="Partager" />}>
        <Lead>Partage un lien depuis le menu de ton téléphone.</Lead>
        <FormError>{error}</FormError>
        {link && (
          <View className="gap-2.5 rounded-[18px] bg-surface p-4">
            <Typography className="font-semibold text-[17px] leading-[23px] text-foreground">{link.title}</Typography>
            <View className="flex-row items-center gap-1.5">
              <LinkIcon size={13} color="muted" />
              <Typography numberOfLines={1} className="flex-1 text-[13px] text-muted">
                {link.url.replace(/^https?:\/\//, '')}
              </Typography>
            </View>
          </View>
        )}
        <Note>Le destinataire ouvre le lien ; l’accès reste soumis à sa classe d’âge.</Note>
        {!sheetOpen && <ActionButton onPress={() => setSheetOpen(true)}>Partager le lien</ActionButton>}
      </Screen>

      {sheetOpen && link && (
        <>
          <Pressable accessibilityLabel="Fermer le menu de partage" onPress={() => setSheetOpen(false)} className="absolute inset-0 bg-black/40" />
          <View className="absolute inset-x-0 bottom-0 gap-6 rounded-t-[24px] bg-background px-5 pb-24 pt-3">
            <View className="h-1 w-9 self-center rounded-full bg-surface-tertiary" />
            <Typography className="font-semibold text-[17px] text-foreground">Partager le lien</Typography>
            <View className="flex-row">
              <ShareTarget icon={ChatIcon} label="Messages" onPress={share} />
              <ShareTarget icon={MailIcon} label="Mail" onPress={share} />
              <ShareTarget
                icon={copied ? CheckIcon : CopyIcon}
                label={copied ? 'Copié' : 'Copier'}
                onPress={async () => {
                  await Clipboard.setStringAsync(link.url);
                  setCopied(true);
                }}
              />
              <ShareTarget icon={DotsIcon} label="Autres" onPress={share} />
            </View>
            <ActionButton variant="secondary" onPress={() => router.back()}>
              Annuler
            </ActionButton>
          </View>
        </>
      )}
    </View>
  );
}
