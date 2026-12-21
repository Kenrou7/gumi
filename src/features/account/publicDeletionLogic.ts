import type { AccessState } from '@/features/auth/accessState';

import type { DeletionSource } from './accountApi';

/** The two public buttons (Disp. 954/2025). Both end in the same flow: delete the account. */
export type PublicDeletionKind = Exclude<DeletionSource, 'perfil'>;

export const PUBLIC_DELETION_PATHS: Record<PublicDeletionKind, '/baja' | '/arrepentimiento'> = {
  baja: '/baja',
  arrepentimiento: '/arrepentimiento',
};

export const PUBLIC_DELETION_LINKS: { kind: PublicDeletionKind; label: string }[] = [
  { kind: 'baja', label: 'Botón de baja' },
  { kind: 'arrepentimiento', label: 'Botón de arrepentimiento' },
];

export function publicDeletionCopy(kind: PublicDeletionKind): { title: string; intro: string } {
  if (kind === 'arrepentimiento') {
    return {
      title: 'Botón de arrepentimiento',
      intro:
        'Podés arrepentirte de tu alta en Gumi sin costo y sin dar explicaciones. Gumi no te cobró nada, así que no hay pagos que devolver: el arrepentimiento elimina tu cuenta.',
    };
  }
  return {
    title: 'Botón de baja',
    intro: 'Dá de baja tu cuenta de Gumi sin costo, cuando quieras.',
  };
}

/** Same text whether the mail has an account or not: the screen must not reveal who is registered. */
export function codeSentMessage(email: string): string {
  return `Si hay una cuenta con ${email.trim()}, le mandamos un código de 6 dígitos. Escribilo acá.`;
}

/** Signed in (by the code or from before): the account is known, so the next step is confirming. */
export function hasAccountSession(access: AccessState): boolean {
  return (
    access.status === 'ready' ||
    access.status === 'needsOnboarding' ||
    access.status === 'deactivated'
  );
}
