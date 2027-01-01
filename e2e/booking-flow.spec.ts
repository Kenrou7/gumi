import { expect, test } from '@playwright/test';

import {
  addSlot,
  createBusiness,
  onboard,
  openBusinessSection,
  savePaymentInfo,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const BUSINESS_NAME = `Estudio E2E ${RUN_ID}`;
const SLUG = `e2e-${RUN_ID}`;
const CLASSES = [
  // Far enough ahead that cancelling is always inside the 24 h free window.
  { title: 'Yoga A', daysAhead: 3 },
  { title: 'Yoga B', daysAhead: 4 },
] as const;

test(
  'profe crea comercio y horarios; alumno reserva 2 clases y paga por transferencia, el profe confirma el pago y cancelar devuelve el crédito',
  { tag: '@smoke' },
  async ({ browser }) => {
    const teacherPage = await (await browser.newContext()).newPage();
    const studentPage = await (await browser.newContext()).newPage();

    await test.step('profe: onboarding, comercio y dos horarios', async () => {
      await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
      await onboard(teacherPage, 'Profe E2E');
      // The premium trial lifts the free plan's one-pack limit: this flow loads two packs.
      await createBusiness(teacherPage, { name: BUSINESS_NAME, slug: SLUG, trial: 'start' });
      for (const slot of CLASSES) await addSlot(teacherPage, slot);
    });

    await test.step('profe carga precios y el alumno los ve con el ahorro', async () => {
      await openBusinessSection(teacherPage, 'Datos del comercio');
      await teacherPage.getByLabel(/^Precio por \S+ suelt[oa] \(en pesos\)$/).fill('30000');
      await teacherPage.getByRole('button', { name: /^Guardar precio de/ }).click();
      await expect(teacherPage.getByText(/^Guardamos el precio de/)).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
      await teacherPage.getByLabel(/^Cantidad de \S+$/).fill('4');
      await teacherPage.getByLabel('Precio total del pack (en pesos)').fill('110000');
      await teacherPage.getByRole('button', { name: 'Aceptar' }).click();
      await expect(teacherPage.getByText('Guardamos el pack.')).toBeVisible();
      // A name longer than 40 characters is rejected by the form.
      await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
      await teacherPage.getByLabel('Nombre del pack').fill('a'.repeat(41));
      await teacherPage.getByLabel(/^Cantidad de \S+$/).fill('4');
      await teacherPage.getByLabel('Precio total del pack (en pesos)').fill('100000');
      await teacherPage.getByRole('button', { name: 'Aceptar' }).click();
      await expect(teacherPage.getByText('El nombre tiene hasta 40 caracteres.')).toBeVisible();
      // A special pack of the same size is fine: it has its own name and conditions.
      await teacherPage.getByLabel('Nombre del pack').fill('Promo verano');
      await teacherPage.getByLabel('Condiciones (opcional)').fill('Válido de lunes a viernes');
      await teacherPage.getByRole('button', { name: 'Aceptar' }).click();
      // The first pack's toast may still be on screen: check the newest one.
      await expect(teacherPage.getByText('Guardamos el pack.').last()).toBeVisible();
    });

    await test.step('profe carga cómo le pagan', async () => {
      await savePaymentInfo(teacherPage, 'gumi.estudio');
    });

    await test.step('alumno nuevo elige 2 clases, ve el total y la sugerencia, y paga el pack de 4', async () => {
      await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
      await onboard(studentPage, 'Alumno E2E');
      await studentPage.goto(`/${SLUG}`);
      // Prices are a fixed section, with the cheapest price per class up top.
      await expect(studentPage.getByText(/^Desde \$ 27\.500 por \S+ \(pack de 4\)$/)).toBeVisible();
      // The ⋮ menu always offers sharing.
      await studentPage.getByRole('button', { name: 'Más opciones', exact: true }).click();
      await expect(studentPage.getByRole('button', { name: 'Compartir' })).toBeVisible();
      await studentPage.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      await expect(studentPage.getByText(/^\S+ suelt[oa] · \$ 30\.000$/)).toBeVisible();
      await expect(studentPage.getByText('ahorrás 8 %').first()).toBeVisible();
      await expect(studentPage.getByText('Condiciones: Válido de lunes a viernes')).toBeVisible();
      // The slot repeats weekly, so each class shows up more than once. Picked classes switch
      // their button to "Quitar", so the first "Reservar" is always the next free one.
      await expect(studentPage.getByText('Yoga A').first()).toBeVisible();
      await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
      await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
      await expect(studentPage.getByText('2 clases elegidas')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
      // Nothing is chosen for her: the cheapest (two single classes) and the best-value 4-pack
      // are offered, and the bar asks her to pick before showing a total.
      await expect(studentPage.getByText('Elegí cómo pagar')).toBeVisible();
      await expect(
        studentPage.getByRole('radio', { name: /pack de 4.*la opción que más conviene/ }),
      ).toBeVisible();
      await studentPage.getByRole('radio', { name: /2 clases.*la opción más barata/ }).click();
      await expect(studentPage.getByLabel('Total a pagar: $ 60.000')).toBeVisible();
      // The transfer data is not in the summary: it comes after confirming.
      await expect(studentPage.getByText('gumi.estudio')).toHaveCount(0);
      await expect(studentPage.getByText(/se libera 2 h antes de la clase/)).toBeVisible();
      await studentPage.getByRole('radio', { name: /pack de 4/ }).click();
      await expect(studentPage.getByLabel('Total a pagar: $ 110.000')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Confirmar y ver cómo pagar' }).click();
      await expect(studentPage.getByLabel('Total a transferir: $ 110.000')).toBeVisible();
      await expect(studentPage.getByText('gumi.estudio')).toBeVisible();
      await expect(studentPage.getByRole('button', { name: 'Avisar que pagué' })).toBeVisible();
      await studentPage.getByRole('button', { name: 'Volver a las clases' }).click();
      await expect(studentPage.getByText('Sin créditos')).toBeVisible();
      await expect(studentPage.getByText('Pago pendiente: $ 110.000')).toBeVisible();
      // The notice is a strip; the how-to-pay detail opens in a modal.
      await expect(studentPage.getByText('gumi.estudio')).toHaveCount(0);
      await studentPage.getByRole('button', { name: 'Ver detalle' }).click();
      await expect(studentPage.getByLabel('Total a transferir: $ 110.000')).toBeVisible();
      await expect(studentPage.getByText('gumi.estudio')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      await expect(studentPage.getByText('gumi.estudio')).toHaveCount(0);
      // What was asked for sits above the list, not repeated in it.
      await expect(studentPage.getByRole('heading', { name: 'Tus próximas clases' })).toBeVisible();
      await expect(studentPage.getByText(/Pendiente: el comercio/).first()).toBeVisible();
    });

    await test.step('profe confirma el pago: se cargan 4 créditos y se confirman las 2 reservas', async () => {
      await openBusinessSection(teacherPage, 'Solicitudes');
      await expect(teacherPage.getByText('Alumno E2E')).toBeVisible();
      await expect(teacherPage.getByText(/Esperando pago: \$ 110\.000 · pack de 4/)).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Confirmar pago' }).click();
      await expect(teacherPage.getByText('Confirmamos el pago de Alumno E2E.')).toBeVisible();
      await openBusinessSection(teacherPage, 'Alumnos');
      // 4 bought, 2 spent on the confirmed bookings.
      await expect(teacherPage.getByText('2 créditos')).toBeVisible();
    });

    await test.step('profe ve el contacto del alumno con el mail para escribirle', async () => {
      await teacherPage.getByRole('button', { name: 'Ver contacto' }).click();
      await expect(teacherPage.getByText(/^Mail: /)).toBeVisible();
      await expect(teacherPage.getByRole('button', { name: 'Enviar mail' })).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Ocultar contacto' }).click();
      await expect(teacherPage.getByText(/^Mail: /)).toHaveCount(0);
    });

    await test.step('profe suma 1 crédito sin motivo y lo quita con motivo y confirmación', async () => {
      await teacherPage.getByRole('button', { name: 'Ajustar créditos' }).click();
      await expect(teacherPage.getByRole('button', { name: 'Cerrar' }).first()).toBeVisible();
      await expect(teacherPage.getByText('Elegí un pack')).toHaveCount(0);
      // Starts at 0: nothing to confirm until the counter moves.
      await expect(teacherPage.getByText('Tiene 2')).toBeVisible();
      await expect(teacherPage.getByRole('button', { name: 'Sumar o quitar' })).toBeDisabled();
      await teacherPage.getByRole('button', { name: 'Más créditos' }).click();
      await expect(teacherPage.getByText('Va a tener 3')).toBeVisible();
      await expect(teacherPage.getByText(/^Los 1 nuevos vencen el \d+\/\d+$/)).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Sumar 1 crédito' }).click();
      await expect(teacherPage.getByText('3 créditos')).toBeVisible();

      await teacherPage.getByRole('button', { name: 'Ajustar créditos' }).click();
      await teacherPage.getByRole('button', { name: 'Menos créditos' }).click();
      await expect(teacherPage.getByText('Va a tener 2')).toBeVisible();
      await expect(teacherPage.getByLabel('Vencen en (días)')).toHaveCount(0);
      await expect(teacherPage.getByText(/^Vencen:.*\d+\/\d+/)).toBeVisible();
      await expect(
        teacherPage.getByText(/^Se quitan de los que vencen el \d+\/\d+$/),
      ).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Quitar 1 crédito' }).click();
      await expect(teacherPage.getByText('Contanos el motivo.')).toBeVisible();
      await teacherPage.getByRole('textbox', { name: 'Motivo' }).fill('Error de carga');
      await teacherPage.getByRole('button', { name: 'Quitar 1 crédito' }).click();
      await expect(
        teacherPage.getByText(/¿Quitarle 1 crédito a Alumno E2E\? Le quedan 2\./),
      ).toBeVisible();
      await teacherPage.getByRole('button', { name: 'Sí, quitar' }).click();
      await expect(teacherPage.getByText('2 créditos')).toBeVisible();
    });

    await test.step('alumno reserva con créditos y se le descuenta 1', async () => {
      await studentPage.goto(`/${SLUG}`);
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
      await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
      await expect(studentPage.getByText('Usás 1 crédito que ya tenés')).toBeVisible();
      await expect(studentPage.getByLabel('Total a pagar: $ 0')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Confirmar reserva' }).click();
      await expect(studentPage.getByText('¡Reservado! Te descontamos 1 crédito.')).toBeVisible();
      await expect(studentPage.getByText('Tus créditos: 1')).toBeVisible();
    });

    await test.step('alumno abre la clase en la Agenda, ve Agregar al calendario y cancela', async () => {
      // The public business page has no tab bar: load the app home (the gate redirects there).
      await studentPage.goto('/');
      await studentPage.getByRole('tab', { name: 'Agenda' }).click();
      // Yoga B (the confirmed one) is four days ahead: this week or the next one.
      await expect(studentPage.getByRole('button', { name: 'Nueva reserva' })).toBeVisible();
      const row = studentPage.getByRole('button', { name: /^Ver detalle: Yoga B/ });
      if (!(await row.isVisible())) {
        await studentPage.getByRole('button', { name: 'Semana siguiente' }).click();
      }
      await row.click();
      await expect(
        studentPage.getByRole('button', { name: 'Agregar al calendario' }),
      ).toBeVisible();
      // Reserved minutes ago: still inside the free-undo grace.
      await studentPage.getByRole('button', { name: 'Deshacer reserva' }).click();
      await studentPage.getByRole('button', { name: 'Sí, deshacer' }).click();
      // An earlier identical toast may still be on screen: check the newest one.
      await expect(
        studentPage.getByText('Cancelamos tu turno y te devolvimos el crédito.').last(),
      ).toBeVisible();
      await expect(row).toBeHidden();
      await expect(studentPage.getByText(/Te quedan 2 créditos en /)).toBeVisible();
    });

    await test.step('sin recargar: reservar, cancelar en la Agenda y volver a las clases la deja libre, con el crédito de vuelta (HzN6pSEi)', async () => {
      await studentPage.getByRole('button', { name: 'Nueva reserva' }).first().click();
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Reservar', exact: true }).first().click();
      await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
      await studentPage.getByRole('button', { name: 'Confirmar reserva' }).click();
      await expect(studentPage.getByText('¡Reservado! Te descontamos 1 crédito.')).toBeVisible();
      await expect(studentPage.getByText('Tus créditos: 1')).toBeVisible();
      // Back to the Agenda inside the app (no reload) and cancel the class just booked.
      await studentPage.goBack();
      await expect(studentPage.getByRole('button', { name: 'Semana siguiente' })).toBeVisible();
      const booked = studentPage.getByRole('button', { name: /^Ver detalle: Yoga B/ });
      if (!(await booked.isVisible())) {
        await studentPage.getByRole('button', { name: 'Semana siguiente' }).click();
      }
      await booked.click();
      await studentPage.getByRole('button', { name: 'Deshacer reserva' }).click();
      await studentPage.getByRole('button', { name: 'Sí, deshacer' }).click();
      await expect(
        studentPage.getByText('Cancelamos tu turno y te devolvimos el crédito.').last(),
      ).toBeVisible();
      // Back to the classes: the freed spot and the credit show, and it can be booked again.
      await studentPage.getByRole('button', { name: 'Nueva reserva' }).first().click();
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
      await expect(studentPage.getByRole('button', { name: 'Deshacer reserva' })).toHaveCount(0);
      await studentPage.getByRole('button', { name: 'Reservar', exact: true }).first().click();
      await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
      await studentPage.getByRole('button', { name: 'Confirmar reserva' }).click();
      await expect(studentPage.getByText('Tus créditos: 1')).toBeVisible();
      // Leave it as found (2 credits); the previous notice may still be on screen: take the newest.
      await studentPage.getByRole('button', { name: 'Deshacer', exact: true }).last().click();
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
    });

    await test.step('alumno reserva y toca "Deshacer" en el aviso: el crédito vuelve', async () => {
      await studentPage.goto(`/${SLUG}`);
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
      await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
      await studentPage.getByRole('button', { name: 'Confirmar reserva' }).click();
      await expect(studentPage.getByText('Tus créditos: 1')).toBeVisible();
      await studentPage.getByRole('button', { name: 'Deshacer' }).click();
      await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
    });

    await test.step('alumno cancela desde "Tus próximas clases" con el ícono y el diálogo de Mis turnos', async () => {
      await studentPage.goto(`/${SLUG}`);
      await expect(studentPage.getByRole('heading', { name: 'Tus próximas clases' })).toBeVisible();
      // Booked classes are not offered again in the list: only the free ones keep "Reservar".
      await studentPage
        .getByRole('button', { name: /^Cancelar Yoga/ })
        .first()
        .click();
      await studentPage.getByRole('button', { name: 'No, dejarla' }).click();
      await expect(studentPage.getByRole('button', { name: 'No, dejarla' })).toHaveCount(0);
      await studentPage
        .getByRole('button', { name: /^Cancelar Yoga/ })
        .first()
        .click();
      await studentPage.getByRole('button', { name: 'Sí, cancelar' }).click();
      await expect(studentPage.getByText('Tus créditos: 3')).toBeVisible();
    });
  },
);
