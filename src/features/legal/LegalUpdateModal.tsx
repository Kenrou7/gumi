import { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LegalExitOptions } from '@/features/account/LegalExitOptions';
import { reacceptLegal } from '@/features/auth/authApi';
import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { useMotion } from '@/design/MotionProvider';
import { useTheme } from '@/design/ThemeProvider';
import { layout } from '@/design/tokens';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { HealthPledgeConsent } from './HealthPledgeConsent';
import { LegalConsent } from './LegalConsent';

const BACKDROP = 'rgba(36, 26, 77, 0.45)'; // `ink` at 45%

/**
 * The legal texts changed: whoever is signed in must accept them before going on, on whatever
 * screen they are (public or not). It sits over the current screen, which stays mounted with its
 * data, and closes once the acceptance is saved.
 *
 * Deliberately NOT closable: no X, no backdrop tap, Escape or back button (it breaks the "every
 * modal has an X" rule on purpose). The exits are accepting, or "No estoy de acuerdo" (download
 * the data / delete the account). The database also refuses bookings until they accept.
 */
export function LegalUpdateModal({ pledgeRequired }: { pledgeRequired: boolean }) {
  const userId = useUserId();
  const { refresh } = useAuth();
  const showToast = useToast();
  const { style: themeStyle } = useTheme();
  const { reduced } = useMotion();
  const [accepted, setAccepted] = useState(false);
  const [pledged, setPledged] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  async function accept() {
    setShowErrors(true);
    if (!accepted || (pledgeRequired && !pledged) || !userId) return;
    setBusy(true);
    try {
      await reacceptLegal(getSupabase(), userId, { pledge: pledgeRequired });
      await refresh();
    } catch (error) {
      console.error('No se pudo guardar la aceptación', error);
      showToast('No pudimos guardar tu aceptación. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    // A Modal renders outside the root view, so it brings the color variables itself.
    <Modal
      transparent
      animationType={reduced ? 'none' : 'fade'}
      // Not closable: Android back and Escape do nothing.
      onRequestClose={() => undefined}
    >
      <SafeAreaView className="flex-1" style={[themeStyle, { backgroundColor: BACKDROP }]}>
        <ScrollView
          contentContainerClassName="grow items-center justify-center p-4"
          keyboardShouldPersistTaps="handled"
        >
          <View
            accessibilityViewIsModal
            className="w-full gap-3 rounded-card border-2 border-hairline bg-surface p-5"
            style={{ maxWidth: layout.maxContentWidth }}
          >
            <Text accessibilityRole="header" className="font-heading text-title text-ink">
              Actualizamos los textos
            </Text>
            <Text className="font-body text-body text-inkSoft">
              Leelos y aceptá la nueva versión para seguir.
            </Text>
            <LegalConsent
              isUpdate
              checked={accepted}
              onChange={setAccepted}
              error={
                showErrors && !accepted ? 'Para seguir tenés que aceptar los textos.' : undefined
              }
            />
            {pledgeRequired ? (
              <HealthPledgeConsent
                checked={pledged}
                onChange={setPledged}
                error={showErrors && !pledged ? 'Para seguir tenés que confirmarlo.' : undefined}
              />
            ) : null}
            <Button label="Aceptar y seguir" block loading={busy} onPress={() => void accept()} />
            <LegalExitOptions />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
