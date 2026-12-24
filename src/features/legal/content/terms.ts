import type { LegalDocument } from '../legalDocument';
import type { LegalEntity } from '../legalEntity';

/** Published wording. Any change to the text must bump `version` (everyone accepts again). */
export function buildTerms(entity: LegalEntity): LegalDocument {
  return {
    kind: 'terms',
    title: 'Términos y condiciones',
    version: '2026-12-24',
    path: '/terminos',
    summary:
      'Las reglas para usar Gumi, tanto si ofrecés turnos como si los reservás. Si algo no queda claro, escribinos.',
    sections: [
      {
        heading: 'Quiénes somos y qué es Gumi',
        paragraphs: [
          'Gumi es una plataforma para que comercios que dan clases o turnos (en adelante, "el comercio") publiquen sus horarios y cupos, y para que sus clientes reserven y lleven el control de sus créditos.',
          `Gumi es el nombre del servicio, que presta ${entity.ownerName} (CUIT/CUIL ${entity.taxId}), con domicilio en ${entity.address}, en adelante "Gumi" o "nosotros".`,
          'El servicio está dirigido a personas y comercios de la Argentina.',
        ],
      },
      {
        heading: 'Aceptación',
        paragraphs: [
          'Para crear una cuenta tenés que aceptar estos términos y la Política de privacidad. Guardamos la versión que aceptaste y la fecha.',
          'Gumi es solo para mayores de 18 años. Si detectamos una cuenta de un menor, la eliminamos.',
        ],
      },
      {
        heading: 'Tu cuenta',
        paragraphs: [
          'Entrás con tu cuenta de Google o con un código que te mandamos por email. Sos responsable de mantener el acceso a ese email y de lo que se haga desde tu cuenta.',
          'Los datos que cargues tienen que ser verdaderos.',
        ],
      },
      {
        heading: 'Comercios y clientes',
        paragraphs: [
          'Cada comercio define sus propios horarios, cupos, precios, packs de créditos, vencimientos y políticas de cancelación. Gumi es la herramienta que los aplica: la relación por las clases o los turnos es entre el cliente y el comercio.',
          'El comercio es responsable de lo que publica en Gumi y de los datos que pide a sus clientes. Se compromete a no pedir ni cargar datos de salud ni otros datos sensibles de sus clientes, y lo confirma al crear su comercio.',
          'El comercio cumple con la Ley 24.240 de Defensa del Consumidor frente a sus clientes y cuenta con las habilitaciones y los seguros que correspondan a su actividad. Mantiene indemne a Gumi frente a los reclamos por los servicios que presta.',
          'Gumi trata los datos de los clientes de cada comercio por cuenta de ese comercio (Ley 25.326, artículo 25): solo para prestarle el servicio, sin cederlos a nadie salvo a los proveedores informados en la Política de privacidad o cuando una ley lo exija, con medidas de seguridad, y al terminar el servicio los elimina o los anonimiza, salvo que una ley obligue a guardarlos por un plazo. Además, Gumi es responsable de los datos de las cuentas.',
        ],
      },
      {
        heading: 'Reservas, créditos y cancelaciones',
        paragraphs: [
          'Una reserva con créditos disponibles descuenta un crédito y queda confirmada. Sin créditos, la reserva queda pendiente hasta que el comercio la apruebe; si no lo hace a tiempo, el lugar se libera.',
          'Los créditos son del comercio que los emitió, vencen según lo que ese comercio defina y no se pueden usar en otro comercio ni canjear por dinero en Gumi.',
          'Si cancelás fuera del plazo que fija el comercio, el crédito puede perderse. El plazo se muestra antes de confirmar cada reserva.',
        ],
      },
      {
        heading: 'Pagos a los comercios',
        paragraphs: [
          'Los packs y las clases sueltas se pagan directamente al comercio, por transferencia a su alias o CVU o por el medio que el comercio indique. Gumi no cobra ni interviene en ese pago, no lo garantiza ni lo reembolsa.',
          'Cualquier reclamo por un pago, un pack o un reembolso se resuelve con el comercio. Gumi solo registra los créditos que el comercio acredita.',
        ],
      },
      {
        heading: 'Costo del servicio y planes',
        paragraphs: [
          'Hoy Gumi se puede usar sin costo. Si en el futuro se habilitan planes pagos u otros cobros dentro de la app, vamos a informarlo con anticipación, mostrar el precio antes de contratar y publicar una versión nueva de estos términos, que vas a tener que aceptar.',
        ],
      },
      {
        heading: 'Uso aceptable',
        paragraphs: [
          'No podés usar Gumi para enviar mensajes no deseados, publicar contenido ilegal u ofensivo, intentar acceder a datos de otros usuarios o afectar el funcionamiento del servicio.',
        ],
      },
      {
        heading: 'Suspensión de cuentas',
        paragraphs: [
          'Podemos limitar, suspender o cerrar una cuenta que se use para fraude o suplantación de identidad; para perjudicar a otros usuarios, a los comercios o a Gumi (por ejemplo, reservar y cancelar una y otra vez para ocupar cupos); para acceder a datos ajenos o afectar el funcionamiento del servicio; o que incumpla estos términos o la ley.',
          `Te avisamos el motivo por email y podés pedirnos que lo revisemos escribiendo a ${entity.email}. En casos graves o urgentes, podemos suspender la cuenta primero y avisarte después.`,
        ],
      },
      {
        heading: 'Disponibilidad y responsabilidad',
        paragraphs: [
          'Trabajamos para que Gumi funcione siempre, pero puede haber interrupciones por mantenimiento o por fallas de terceros. Avisamos con anticipación las interrupciones programadas.',
          'Las clases y los turnos los presta cada comercio, que responde por su realización y su calidad, por los cambios de horario y por las suspensiones que decida. Gumi responde por el funcionamiento de la plataforma, conforme a la ley.',
          'Nada de estos términos limita los derechos que te da la Ley 24.240 de Defensa del Consumidor.',
        ],
      },
      {
        heading: 'Cambios en estos términos',
        paragraphs: [
          'Si cambiamos estos términos, publicamos la nueva versión con su fecha y te pedimos que la aceptes de nuevo la próxima vez que entres. Hasta que la aceptes, no vas a poder seguir usando tu cuenta.',
          'Si no aceptás la nueva versión, igual podés descargar tus datos o eliminar tu cuenta sin costo, desde la misma pantalla donde te pedimos aceptar y sin aceptar nada. Los cambios no se aplican hacia atrás.',
        ],
      },
      {
        heading: 'Baja',
        paragraphs: [
          'Podés dar de baja tu cuenta cuando quieras desde Perfil, con el botón "Eliminar mi cuenta". Al eliminarla se pierden los créditos que no usaste; eso no afecta los reclamos de reembolso que puedas hacerle al comercio.',
          'Lo que pasa con tus datos después de la baja está explicado en la Política de privacidad.',
          'Si tenés un comercio, los registros de los pagos que le hiciste a Gumi por un plan (montos, fechas, descuentos y datos de facturación) se conservan 10 años desde el 31 de diciembre del año del pago, aunque elimines la cuenta o cierres el comercio, porque es una obligación fiscal de Gumi. Un comercio con pagos registrados no se borra: se archiva. Antes del cierre podés descargar los pagos de tus clientes; después se borran o se anonimizan.',
        ],
      },
      {
        heading: 'Ley aplicable y contacto',
        paragraphs: [
          'Estos términos se rigen por las leyes de la República Argentina. Ante un conflicto, si sos consumidor podés reclamar ante los tribunales de tu domicilio.',
          `Para consultas o reclamos, escribinos a ${entity.email}.`,
        ],
      },
    ],
  };
}
