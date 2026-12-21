import { useState } from 'react';
import { Text, View } from 'react-native';

import { sendExistingAccountCode } from '@/features/auth/authApi';
import { useAuth, useSessionIdentity } from '@/features/auth/AuthProvider';
import { codeErrorMessage } from '@/features/auth/codeErrors';
import { isCompleteCode, isValidEmail, normalizeCode } from '@/features/auth/validation';
import { createDetachedClient, type TypedSupabaseClient } from '@/lib/supabase/client';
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
  teacherBlockedMessage,
} from './accountLogic';
import { verifyForDeletion, type DeletionContext } from './publicDeletionApi';
import {
  codeSentMessage,
  hasAccountSession,
  publicDeletionCopy,
  type PublicDeletionKind,
} from './publicDeletionLogic';

const CODE_FALLBACK = 'No pudimos verificar el código. Probá de nuevo.';

/** Email → 6-digit code, checked on the detached client: the app's own session never changes. */
function IdentityStep({
  client,
  onVerified,
}: {
  client: TypedSupabaseClient;
  onVerified: (context: DeletionContext) => void;
}) {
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
      await sendExistingAccountCode(client, email);
      setCode('');
      setSent(true);
    });

  const confirmCode = () =>
    run(async () => onVerified(await verifyForDeletion(client, email, code)));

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

/** The code proved the account: spell out what happens and delete it. */
function ConfirmStep({
  client,
  kind,
  context,
  onDeleted,
}: {
  client: TypedSupabaseClient;
  kind: PublicDeletionKind;
  context: DeletionContext;
  onDeleted: (receipt: DeletionReceipt) => void;
}) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      onDeleted(await deleteAccount(client, DELETE_CONFIRMATION, kind));
    } catch (cause) {
      console.error('Botón de baja: no se pudo eliminar la cuenta', cause);
      setError(deleteAccountErrorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Card>
      <Text className="font-body text-body text-ink">
        Vas a eliminar la cuenta <Text className="font-bodyBold">{context.email}</Text>.
      </Text>
      {context.blocked ? (
        <View className="gap-1">
          <Text className="font-body text-body text-inkSoft">
            {teacherBlockedMessage('eliminar')} Ingresá a Gumi y pausalo en Datos del comercio.
          </Text>
          <TextLink standalone label="Ingresar" href="/ingresar" />
        </View>
      ) : (
        <>
          <Text className="font-body text-body text-ink">
            {deletionWarning(context.upcomingBookings)}
          </Text>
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
      <TextLink standalone label="No, volver al inicio" href="/" />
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

/** Someone already signed in deletes from Perfil, where the app clears the session afterwards. */
function SignedInNote() {
  const { email } = useSessionIdentity();
  return (
    <Card>
      <Text className="font-body text-body text-ink">
        Ingresaste como <Text className="font-bodyBold">{email}</Text>. Para eliminar esta cuenta,
        andá a Perfil y tocá “Eliminar mi cuenta”.
      </Text>
      <TextLink standalone label="Ir a Perfil" href="/perfil" />
    </Card>
  );
}

/**
 * Public Botón de baja / de arrepentimiento (Disp. 954/2025): reachable without signing in, it
 * checks identity with the mailed code and deletes the account like "Eliminar mi cuenta".
 */
export function PublicDeletionScreen({ kind }: { kind: PublicDeletionKind }) {
  const { access } = useAuth();
  const [client] = useState(createDetachedClient);
  const [context, setContext] = useState<DeletionContext | null>(null);
  const [receipt, setReceipt] = useState<DeletionReceipt | null>(null);
  const { title, intro } = publicDeletionCopy(kind);

  function step() {
    if (receipt) return <DoneStep receipt={receipt} />;
    if (context) {
      return <ConfirmStep client={client} kind={kind} context={context} onDeleted={setReceipt} />;
    }
    if (hasAccountSession(access)) return <SignedInNote />;
    return <IdentityStep client={client} onVerified={setContext} />;
  }

  return (
    <Screen pullToRefresh={false}>
      <ScreenHeader title={title} subtitle={intro} />
      {step()}
    </Screen>
  );
}
