import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';

import {
  isGoogleSignInAvailable,
  sendLoginCode,
  signInWithGoogle,
  verifyLoginCode,
} from './authApi';
import { isCompleteCode, isValidEmail, normalizeCode } from './validation';

type Step = 'email' | 'code';

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/expired|invalid/i.test(message))
    return 'El código no es correcto o ya venció. Pedí uno nuevo.';
  if (/rate|seconds|too many/i.test(message))
    return 'Esperá un momento antes de pedir otro código.';
  return 'No pudimos completar el ingreso. Probá de nuevo.';
}

/** Passwordless sign-in: email → 6-digit code → in (the router moves you on once the session exists). */
export function LoginScreen() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const googleEnabled = isGoogleSignInAvailable();

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (caught) {
      setError(friendlyError(caught));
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
      await sendLoginCode(getSupabase(), email);
      setCode('');
      setStep('code');
    });

  const confirmCode = () =>
    run(async () => {
      await verifyLoginCode(getSupabase(), email, code);
    });

  return (
    <Screen>
      <ScreenHeader
        title="Ingresá a Gumi"
        subtitle={
          step === 'email'
            ? 'Te mandamos un código por mail. Sin contraseñas.'
            : `Escribí el código de 6 dígitos que enviamos a ${email.trim()}.`
        }
      />
      <Card>
        {step === 'email' ? (
          <>
            <TextField
              label="Email"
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
          </>
        ) : (
          <>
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
              label="Entrar"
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
                setStep('email');
              }}
            />
          </>
        )}
      </Card>
      {step === 'email' ? (
        <View className="gap-2">
          <Button
            label="Continuar con Google"
            variant="secondary"
            block
            disabled={!googleEnabled || busy}
            onPress={() => run(() => signInWithGoogle(getSupabase()))}
          />
          {googleEnabled ? null : (
            <Text className="text-center font-body text-caption text-inkSoft">
              El ingreso con Google todavía no está disponible.
            </Text>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
