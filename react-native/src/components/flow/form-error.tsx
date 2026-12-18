import { Typography } from 'heroui-native';

/** Message d'erreur sous un formulaire (erreur réseau ou de validation). */
export function FormError({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <Typography accessibilityRole="alert" className="text-[14px] leading-[20px] text-danger">
      {children}
    </Typography>
  );
}
