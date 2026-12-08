import type { LegalDocument } from '../legalDocument';

/** Draft pending legal review before launch (docs/PLAN.md, "Legal"). */
export const TERMS: LegalDocument = {
  kind: 'terms',
  title: 'Términos y condiciones',
  version: '2026-12-08',
  status: 'draft',
  path: '/terminos',
  summary:
    'Las reglas para usar Gumi, tanto si das clases como si las tomás. Si algo no queda claro, escribinos.',
  sections: [
    {
      heading: 'Quiénes somos y qué es Gumi',
      paragraphs: [
        'Gumi es una plataforma para que comercios que dan clases (en adelante, "el comercio" o "el profe") publiquen sus horarios y cupos, y para que sus alumnos reserven turnos y lleven el control de sus créditos.',
        'El servicio lo presta [a completar: razón social, CUIT y domicilio], en adelante "Gumi" o "nosotros".',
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
      heading: 'Comercios y alumnos',
      paragraphs: [
        'Cada comercio define sus propias clases, cupos, precios, packs de créditos, vencimientos y políticas de cancelación. Gumi es la herramienta que los aplica: la relación por las clases es entre el alumno y el comercio.',
        'Gumi no presta las clases ni responde por su calidad, por cambios de horario o por suspensiones que decida el comercio.',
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
      heading: 'Planes y pagos de los comercios',
      paragraphs: [
        'Los comercios pueden usar un plan gratuito o planes pagos con más funciones. Los precios y límites vigentes se muestran en la app antes de contratar y pueden cambiar con aviso previo de al menos 30 días.',
        'Los pagos se procesan a través de Mercado Pago. Gumi no guarda los datos de tu tarjeta.',
        'Podés revocar la contratación de un plan pago dentro de los 10 días corridos desde que lo contrataste, sin costo, desde el botón de arrepentimiento disponible en la app.',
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
        'Para consultas o reclamos, escribinos a [a completar: email de contacto].',
      ],
    },
  ],
};
