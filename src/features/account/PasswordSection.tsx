import { useState } from 'react';
import { Text, View } from 'react-native';

import { useSessionIdentity } from '@/features/auth/AuthProvider';
import { isCompleteCode, normalizeCode } from '@/features/auth/validation';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { requestPasswordCode, savePassword } from './accountApi';
import { passwordChangeErrorMessage } from './accountLogic';

type Step = 'idle' | 'code';

/**
 * Optional password. The mailed code stays the default way in; this lets people add a password
 * (also Google accounts) or replace it. Changing needs a fresh code to the mail (reauthentication).
 */
export function PasswordSection() {
  const showToast = useToast();
  const identity = useSessionIdentity();
  const [savedNow, setSavedNow] = useState(false);
  const hasPassword = identity.hasPassword || savedNow;
  const [step, setStep] = useState<Step>('idle');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  function cancel() {
    setStep('idle');
    setCode('');
    setPassword('');
    setError(undefined);
  }

  async function sendCode() {
    setBusy(true);
    setError(undefined);
    try {
      await requestPasswordCode(getSupabase());
      setStep('code');
    } catch (cause) {
      console.error('No se pudo pedir el código', cause);
      setError(passwordChangeErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      await savePassword(getSupabase(), password, code);
      setSavedNow(true);
      cancel();
      showToast('Listo, guardamos tu contraseña.', 'success');
    } catch (cause) {
      console.error('No se pudo guardar la contraseña', cause);
      setError(passwordChangeErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const verb = hasPassword ? 'Cambiar' : 'Crear';
  return (
    <View className="gap-2">
      <Text className="font-bodyStrong text-small text-ink">Contraseña</Text>
      <Text className="font-body text-caption text-inkSoft">
        {hasPassword
          ? 'Podés entrar con tu contraseña o con un código por mail.'
          : 'Es opcional: siempre podés entrar con un código por mail.'}
      </Text>
      {step === 'idle' ? (
        <Button
          label={`${verb} contraseña`}
          variant="secondary"
          loading={busy}
          onPress={() => void sendCode()}
        />
      ) : (
        <View className="gap-3">
          <Text className="font-body text-body text-inkSoft">
            Para confirmar que sos vos, escribí el código de 6 dígitos que te enviamos por mail.
          </Text>
          <TextField
            label="Código"
            value={code}
            onChangeText={(text) => setCode(normalizeCode(text))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={12}
            autoFocus
          />
          <TextField
            label="Contraseña nueva"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            autoCorrect={false}
            error={error}
          />
          <Button
            label="Guardar contraseña"
            loading={busy}
            disabled={!isCompleteCode(code) || password.length === 0}
            onPress={() => void save()}
          />
          <Button label="Cancelar" variant="ghost" disabled={busy} onPress={cancel} />
        </View>
      )}
      {step === 'idle' && error ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-caption text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
