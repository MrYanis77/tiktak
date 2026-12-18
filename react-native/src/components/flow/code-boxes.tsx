import { PressableFeedback } from 'heroui-native';
import { type ComponentRef, useRef } from 'react';
import { TextInput, View } from 'react-native';

const LENGTH = 4;

/** 4 cases de code : point plein si rempli, case suivante soulignée. */
export function CodeBoxes({ value, onPress, error }: { value: string; onPress?: () => void; error?: boolean }) {
  return (
    <PressableFeedback onPress={onPress} isDisabled={!onPress} className="flex-row gap-3">
      {Array.from({ length: LENGTH }, (_, i) => {
        const filled = i < value.length;
        const current = i === value.length;
        return (
          <View
            key={i}
            className={`h-16 flex-1 items-center justify-center rounded-[14px] border-[1.5px] bg-surface ${
              error ? 'border-danger' : current ? 'border-ink' : 'border-transparent'
            }`}>
            {filled ? <View className="size-3 rounded-full bg-foreground" /> : null}
          </View>
        );
      })}
    </PressableFeedback>
  );
}

/** Saisie d'un code à 4 chiffres : clavier numérique, chiffres masqués dans les cases. */
export function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <View>
      <CodeBoxes value={value} onPress={() => ref.current?.focus()} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, LENGTH))}
        keyboardType="number-pad"
        maxLength={LENGTH}
        secureTextEntry
        accessibilityLabel="Code à 4 chiffres"
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
    </View>
  );
}
