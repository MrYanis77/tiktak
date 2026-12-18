/**
 * Brouillon d'inscription partagé par les écrans 02 → 03 → (25) → 04.
 * Gardé en mémoire uniquement (jamais écrit sur le téléphone : il contient le mot de passe).
 */
export type RegistrationDraft = {
  email: string;
  password: string;
  pseudo: string;
  birthdate: string; // AAAA-MM-JJ
  age: number | null;
  parentEmail: string;
  /** Case « J'accepte les conditions et la politique de confidentialité » cochée (étape 1). */
  acceptTerms: boolean;
  /** Erreurs renvoyées à l'envoi final pour les champs de l'étape 1 (e-mail, pseudonyme…), réaffichées sous ces champs. */
  fieldErrors?: Partial<Record<'email' | 'password' | 'pseudo', string>>;
};

export const draft: RegistrationDraft = { email: '', password: '', pseudo: '', birthdate: '', age: null, parentEmail: '', acceptTerms: false };

export function resetDraft() {
  Object.assign(draft, { email: '', password: '', pseudo: '', birthdate: '', age: null, parentEmail: '', acceptTerms: false, fieldErrors: undefined });
}
