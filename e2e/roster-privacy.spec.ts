import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { LEGAL_DOCUMENT_KINDS, LEGAL_DOCUMENTS } from '../src/features/legal/documents';
import { addSlot, createBusiness, onboard, openBookings } from './support/flows';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_URL } from './support/env';
import { createSession, signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-priv-${RUN_ID}`;
/** A name nobody else in the page could contain by chance. */
const BOOKED_STUDENT = `Zulema Reservada ${RUN_ID}`;

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Someone else booked a class of this business (done through the API: the flow is covered elsewhere). */
async function bookAsOtherStudent() {
  const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, options);
  const session = await createSession(uniqueEmail('reservada'));
  const profile = await admin
    .from('profile')
    .upsert({ user_id: session.user.id, full_name: BOOKED_STUDENT });
  if (profile.error) throw profile.error;
  // Like a real account, it accepted the current texts (the database refuses bookings otherwise).
  const accepted = await admin.from('legal_acceptance').insert(
    LEGAL_DOCUMENT_KINDS.map((kind) => ({
      user_id: session.user.id,
      kind,
      version: LEGAL_DOCUMENTS[kind].version,
    })),
  );
  if (accepted.error) throw accepted.error;

  const student = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, options);
  const signedIn = await student.auth.setSession(session);
  if (signedIn.error) throw signedIn.error;
  const schedule = await student.rpc('get_public_schedule', { p_slug: SLUG });
  if (schedule.error || !schedule.data?.length) throw schedule.error ?? new Error('no classes');
  const booked = await student.rpc('book_session', { p_session_id: schedule.data[0].session_id });
  if (booked.error) throw booked.error;
}

/** The public page shows how many places are left, and nobody's identity. */
async function expectOnlyCounts(page: Page) {
  await page.goto(`/${SLUG}`);
  await expect(page.getByText('Yoga privada').first()).toBeVisible();
  // Free spots show as the Reservar button (the "Quedan N" tag appears only when few are left).
  await expect(page.getByRole('button', { name: 'Reservar' }).first()).toBeVisible();
  await expect(page.getByText(BOOKED_STUDENT)).toHaveCount(0);
  await expect(page.getByText(/Zulema/)).toHaveCount(0);
}

test('la página pública del comercio muestra solo lugares: sin sesión y como alumno no aparece el nombre de quien reservó', async ({
  browser,
}) => {
  await test.step('profe: comercio con una clase y una alumna que ya reservó', async () => {
    const teacherPage = await (await browser.newContext()).newPage();
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe Privacidad');
    await createBusiness(teacherPage, { name: `Estudio privado ${RUN_ID}`, slug: SLUG });
    await addSlot(teacherPage, { title: 'Yoga privada', daysAhead: 3 });
    await openBookings(teacherPage);
    await bookAsOtherStudent();
  });

  await test.step('sin sesión: lugares, sin nombres', async () => {
    await expectOnlyCounts(await (await browser.newContext()).newPage());
  });

  await test.step('como alumno de otro lado: lugares, sin nombres', async () => {
    const studentPage = await (await browser.newContext()).newPage();
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno Curioso');
    await expectOnlyCounts(studentPage);
  });
});
