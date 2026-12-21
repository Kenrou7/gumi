import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { homePathFor } from '@/features/auth/accessState';
import { sendExistingAccountCode, verifyLoginCode } from '@/features/auth/authApi';
import { useAuth, useSessionIdentity } from '@/features/auth/AuthProvider';
import { codeErrorMessage } from '@/features/auth/codeErrors';
import { isCompleteCode, isValidEmail, normalizeCode } from '@/features/auth/validation';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { TextLink } from '@/ui/TextLink';

import { deleteAccount, type DeletionReceipt } from './accountApi';
import {
  DELETE_CONFIRMATION,
  deleteAccountErrorMessage,
  deletionReceiptMessage,
  deletionWarning,
} from './accountLogic';
import {
  codeSentMessage,
  hasAccountSession,
  publicDeletionCopy,
  type PublicDeletionKind,
} from './publicDeletionLogic';
import { TeacherBlocked } from './TeacherBlocked';
import { useTeacherBlocked } from './useTeacherBlocked';

const CODE_FALLBACK = 'No pudimos verificar el código. Probá de nuevo.';

/** Email → 6-digit code. Once the code checks out there is a session and the screen moves on. */
function IdentityStep() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (caught) {
      console.error('Botón de baja: falló el código', caught);
      setError(codeErrorMessage(caught, CODE_FALLBACK));
    } finally {
      setBusy(false);
    }
  }

  const requestCode = () =>
    run(async () => {
      if (!isValidEmail(email)) {
        setError('Revisá el email: parece que falta algo.');
        return;
      }
      await sendExistingAccountCode(getSupabase(), email);
      setCode('');
      setSent(true);
    });

  const confirmCode = () => run(() => verifyLoginCode(getSupabase(), email, code));

  if (!sent) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">
          Para confirmar que sos vos, te mandamos un código al mail de tu cuenta.
        </Text>
        <TextField
          label="Email de tu cuenta"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={requestCode}
          error={error}
        />
        <Button label="Enviarme el código" block loading={busy} onPress={requestCode} />
      </Card>
    );
  }
  return (
    <Card>
      <Text className="font-body text-body text-ink">{codeSentMessage(email)}</Text>
      <TextField
        label="Código"
        value={code}
        onChangeText={(text) => setCode(normalizeCode(text))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={12}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={confirmCode}
        error={error}
      />
      <Button
        label="Continuar"
        block
        loading={busy}
        disabled={!isCompleteCode(code)}
        onPress={confirmCode}
      />
      <Button
        label="Cambiar email"
        variant="ghost"
        block
        disabled={busy}
        onPress={() => {
          setError(undefined);
          setSent(false);
        }}
      />
    </Card>
  );
}

/** The account is known: spell out what happens and delete it. */
function ConfirmStep({
  kind,
  onDeleted,
}: {
  kind: PublicDeletionKind;
  onDeleted: (receipt: DeletionReceipt) => void;
}) {
  const { access, refresh } = useAuth();
  const { email } = useSessionIdentity();
  const isTeacher = access.status === 'ready' && access.role === 'profe';
  const blocked = useTeacherBlocked(isTeacher);
  const [upcoming, setUpcoming] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const home = homePathFor(access) ?? '/';

  useEffect(() => {
    if (access.status !== 'ready') return;
    loadMyBusinesses(getSupabase())
      .then((rows) => setUpcoming(rows.reduce((sum, row) => sum + row.upcomingBookings, 0)))
      .catch((cause: unknown) => console.error('No se pudieron contar las reservas', cause));
  }, [access.status]);

  async function confirm() {
    setBusy(true);
    setError(undefined);
    let receipt: DeletionReceipt;
    try {
      receipt = await deleteAccount(getSupabase(), DELETE_CONFIRMATION, kind);
    } catch (cause) {
      console.error('Botón de baja: no se pudo eliminar la cuenta', cause);
      setError(deleteAccountErrorMessage(cause));
      setBusy(false);
      return;
    }
    // The user no longer exists: only the local session is left to clear. This page is public,
    // so signing out doesn't move the person away from the ticket.
    const { error: signOutError } = await getSupabase().auth.signOut({ scope: 'local' });
    if (signOutError) console.error('No se pudo limpiar la sesión local', signOutError);
    onDeleted(receipt);
    await refresh().catch(() => undefined);
  }

  return (
    <Card>
      <Text className="font-body text-body text-ink">
        Vas a eliminar la cuenta <Text className="font-bodyBold">{email}</Text>.
      </Text>
      {blocked ? (
        <TeacherBlocked action="eliminar" />
      ) : (
        <>
          <Text className="font-body text-body text-ink">{deletionWarning(upcoming)}</Text>
          {error ? (
            <Text accessibilityRole="alert" className="font-body text-body text-danger">
              {error}
            </Text>
          ) : null}
          <Button
            label="Sí, eliminar mi cuenta"
            block
            loading={busy}
            onPress={() => void confirm()}
          />
        </>
      )}
      <TextLink standalone label="No, volver a Gumi" href={home} />
    </Card>
  );
}

function DoneStep({ receipt }: { receipt: DeletionReceipt }) {
  return (
    <Card>
      {receipt.ticket ? (
        <View className="gap-1">
          <Text className="font-body text-body text-inkSoft">Número de trámite</Text>
          <Text selectable className="font-heading text-title text-ink">
            {receipt.ticket}
          </Text>
        </View>
      ) : null}
      <Text accessibilityRole="alert" className="font-body text-body text-ink">
        {deletionReceiptMessage(receipt)}
      </Text>
      <TextLink standalone label="Ir al inicio" href="/" />
    </Card>
  );
}

/**
 * Public Botón de baja / de arrepentimiento (Disp. 954/2025): reachable without signing in, it
 * checks identity with the mailed code and deletes the account like "Eliminar mi cuenta".
 */
export function PublicDeletionScreen({ kind }: { kind: PublicDeletionKind }) {
  const { access } = useAuth();
  const [receipt, setReceipt] = useState<DeletionReceipt | null>(null);
  const { title, intro } = publicDeletionCopy(kind);

  return (
    <Screen pullToRefresh={false}>
      <ScreenHeader title={title} subtitle={intro} />
      {receipt ? (
        <DoneStep receipt={receipt} />
      ) : hasAccountSession(access) ? (
        <ConfirmStep kind={kind} onDeleted={setReceipt} />
      ) : (
        <IdentityStep />
      )}
    </Screen>
  );
}
