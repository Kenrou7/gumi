import type { LegalDocument } from '../legalDocument';
import type { LegalEntity } from '../legalEntity';

/** Written for Ley 25.326 (Argentina). Any change to the text must bump `version`. */
export function buildPrivacy(entity: LegalEntity): LegalDocument {
  return {
    kind: 'privacy',
    title: 'Política de privacidad',
    version: '2026-12-30',
    path: '/privacidad',
    summary:
      'Qué datos tuyos guardamos, para qué los usamos, con quién los compartimos y cómo podés consultarlos, corregirlos o pedir que los borremos.',
    sections: [
      {
        heading: 'Responsable de los datos',
        paragraphs: [
          `El responsable de la base de datos es ${entity.ownerName} (CUIT/CUIL ${entity.taxId}), titular del servicio Gumi, con domicilio en ${entity.address}, República Argentina. Podés contactarnos en ${entity.email}.`,
          'Gumi es responsable de los datos de las cuentas. Cada comercio que usa Gumi es responsable de los datos de sus clientes que carga o consulta en la app; Gumi los trata por cuenta del comercio y solo para prestarle el servicio (Ley 25.326, artículo 25).',
        ],
      },
      {
        heading: 'Qué datos guardamos',
        paragraphs: [
          'De tu cuenta: nombre, email y, si entrás con Google, tu foto de perfil de Google (la copiamos a Gumi). Si querés, también la foto de perfil que subas vos.',
          'Teléfono de WhatsApp: lo ven los comercios donde te sumaste o, si sos el comercio, tus clientes.',
          'De tu actividad: comercios a los que te sumaste, reservas, asistencias, cancelaciones, créditos y sus movimientos.',
          'De los comercios: nombre, logo, descripción, horarios, la dirección y las coordenadas del lugar (son públicas, se ven en su página y en el mapa) y los datos para cobrar (alias o CVU, titular).',
          'Mensajes: lo que nos escribas desde "Enviar comentarios".',
          'Ubicación del dispositivo: si usás "Más cerca", la ubicación se usa solo en tu dispositivo para calcular distancias. No se guarda ni se envía a nuestros servidores.',
          'Técnicos: la sesión iniciada, tu dirección IP y los registros técnicos que generan nuestros proveedores de servidores (Supabase y Cloudflare) cada vez que la app se conecta, que usamos para que el servicio funcione, sea seguro y para investigar fallas o abusos.',
          'Errores: cuando la app falla, se envía un reporte técnico a Sentry (qué falló, en qué pantalla, dispositivo y navegador). Lo configuramos para que los reportes no incluyan datos personales.',
          'Uso de la app: con PostHog medimos cómo se usa Gumi (qué pantallas se abren y qué acciones se hacen), con un identificador de tu cuenta o de tu dispositivo y datos del dispositivo y del navegador, para entender qué funciona y mejorar la app.',
          'Notificaciones: si activás las notificaciones en la app del celular, guardamos el identificador (token) de tu dispositivo para mandarte los avisos. Si activás los avisos en el navegador, guardamos la suscripción de ese navegador (su dirección en el servicio de push y sus claves) para mandarte los avisos y el recordatorio de tus reservas; la podés desactivar cuando quieras desde Ajustes y se borra al cerrar sesión.',
        ],
      },
      {
        heading: 'Qué datos son obligatorios',
        paragraphs: [
          'Para tener una cuenta son obligatorios tu nombre y tu email: sin ellos no podés registrarte, porque los usamos para identificarte, que entres y que el comercio sepa quién reserva.',
          'El teléfono de WhatsApp y la foto de perfil son opcionales. Si no los cargás, podés usar Gumi igual; solo que el comercio no va a poder escribirte por WhatsApp desde la app y en lugar de tu foto se ven tus iniciales.',
        ],
      },
      {
        heading: 'Para qué los usamos',
        paragraphs: [
          'Nombre, email y reservas: para prestar el servicio, gestionar reservas, créditos y cancelaciones, y mostrarle al comercio quién viene a cada turno.',
          'Teléfono de WhatsApp: para que los clientes le escriban al comercio (consultas, avisar que pagaron) y el comercio pueda contactar a sus clientes.',
          'Fotos y logos: para que la app sea más amena y se reconozca a cada persona y comercio de un vistazo.',
          'Dirección y coordenadas del comercio: para que la gente sepa dónde queda y si le queda cerca antes de reservar.',
          'Mensajes de "Enviar comentarios": para recibir problemas, sugerencias o reclamos sobre la app y mejorarla.',
          'Ubicación del dispositivo: para mostrar la distancia a cada comercio y ordenarlos por cercanía.',
          'Avisos: los avisos sobre tus turnos aparecen dentro de la app y, si activaste las notificaciones en el celular, también como notificación. Los únicos emails que enviamos son los de tu cuenta: el código de ingreso, la confirmación y el cambio de email.',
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
          'Con el comercio al que te sumaste (al hacer tu primera reserva), que ve tu nombre, tu mail, tus reservas y tus créditos en ese comercio, para contactarte y gestionar tus turnos. Si lo cargaste, también ve tu teléfono de WhatsApp. Solo lo ve ese comercio y solo de sus clientes.',
          'Con proveedores que nos ayudan a prestar el servicio, que actúan en nuestro nombre, siguen nuestras instrucciones y solo reciben lo necesario para hacerlo:',
          'Supabase: base de datos, cuentas y servidores. Guarda todos los datos de la app y registra la IP de cada conexión.',
          'Cloudflare: alojamiento de la web. Recibe la IP y los datos técnicos de cada visita.',
          'Resend: envío de los emails de la cuenta. Recibe tu email y el contenido del mensaje.',
          'Google: si entrás con Google, recibe tu intento de ingreso y nos da tu nombre, email y foto de perfil.',
          'Geoapify: recibe lo que el comercio escribe en el campo de dirección, para sugerirle direcciones, y las coordenadas del comercio, para mostrar el mapa.',
          'Sentry: reportes de errores, sin datos personales.',
          'PostHog: medición del uso de la app (identificadores, eventos de uso, dispositivo y navegador).',
          'Notificaciones del celular: si las activás, el identificador de tu dispositivo y el texto de cada aviso pasan por Expo y por Firebase Cloud Messaging de Google (Android) o por Apple (iPhone), según tu teléfono. Los avisos en el navegador pasan por el servicio de push de tu navegador (Google, Mozilla o Apple).',
          'Mercado Pago: cuando se habiliten los pagos dentro de la app, recibirá los datos necesarios para procesarlos. Hoy no interviene.',
          'Con autoridades, cuando una ley o una orden judicial lo exija.',
        ],
      },
      {
        heading: 'Transferencia internacional',
        highlighted: true,
        paragraphs: [
          'Algunos de los proveedores de la sección anterior guardan o procesan tus datos en servidores fuera de la Argentina, siempre en nuestro nombre y siguiendo nuestras instrucciones.',
          'Al aceptar esta política, consentís esa transferencia internacional de tus datos (Ley 25.326, artículo 12).',
        ],
      },
      {
        heading: 'Cuánto tiempo los guardamos',
        paragraphs: [
          'Mientras tu cuenta esté activa. Si la desactivás, queda oculta y podés reactivarla cuando quieras. Si la eliminás desde Perfil, en el momento borramos tu nombre, mail, teléfono y foto; las reservas y movimientos de créditos que los comercios necesitan para su historial se conservan sin identificarte, como "Alumno eliminado", y los créditos sin usar se pierden. Se guardan solo por el plazo que exijan obligaciones legales o fiscales.',
          'Los registros de pagos y de lo que se vendió (qué pack, a qué precio, en qué fecha) no se borran con la cuenta. Los pagos que le hacés a un comercio quedan con tu identidad anonimizada mientras el comercio esté activo, y cuando el comercio cierra se le ofrece descargarlos y después se borran o se anonimizan. Los pagos que un comercio le hace a Gumi por un plan se conservan 10 años desde el 31 de diciembre del año del pago, porque la ley fiscal lo exige, aunque se elimine la cuenta o el comercio (Ley 25.326, artículo 16). Nunca te pedimos datos fiscales como alumno.',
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
          'Usamos el almacenamiento del navegador o del teléfono para mantener tu sesión iniciada y tus preferencias (como el tema o los recordatorios).',
          'PostHog también guarda ahí un identificador aleatorio, para reconocer el mismo dispositivo entre visitas. Lo usamos sin cookies, y no usamos cookies de publicidad.',
        ],
      },
      {
        heading: 'Menores de edad',
        paragraphs: [
          'Gumi es solo para mayores de 18 años. Si detectamos una cuenta de un menor, la eliminamos.',
        ],
      },
      {
        heading: 'Cambios en esta política',
        paragraphs: [
          'Si cambiamos esta política, publicamos la nueva versión con su fecha y te pedimos que la aceptes de nuevo la próxima vez que entres. Si no la aceptás, podés dar de baja tu cuenta y descargar tus datos sin costo. Los cambios no se aplican hacia atrás.',
        ],
      },
    ],
  };
}
