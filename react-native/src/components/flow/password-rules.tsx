import { Typography } from 'heroui-native';
import { View } from 'react-native';

import { CheckCircleIcon, CrossCircleIcon } from './icons';

import { PASSWORD_RULES } from '@/lib/types';

/** Liste des règles du mot de passe, cochées en direct pendant la saisie. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <View className="gap-1.5" accessibilityRole="summary" accessibilityLabel="Règles du mot de passe">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(password);
        return (
          <View key={rule.label} className="flex-row items-center gap-2" accessibilityLabel={`${rule.label} : ${ok ? 'respecté' : 'manquant'}`}>
            {ok ? <CheckCircleIcon size={15} solid color="success" /> : <CrossCircleIcon size={15} color="muted" />}
            <Typography className={`text-[13px] leading-[18px] ${ok ? 'text-success' : 'text-muted'}`}>{rule.label}</Typography>
          </View>
        );
      })}
    </View>
  );
}
