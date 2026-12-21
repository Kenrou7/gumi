import type { LegalDocument } from '../legalDocument';
import type { LegalEntity } from '../legalEntity';

/** Written for Ley 25.326 (Argentina). Any change to the text must bump `version`. */
export function buildPrivacy(entity: LegalEntity): LegalDocument {
  return {
    kind: 'privacy',
    title: 'Política de privacidad',
    version: '2026-12-21',
    path: '/privacidad',
    summary:
      'Qué datos tuyos guardamos, para qué los usamos, con quién los compartimos y cómo podés consultarlos, corregirlos o pedir que los borremos.',
    sections: [
      {
        heading: 'Responsable de los datos',
        paragraphs: [
          `El responsable de la base de datos es ${entity.ownerName} (CUIT/CUIL ${entity.taxId}), titular del servicio Gumi, con domicilio en ${entity.address}, República Argentina. Podés contactarnos en ${entity.email}.`,
          'Cada comercio que usa Gumi también es responsable de los datos de sus clientes que carga o consulta en la app. Gumi los trata por cuenta del comercio y solo para prestarle el servicio.',
        ],
      },
      {
        heading: 'Qué datos guardamos',
        paragraphs: [
          'De tu cuenta: nombre, email y, si entrás con Google, tu foto de perfil de Google (la copiamos a Gumi). Si querés, también la foto de perfil que subas vos.',
          'Teléfono de WhatsApp: es opcional. Lo ven los comercios donde te sumaste o, si sos el comercio, tus clientes.',
          'De tu actividad: comercios a los que te sumaste, reservas, asistencias, cancelaciones, créditos y sus movimientos.',
          'De los comercios: nombre, logo, descripción, horarios, la dirección y las coordenadas del lugar (son públicas, se ven en su página y en el mapa) y los datos para cobrar (alias o CVU, titular).',
          'Mensajes: lo que nos escribas desde "Enviar comentarios".',
          'Ubicación del dispositivo: si usás "Más cerca", la ubicación se usa solo en tu dispositivo para calcular distancias. No se guarda ni se envía a nuestros servidores.',
          'Técnicos: datos mínimos para que la app funcione y sea segura, como la sesión iniciada y registros de errores.',
        ],
      },
      {
        heading: 'Para qué los usamos',
        paragraphs: [
          'Nombre, email y reservas: para prestar el servicio, gestionar reservas, créditos y cancelaciones, y mostrarle al comercio quién viene a cada turno.',
          'Teléfono de WhatsApp: para que los clientes le escriban al comercio (consultas, avisar que pagaron) y el comercio pueda contactar a sus clientes; más adelante, avisos.',
          'Fotos y logos: para que la app sea más amena y se reconozca a cada persona y comercio de un vistazo.',
          'Dirección y coordenadas del comercio: para que la gente sepa dónde queda y si le queda cerca antes de reservar.',
          'Mensajes de "Enviar comentarios": para recibir problemas, sugerencias o reclamos sobre la app y mejorarla.',
          'Ubicación del dispositivo: para mostrar la distancia a cada comercio y ordenarlos por cercanía.',
          'Avisos: hoy los avisos sobre tus turnos aparecen solo dentro de la app. Los únicos emails que enviamos son los de tu cuenta: el código de ingreso, la confirmación y el cambio de email.',
          'No vendemos tus datos ni los usamos para publicidad de terceros.',
        ],
      },
      {
        heading: 'Base legal',
        paragraphs: [
          'Tratamos tus datos con tu consentimiento, que das al aceptar esta política al registrarte, y porque son necesarios para prestarte el servicio que pediste (Ley 25.326, artículo 5).',
        ],
      },
      {
        heading: 'Con quién los compartimos',
        paragraphs: [
          'Con el comercio al que te sumaste, que ve tu nombre, tus reservas y tus créditos en ese comercio. Si lo cargaste, también ve tu teléfono de WhatsApp.',
          'Con proveedores que nos ayudan a prestar el servicio, que solo reciben lo necesario y deben protegerlo: Supabase (base de datos y servidores), Cloudflare (alojamiento de la web) y Resend (envío de los emails de la cuenta).',
          'Google: si entrás con Google, recibe tu intento de ingreso y nos da tu nombre, email y foto de perfil.',
          'Geoapify: recibe lo que el comercio escribe en el campo de dirección, para sugerirle direcciones, y las coordenadas del comercio, para mostrar el mapa.',
          'Mercado Pago: cuando se habiliten los pagos dentro de la app, recibirá los datos necesarios para procesarlos. Hoy no interviene.',
          'Con autoridades, cuando una ley o una orden judicial lo exija.',
        ],
      },
      {
        heading: 'Transferencia internacional',
        paragraphs: [
          'Varios de estos proveedores (Supabase, Cloudflare, Resend, Google y Geoapify) guardan o procesan los datos en servidores fuera de la Argentina. Al aceptar esta política, consentís esa transferencia, que se hace con proveedores que ofrecen niveles de protección adecuados (Ley 25.326, artículo 12).',
        ],
      },
      {
        heading: 'Cuánto tiempo los guardamos',
        paragraphs: [
          'Mientras tu cuenta esté activa. Si la desactivás, queda oculta y podés reactivarla cuando quieras. Si la eliminás desde Perfil, en el momento borramos tu nombre, mail, teléfono y foto; las reservas y movimientos de créditos que los comercios necesitan para su historial se conservan sin identificarte, como "Alumno eliminado", y los créditos sin usar se pierden. Se guardan solo por el plazo que exijan obligaciones legales o fiscales.',
        ],
      },
      {
        heading: 'Tus derechos',
        paragraphs: [
          `Podés descargar tus datos (perfil, comercios, reservas, movimientos de créditos y aceptaciones legales) cuando quieras desde Perfil, en "Descargar mis datos". Podés eliminar tu cuenta cuando quieras desde Perfil, en "Eliminar mi cuenta". También podés pedir que corrijamos o actualicemos tus datos, o que los borremos, escribiéndonos a ${entity.email}. Respondemos el pedido de acceso dentro de los 10 días corridos y el de corrección o supresión dentro de los 5 días hábiles.`,
          'El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso 3 de la Ley Nº 25.326.',
          'La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley Nº 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.',
        ],
      },
      {
        heading: 'Seguridad',
        paragraphs: [
          'Protegemos los datos con conexiones cifradas y controles de acceso: cada comercio y cada cliente solo ve lo que le corresponde. Si ocurre un incidente que afecte tus datos, te avisamos.',
          'No pedimos ni queremos datos de salud: los comercios se comprometen a no cargarlos.',
        ],
      },
      {
        heading: 'Almacenamiento en tu dispositivo',
        paragraphs: [
          'Usamos el almacenamiento del navegador o del teléfono solo para mantener tu sesión iniciada y tus preferencias. No usamos cookies de publicidad.',
        ],
      },
      {
        heading: 'Menores de edad',
        paragraphs: [
          'Si sos menor de 18 años, necesitás la autorización de tu madre, padre o tutor para registrarte. Si un adulto responsable detecta que un menor cargó datos sin autorización, puede pedirnos que los borremos.',
        ],
      },
      {
        heading: 'Cambios en esta política',
        paragraphs: [
          'Si cambiamos esta política, publicamos la nueva versión con su fecha y te pedimos que la aceptes de nuevo la próxima vez que entres.',
        ],
      },
    ],
  };
}
