/**
 * @page Modifier le profil : pseudonyme, nom privé, bio, photo (majeurs uniquement). Données : POST /api/me (multipart).
 */
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { apiData, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Me } from '@/lib/types';

/** Modifier le profil : pseudonyme, nom (privé), bio et photo (majeurs uniquement). */
export default function ModifierProfilScreen() {
  const { user, setUser } = useSession();
  const [pseudo, setPseudo] = useState(user?.pseudo ?? '');
  const [name, setName] = useState(user?.name ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatar, setAvatar] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isTeen = user?.role === 'teen';

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setAvatar({ uri: a.uri, name: a.fileName ?? 'avatar.jpg', type: a.mimeType ?? 'image/jpeg' });
    }
  };

  const save = async () => {
    setError(null);
    const form = new FormData();
    form.append('pseudo', pseudo.trim());
    form.append('name', name.trim());
    form.append('bio', bio.trim());
    if (avatar) {
      if (Platform.OS === 'web') form.append('avatar', await (await fetch(avatar.uri)).blob(), avatar.name);
      else form.append('avatar', avatar as unknown as Blob);
    }
    try {
      setUser(await apiData<Me>('/me', { method: 'POST', body: form }));
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Modifier le profil" />}>
      <View className="items-center gap-2">
        <Avatar uri={avatar?.uri ?? user?.avatar_url} name={pseudo} size={88} />
        {isTeen ? (
          <Note>Les profils mineurs s’affichent sans photo.</Note>
        ) : (
          <PressableFeedback onPress={pickAvatar}>
            <Typography className="font-medium text-[14px] text-accent">Changer la photo</Typography>
          </PressableFeedback>
        )}
      </View>
      <Field label="Pseudonyme" value={pseudo} onChangeText={setPseudo} autoCapitalize="none" maxLength={30} hint="Public : classement, vidéos, commentaires." />
      <Field label="Nom" value={name} onChangeText={setName} maxLength={100} hint="Privé : jamais affiché aux autres." />
      <Field label="Bio" value={bio} onChangeText={setBio} multiline maxLength={160} className="min-h-20 py-3" />
      <FormError>{error}</FormError>
      <ActionButton isDisabled={pseudo.trim().length < 3} onPress={save}>
        Enregistrer
      </ActionButton>
    </Screen>
  );
}
