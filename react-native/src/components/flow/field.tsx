import { cn, Description, Input, Label, PressableFeedback, TextField, Typography } from 'heroui-native';
import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';

import { EyeCrossedIcon, EyeIcon } from './icons';

type FieldProps = ComponentProps<typeof Input> & {
  label: string;
  /** Texte d'aide sous le champ. */
  hint?: string;
  /** Message d'erreur affiché sous le champ (bordure rouge). */
  error?: string | null;
};

/**
 * Champ de saisie : libellé + saisie 50 px sur fond gris clair.
 * Avec `secureTextEntry`, un bouton « œil » permet d'afficher ou masquer le mot de passe.
 * Sur une carte déjà grise, passer `className="bg-background"` : la zone de saisie reste visible.
 */
export function Field({ label, hint, error, className, secureTextEntry, ...inputProps }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = !!secureTextEntry;

  return (
    <TextField className="gap-2" isInvalid={!!error}>
      <Label className="px-0">
        <Label.Text className="font-medium text-[13px] leading-[18px] text-foreground">{label}</Label.Text>
      </Label>
      <View className="justify-center">
        <Input
          placeholderTextColorClassName="accent-field-placeholder"
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={isPassword && !visible}
          className={cn(
            'min-h-[50px] rounded-[14px] border border-transparent bg-surface px-4 text-[15px] text-foreground shadow-none',
            isPassword && 'pr-12',
            error && 'border-danger',
            className,
          )}
          {...inputProps}
        />
        {isPassword ? (
          <PressableFeedback
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            hitSlop={8}
            className="absolute right-1.5 size-10 items-center justify-center rounded-full">
            {visible ? <EyeCrossedIcon size={19} color="muted" /> : <EyeIcon size={19} color="muted" />}
          </PressableFeedback>
        ) : null}
      </View>
      {error ? (
        <Typography accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-[13px] leading-[18px] text-danger">
          {error}
        </Typography>
      ) : hint ? (
        <Description className="px-0 text-[13px] leading-[18px] text-muted">{hint}</Description>
      ) : null}
    </TextField>
  );
}
