// Textos base de Términos y Política de privacidad.
// Son un punto de partida escrito para MichiCare: conviene que los revise un/a abogado/a antes del lanzamiento.
import { LEGAL } from "./info";

export type LegalSection = { title: string; body: string[] };

export const PRIVACIDAD: LegalSection[] = [
  {
    title: "Quiénes somos",
    body: [
      `MichiCare es una plataforma que conecta refugios de gatos con personas que quieren adoptar o dar tránsito, y a personas que tienen gatos con catsitters. El responsable de la base de datos es ${LEGAL.responsable}. Para cualquier consulta sobre tus datos escribinos a ${LEGAL.contacto}.`,
    ],
  },
  {
    title: "Qué datos guardamos",
    body: [
      "De todas las cuentas: email, contraseña (guardada cifrada, nadie puede verla), nombre, ciudad o zona y teléfono/WhatsApp.",
      "De los refugios, además: Instagram, descripción, necesidades, alias para donaciones y compromisos de adopción, si los cargan.",
      "De las solicitudes: tipo de vivienda, si tenés otros animales, tu mensaje y los compromisos que aceptaste.",
      "De los catsitters, además: foto, presentación, experiencia, zonas, servicios y precios.",
      "De las consultas a catsitters: servicio, fechas, cantidad de michis, zona, mensaje y las reseñas que dejan los clientes.",
      "De los michis: fotos y la información que carga el refugio, incluida su libreta sanitaria.",
      "Del seguimiento post-adopción: las fotos y mensajes que sube la familia adoptante.",
      "No guardamos datos de pago ni tu ubicación exacta.",
    ],
  },
  {
    title: "Para qué los usamos",
    body: [
      "Solo para que MichiCare funcione: mostrar los michis, enviar y responder solicitudes, poner en contacto a refugios y adoptantes, mandar avisos (solicitudes, vacunas, seguimiento) y recuperar tu cuenta.",
      "No vendemos ni alquilamos tus datos, y no los usamos para publicidad.",
    ],
  },
  {
    title: "Quién ve qué",
    body: [
      "Es público: los michis publicados, y el nombre, zona, descripción, necesidades y alias de donación de los refugios.",
      "Tu teléfono e Instagram son privados. Un refugio ve los de las personas que le mandaron una solicitud. Un adoptante ve los del refugio solo cuando el refugio acepta su solicitud.",
      "Los catsitters verificados tienen un perfil público (nombre, foto, zona, servicios, precios y reseñas). Un catsitter y su cliente se ven el teléfono e Instagram solo cuando el catsitter acepta la consulta.",
      "Las reseñas a catsitters son públicas y muestran el nombre de quien la escribió.",
      "La libreta sanitaria y las fotos de seguimiento de un michi las ven solamente su refugio y, una vez adoptado, su familia.",
    ],
  },
  {
    title: "Dónde se guardan",
    body: [
      "Los datos se guardan en Supabase, un servicio de base de datos en la nube, en servidores ubicados en San Pablo, Brasil. La app web se publica en GitHub Pages.",
      "En tu navegador guardamos solo lo necesario para mantener tu sesión iniciada y recordar si ya viste la bienvenida. No usamos cookies de publicidad ni de seguimiento.",
    ],
  },
  {
    title: "Cuánto tiempo",
    body: [
      "Guardamos tus datos mientras tengas la cuenta. Si la borrás, se eliminan tu perfil, tus contactos, tus solicitudes, tus favoritos, tus notificaciones y tus fotos. Si sos un refugio, también tus michis y sus solicitudes. Si sos catsitter, también tu perfil público, tus consultas y las reseñas que recibiste.",
    ],
  },
  {
    title: "Tus derechos",
    body: [
      "Podés ver y corregir tus datos cuando quieras desde “Mi perfil”, y borrar tu cuenta desde ahí mismo.",
      `Según la Ley 25.326 de Protección de Datos Personales tenés derecho a acceder, rectificar, actualizar y suprimir tus datos. Para ejercerlos escribinos a ${LEGAL.contacto}.`,
      "La Agencia de Acceso a la Información Pública, como órgano de control de la Ley 25.326, atiende las denuncias y reclamos de quienes vean afectados sus derechos por incumplimiento de las normas sobre protección de datos personales.",
    ],
  },
  {
    title: "Menores de edad",
    body: ["Para crear una cuenta tenés que ser mayor de 18 años. Adoptar o dar tránsito implica una responsabilidad que requiere ser mayor de edad."],
  },
  {
    title: "Cambios",
    body: ["Si cambiamos esta política te vamos a avisar dentro de la app. La fecha de la última actualización figura al principio."],
  },
];

export const TERMINOS: LegalSection[] = [
  {
    title: "Qué es MichiCare",
    body: [
      "MichiCare es una herramienta gratuita que ayuda a los refugios a mostrar a sus gatos y a recibir solicitudes de adopción y tránsito. MichiCare no es un refugio, no tiene animales a su cargo y no participa de las decisiones de adopción: esas decisiones las toma cada refugio.",
    ],
  },
  {
    title: "Tu cuenta",
    body: [
      "Para usar MichiCare tenés que ser mayor de 18 años y dar datos reales. Sos responsable de cuidar tu contraseña y de lo que se haga con tu cuenta.",
      "Podés borrar tu cuenta cuando quieras desde “Mi perfil”.",
    ],
  },
  {
    title: "Refugios",
    body: [
      "Los refugios son responsables de que la información de sus michis sea verdadera y esté al día: fotos, salud, carácter, estado y urgencia.",
      "Cada refugio decide a quién da en adopción o en tránsito, con sus propios criterios y procesos (entrevistas, visitas, contratos).",
      "Los datos de contacto de los adoptantes que reciba un refugio solo pueden usarse para gestionar esa adopción o tránsito.",
    ],
  },
  {
    title: "Adoptantes y tránsitos",
    body: [
      "Al postularte aceptás los compromisos que se muestran en el formulario: son compromisos con el refugio y con el animal.",
      "Enviar una solicitud no asegura la adopción ni el tránsito. Los datos de contacto de un refugio solo pueden usarse para coordinar esa adopción o tránsito.",
    ],
  },
  {
    title: "Catsitters y sus clientes",
    body: [
      "MichiCare no presta servicios de cuidado, no emplea a los catsitters y no cobra ni intermedia pagos: el precio, las condiciones y el pago se acuerdan directamente entre el catsitter y su cliente.",
      "Verificamos a cada catsitter antes de mostrarlo, pero esa verificación no reemplaza el criterio de cada persona: conocé al catsitter antes del cuidado y acordá por escrito lo importante (llaves, alimentación, medicación, emergencias).",
      "Los catsitters son responsables de que su perfil sea verdadero y de cumplir lo que acuerdan con sus clientes.",
      "Las reseñas solo las puede dejar quien tuvo una consulta aceptada con ese catsitter, y tienen que contar experiencias reales.",
    ],
  },
  {
    title: "Qué no está permitido",
    body: [
      "Vender, comprar o cobrar por animales a través de MichiCare. Las donaciones a refugios son voluntarias y no pueden ser condición para adoptar.",
      "Publicar animales que no estén en adopción o tránsito, o información falsa.",
      "Usar los datos de otras personas para algo distinto de la adopción, el tránsito o el cuidado acordado, o acosar a cualquier persona.",
      "Publicar reseñas falsas o pedir reseñas a cambio de algo.",
      "Podemos suspender o eliminar cuentas y publicaciones que no cumplan estas reglas.",
    ],
  },
  {
    title: "Responsabilidad",
    body: [
      "MichiCare facilita el contacto entre refugios, catsitters y personas, pero no garantiza la conducta de quienes usan la plataforma ni el resultado de una adopción, un tránsito o un cuidado. Te recomendamos seguir las indicaciones del refugio y del veterinario.",
      "Hacemos lo posible para que MichiCare funcione bien, pero puede tener errores o interrupciones.",
    ],
  },
  {
    title: "Privacidad",
    body: ["Cómo cuidamos tus datos está explicado en la Política de privacidad, que forma parte de estos términos."],
  },
  {
    title: "Cambios y ley aplicable",
    body: [
      "Si cambiamos estos términos te vamos a avisar dentro de la app. Estos términos se rigen por las leyes de la República Argentina.",
      `Consultas: ${LEGAL.contacto}.`,
    ],
  },
];
