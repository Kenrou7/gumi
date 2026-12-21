import type { LegalDocument } from '../legalDocument';
import type { LegalEntity } from '../legalEntity';

/** Published wording. Any change to the text must bump `version` (everyone accepts again). */
export function buildTerms(entity: LegalEntity): LegalDocument {
  return {
    kind: 'terms',
    title: 'Términos y condiciones',
    version: '2026-12-21',
    path: '/terminos',
    summary:
      'Las reglas para usar Gumi, tanto si ofrecés turnos como si los reservás. Si algo no queda claro, escribinos.',
    sections: [
      {
        heading: 'Quiénes somos y qué es Gumi',
        paragraphs: [
          'Gumi es una plataforma para que comercios que dan clases o turnos (en adelante, "el comercio") publiquen sus horarios y cupos, y para que sus clientes reserven y lleven el control de sus créditos.',
          `Gumi es el nombre del servicio, que presta ${entity.ownerName} (CUIT/CUIL ${entity.taxId}), con domicilio en ${entity.address}, en adelante "Gumi" o "nosotros".`,
        ],
      },
      {
        heading: 'Aceptación',
        paragraphs: [
          'Para crear una cuenta tenés que aceptar estos términos y la Política de privacidad. Guardamos la versión que aceptaste y la fecha.',
          'Si sos menor de 18 años, necesitás la autorización de tu madre, padre o tutor para usar Gumi.',
        ],
      },
      {
        heading: 'Tu cuenta',
        paragraphs: [
          'Entrás con tu cuenta de Google o con un código que te mandamos por email. Sos responsable de mantener el acceso a ese email y de lo que se haga desde tu cuenta.',
          'Los datos que cargues tienen que ser verdaderos. Podemos suspender cuentas que se usen para fraude, suplantación de identidad o para perjudicar a otros usuarios.',
        ],
      },
      {
        heading: 'Comercios y clientes',
        paragraphs: [
          'Cada comercio define sus propios horarios, cupos, precios, packs de créditos, vencimientos y políticas de cancelación. Gumi es la herramienta que los aplica: la relación por las clases o los turnos es entre el cliente y el comercio.',
          'Gumi no presta las clases ni los turnos ni responde por su calidad, por cambios de horario o por suspensiones que decida el comercio.',
          'El comercio es responsable de lo que publica en Gumi y de los datos que pide a sus clientes. Se compromete a no pedir ni cargar datos de salud ni otros datos sensibles de sus clientes, y lo confirma al crear su comercio.',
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
        heading: 'Disponibilidad y responsabilidad',
        paragraphs: [
          'Trabajamos para que Gumi funcione siempre, pero puede haber interrupciones por mantenimiento o por fallas de terceros. Avisamos con anticipación las interrupciones programadas.',
          'En la medida que lo permita la ley, Gumi no responde por daños indirectos derivados del uso del servicio. Nada de estos términos limita los derechos que te da la Ley 24.240 de Defensa del Consumidor.',
        ],
      },
      {
        heading: 'Cambios en estos términos',
        paragraphs: [
          'Si cambiamos estos términos, publicamos la nueva versión con su fecha y te pedimos que la aceptes de nuevo la próxima vez que entres. Hasta que la aceptes, no vas a poder seguir usando tu cuenta.',
        ],
      },
      {
        heading: 'Baja',
        paragraphs: [
          'Podés dar de baja tu cuenta cuando quieras. Lo que pasa con tus datos después de la baja está explicado en la Política de privacidad.',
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
