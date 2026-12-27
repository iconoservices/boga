// Fuente única de verdad para la Edición Especial Nº 02 de la Revista De la Selva:
// "May Yushin · Mitos y Leyendas de la Selva".
// Cada capítulo funciona a la vez como:
//  1) Doble página dentro del libro digital (/revista/mitos-y-leyendas)
//  2) Artículo propio indexable en Google (/revista/mitos-y-leyendas/<slug>)

export type CapituloMito = {
  slug: string;
  numero: string; // "01".."09"
  paginaIzq: string;
  paginaDer: string;
  seccion: string;
  subseccion: string;
  titulo: string;
  bajada: string;
  img: string;
  imgAlt: string;
  /** Párrafo de apertura (va con capitular debajo de la ilustración). */
  intro: string;
  /** Subtítulo y párrafos de desarrollo (van en la página derecha en PC y a continuación en móvil). */
  subtituloDerecha: string;
  parrafos: string[];
  cita: string;
  fichaTitulo: string;
  fichaDatos: { etiqueta: string; valor: string }[];
  seoKeywords: string[];
};

export const CAPITULOS_MITOS: CapituloMito[] = [
  {
    slug: "el-chullachaqui",
    numero: "01",
    paginaIzq: "02",
    paginaDer: "03",
    seccion: "Bestiario · El Monte",
    subseccion: "Guardián de la Espesura",
    titulo: "EL CHULLACHAQUI",
    bajada: "El duende más célebre de la Amazonía: adopta el rostro de tus seres queridos, pero nunca puede ocultar sus pies desiguales.",
    img: "/edicion-mitos/chullachaqui-tunche.jpg",
    imgAlt: "Ilustración editorial de El Chullachaqui en un sendero de la selva",
    intro:
      "En quechua, chulla significa desigual y chaqui significa pie. El Chullachaqui es el guardián travieso y temido de los montes de Ucayali y toda la Amazonía peruana. Quienes trabajan en chacras lejanas o cazan en la espesura cuentan que suele aparecer bajo la apariencia exacta de un familiar, un amigo de infancia o un animal apetecido, invitando con voz mansa a seguirlo un poco más adentro.",
    subtituloDerecha: "El engaño de las huellas",
    parrafos: [
      "Paso a paso, el caminante confiado se aleja de la trocha conocida hasta que los árboles se cierran y el camino de regreso desaparece por completo. Cuando por fin sospecha y gira a mirar hacia abajo, descubre la verdad: su acompañante tiene un pie humano y el otro de venado, de cabra o retorcido hacia atrás.",
      "Los mayores de Pucallpa explican que el Chullachaqui no persigue por maldad ciega, sino para castigar a quienes entran al monte con soberbia, depredan sin medida o faltan el respeto al bosque. Por eso la regla de oro en toda caminata amazónica sigue intacta: nunca camines distraído y mira siempre las huellas del que va adelante.",
    ],
    cita: "“Nunca sigas a un conocido monte adentro sin mirar primero las huellas que deja en el barro.”",
    fichaTitulo: "Ficha del Mito · Chullachaqui",
    fichaDatos: [
      { etiqueta: "Hábitat", valor: "Trochas lejanas, purmas cerradas y raíces de lupuna." },
      { etiqueta: "Señal de alerta", valor: "Un pie humano y el otro de animal o volteado." },
      { etiqueta: "Regla ancestral", valor: "Pedir permiso al monte y no perder de vista el camino." },
    ],
    seoKeywords: ["El Chullachaqui", "leyenda del Chullachaqui", "mitos de Pucallpa", "duende de la selva"],
  },
  {
    slug: "el-tunche",
    numero: "02",
    paginaIzq: "04",
    paginaDer: "05",
    seccion: "Bestiario · La Noche",
    subseccion: "El Silbido Errante",
    titulo: "EL TUNCHE",
    bajada: "Cuando su silbido agudo resuena a lo lejos en la oscuridad del monte, los antiguos saben que en realidad está muy cerca.",
    img: "/edicion-mitos/el-tunche.jpg",
    imgAlt: "Ilustración editorial de El Tunche en un camino nocturno de la selva",
    intro:
      "Si el Chullachaqui domina la luz filtrada del día, El Tunche es el dueño absoluto de la noche amazónica. Es descrito como un alma en pena o espíritu errante que recorre los senderos oscuros, los bordes de las quebradas y los caseríos silenciosos sin dejarse ver con claridad, anunciado únicamente por un silbido lúgubre y prolongado: “fin… fin… fin…”.",
    subtituloDerecha: "El silbido que nunca se responde",
    parrafos: [
      "La característica más temida del Tunche es su truco acústico: cuando el silbido se oye distante, el espíritu está rondando apenas a unos metros; cuando retumba fuerte junto al oído, ya se está alejando. Muchas historias cuentan que puede imitar la voz de parientes ausentes para tentar al viajero a salir de su casa o desviar el paso.",
      "La costumbre en Ucayali es tajante: al escuchar al Tunche jamás se debe imitar su silbido, burlarse ni lanzarle insultos, pues quien lo provoca corre el riesgo de perder la razón o enfermar de susto. Mantener la calma, guardar silencio y seguir el camino con respeto es la única defensa que enseñan los abuelos.",
    ],
    cita: "“Cuando el silbido del Tunche suena lejos en la noche, es porque ya camina a tu espalda.”",
    fichaTitulo: "Ficha del Mito · El Tunche",
    fichaDatos: [
      { etiqueta: "Hábitat", valor: "Caminos rurales, bordes de río y purmas de madrugada." },
      { etiqueta: "Señal de alerta", valor: "Silbido agudo (“fin… fin…”) que engaña con la distancia." },
      { etiqueta: "Regla ancestral", valor: "No responderle, no silbar de vuelta ni burlarse." },
    ],
    seoKeywords: ["El Tunche", "leyenda del Tunche", "silbido del Tunche", "mitos de la selva peruana"],
  },
  {
    slug: "la-yacumama",
    numero: "03",
    paginaIzq: "06",
    paginaDer: "07",
    seccion: "Aguas Encantadas",
    subseccion: "Madre de las Cochas",
    titulo: "LA YACUMAMA",
    bajada: "La boa colosal que protege los ríos y cochas vírgenes, acompañada en las profundidades por El Yacuruna y La Yara.",
    img: "/edicion-mitos/yacumama-agua.jpg",
    imgAlt: "Ilustración editorial de La Yacumama bajo una laguna amazónica",
    intro:
      "Yaku significa agua; mama, madre. La Yacumama es el espíritu protector de los grandes ríos y cochas quietas de la Amazonía. Los pescadores la describen como una anaconda titánica de decenas de metros de largo cuyo deslizamiento abre quebradas nuevas y hace temblar las orillas cuando cambia de laguna durante las crecientes.",
    subtituloDerecha: "El reino sumergido del agua",
    parrafos: [
      "Según la tradición oral de Pucallpa y Yarinacocha, cuando un forastero entra a una cocha encantada sin respeto o pesca con codicia más de lo que necesita, el cielo despejado se oscurece de golpe, el agua comienza a hervir en remolinos y una tormenta repentina vuelca la canoa. Por eso muchos pescadores arrojan un poco de tabaco o piden permiso antes de echar la red.",
      "En ese mismo mundo subacuático habitan también El Yacuruna —el señor de las ciudades sumergidas que navega montado sobre caimanes negros— y La Yara, la sirena de voz hipnótica que aguarda en las aguas tranquilas al caer la tarde. Todos cumplen la misma misión: recordar que el río está vivo y tiene dueños.",
    ],
    cita: "“En una cocha quieta donde nadie se atreve a pescar, el agua siempre guarda una madre que la defiende.”",
    fichaTitulo: "Ficha del Mito · La Yacumama",
    fichaDatos: [
      { etiqueta: "Hábitat", valor: "Cochas profundas, meandros y remolinos del Ucayali." },
      { etiqueta: "Señal de alerta", valor: "Oleaje súbito sin viento y tormentas inesperadas." },
      { etiqueta: "Aliados del agua", valor: "El Yacuruna y La Yara (sirena amazónica)." },
    ],
    seoKeywords: ["La Yacumama", "leyenda de la Yacumama", "Yacuruna", "La Yara", "mitos del río Ucayali"],
  },
  {
    slug: "el-bufeo-colorado",
    numero: "04",
    paginaIzq: "08",
    paginaDer: "09",
    seccion: "Leyenda del Río",
    subseccion: "Magia en el Ucayali",
    titulo: "EL BUFEO COLORADO",
    bajada: "El delfín rosado del Amazonas que, según cuentan en los puertos, se viste de blanco para bailar en las fiestas patronales.",
    img: "/edicion-mitos/bufeo-fiesta.jpg",
    imgAlt: "Ilustración editorial de El Bufeo Colorado saltando al atardecer",
    intro:
      "En las tardes calmas del río Ucayali y en los canales que conectan con Yarinacocha, ver emerger el lomo rosado del bufeo colorado (Inia geoffrensis) es un espectáculo tan real como magnético. De esa fascinación nació una de las leyendas más románticas, misteriosas y traviesas de toda la selva peruana.",
    subtituloDerecha: "El forastero que nunca se quita el sombrero",
    parrafos: [
      "Cuentan en las comunidades ribereñas que durante las noches de fiesta patronal el bufeo se transforma en un forastero apuesto, elegante y gran bailarín, vestido siempre de blanco impecable y con un sombrero que jamás se quita —porque debajo esconde el espiráculo por donde respira en el río—.",
      "Seduce con su encanto a las jóvenes del pueblo y, justo antes de que cante el gallo y despunte el alba, desaparece rumbo al puerto para sumergirse de nuevo en las aguas oscuras. Más allá del relato, esta leyenda protegió durante siglos al delfín rosado: la gente evitaba dañarlo por respeto a su poder espiritual.",
    ],
    cita: "“Cuando el forastero de blanco no se quita el sombrero, es el río entero el que está bailando en la fiesta.”",
    fichaTitulo: "Ficha & Conservación · Bufeo Colorado",
    fichaDatos: [
      { etiqueta: "Especie real", valor: "Inia geoffrensis (delfín rosado amazónico)." },
      { etiqueta: "Señal en el mito", valor: "Forastero elegante de blanco que jamás se quita el sombrero." },
      { etiqueta: "Conservación", valor: "Especie vulnerable; joya del ecoturismo responsable en Ucayali." },
    ],
    seoKeywords: ["El Bufeo Colorado", "leyenda del Bufeo Colorado", "delfín rosado Pucallpa", "Yarinacocha"],
  },
  {
    slug: "la-sachamama",
    numero: "05",
    paginaIzq: "10",
    paginaDer: "11",
    seccion: "Colosos del Bosque",
    subseccion: "Madre del Monte",
    titulo: "LA SACHAMAMA",
    bajada: "La serpiente milenaria tan antigua y pesada que duerme bajo capas de musgo hasta confundirse con un tronco gigante.",
    img: "/edicion-mitos/sachamama-bosque.jpg",
    imgAlt: "Ilustración editorial de La Sachamama cubierta de musgo en la selva",
    intro:
      "Si la Yacumama gobierna las aguas, la Sachamama —“madre del monte”— encarna la fuerza más antigua de la tierra firme. La tradición la describe como una boa colosal que, tras vivir siglos cazando en la selva profunda, se vuelve tan inmensa y pesada que deja de desplazarse y elige un claro del bosque para reposar durante décadas.",
    subtituloDerecha: "El tronco que respira",
    parrafos: [
      "Con el paso de los años, la humedad amazónica cubre su lomo de musgos, helechos, hongos y orquídeas hasta volverla completamente indistinguible de un gigantesco árbol caído. Cuentan los cazadores que quien se sienta a descansar sobre su espalda o la pisa sin saberlo siente un leve temblor bajo las botas antes de descubrir que el bosque entero acaba de despertar.",
      "Para los pueblos amazónicos, la Sachamama simboliza la paciencia y la memoria de la selva primaria: todo lo que parece quieto en el monte está en realidad latiendo, observando y sosteniendo el equilibrio de la vida.",
    ],
    cita: "“En la selva profunda, incluso un tronco cubierto de musgo y orquídeas puede estar respirando.”",
    fichaTitulo: "Ficha del Mito · La Sachamama",
    fichaDatos: [
      { etiqueta: "Nombre", valor: "Del quechua sacha (monte) + mama (madre)." },
      { etiqueta: "Camuflaje", valor: "Cuerpo cubierto de musgo, helechos y lianas." },
      { etiqueta: "Simbolismo", valor: "Fuerza primordial y memoria viva del bosque antiguo." },
    ],
    seoKeywords: ["La Sachamama", "leyenda de la Sachamama", "madre del monte", "serpiente mítica Amazonía"],
  },
  {
    slug: "el-mapinguari",
    numero: "06",
    paginaIzq: "12",
    paginaDer: "13",
    seccion: "Colosos del Bosque",
    subseccion: "Padre Monte",
    titulo: "EL MAPINGUARI",
    bajada: "La bestia colosal cubierta de pelaje rojizo que castiga a los depredadores y protege los secretos de la selva virgen.",
    img: "/edicion-mitos/el-mapinguari.jpg",
    imgAlt: "Ilustración editorial de El Mapinguari entre helechos amazónicos",
    intro:
      "Entre madereros, castañeros y cazadores de la Amazonía occidental, pocos nombres imponen tanto silencio como el del Mapinguari —también llamado Padre Monte—. Se lo describe como una criatura gigantesca, más alta que cualquier hombre, cubierta de un pelaje largo y rojizo enmarañado con ramas secas, y rodeada de un olor penetrante que anuncia su presencia antes de que rompa la maleza.",
    subtituloDerecha: "Memoria ancestral de un gigante",
    parrafos: [
      "Las leyendas aseguran que su piel es tan gruesa como la corteza de un árbol centenario y que su grito retumba entre las quebradas como un trueno seco. No ataca al poblador humilde que caza para su familia, pero persigue sin tregua a quienes talan sin permiso o destruyen el bosque por ambición.",
      "Lo más fascinante es que varios paleontólogos y antropólogos han señalado un eco real detrás del mito: su descripción coincide de manera asombrosa con el megaterio, el perezoso gigante que caminó por Sudamérica y convivió con los primeros pobladores humanos hace miles de años.",
    ],
    cita: "“Cuando el aire del monte se vuelve espeso y las ramas crujen sin viento, el Padre Monte está vigilando.”",
    fichaTitulo: "Ficha del Mito · El Mapinguari",
    fichaDatos: [
      { etiqueta: "Otros nombres", valor: "Padre Monte, Guardián de la Selva Virgen." },
      { etiqueta: "Rasgo distintivo", valor: "Gran estatura, pelaje rojizo y olor penetrante." },
      { etiqueta: "Vínculo histórico", valor: "Asociado a la memoria oral del perezoso gigante prehistórico." },
    ],
    seoKeywords: ["El Mapinguari", "Padre Monte", "leyenda del Mapinguari", "mitos de Ucayali"],
  },
  {
    slug: "el-motelo-mama",
    numero: "07",
    paginaIzq: "14",
    paginaDer: "15",
    seccion: "Colosos del Bosque",
    subseccion: "La Isla Viviente",
    titulo: "EL MOTELO MAMA",
    bajada: "La tortuga colosal tan antigua que sobre su caparazón creció un parche entero de selva con árboles, lianas y aves.",
    img: "/edicion-mitos/el-motelo-mama.jpg",
    imgAlt: "Ilustración editorial de El Motelo Mama con bosque sobre su caparazón",
    intro:
      "Hermana espiritual de la Sachamama y protectora de las tortugas terrestres de la Amazonía, la Motelo Mama es una tortuga mítica de dimensiones descomunales. Permanece inmóvil durante generaciones enteras en rincones apartados del bosque, tan quieta que el suelo fértil se acumula sobre su caparazón hasta que brotan helechos, arbustos y árboles completos.",
    subtituloDerecha: "Cuando el bosque camina",
    parrafos: [
      "Cuentan los ancianos que algunos viajeros han acampado sobre lo que creían una pequeña colina cubierta de vegetación, sin sospechar que descansaban sobre el lomo de la madre de los motelos. Solo cuando la tierra se estremece lentamente y las copas de los árboles se inclinan, comprenden que están frente a una criatura sagrada.",
      "Según la leyenda, cuando una zona de la selva sufre incendios o depredación excesiva, la Motelo Mama despierta de su largo sueño, recoge a los animales pequeños bajo su sombra y se traslada hacia tierras más tranquilas, llevándose consigo la fertilidad del lugar.",
    ],
    cita: "“Donde el bosque es respetado, la Motelo Mama duerme en paz y hace florecer la tierra a su alrededor.”",
    fichaTitulo: "Ficha del Mito · El Motelo Mama",
    fichaDatos: [
      { etiqueta: "Especie símbolo", valor: "Motelo (tortuga terrestre amazónica)." },
      { etiqueta: "Rasgo mágico", valor: "Un ecosistema entero de árboles crece sobre su caparazón." },
      { etiqueta: "Enseñanza", valor: "Cuidar el hábitat para que la abundancia no abandone el monte." },
    ],
    seoKeywords: ["El Motelo Mama", "leyenda del Motelo Mama", "tortuga mítica selva", "mitos amazónicos"],
  },
  {
    slug: "la-ayaymama",
    numero: "08",
    paginaIzq: "16",
    paginaDer: "17",
    seccion: "Folclore Nocturno",
    subseccion: "Voces de la Madrugada",
    titulo: "LA AYAYMAMA",
    bajada: "El canto melancólico que atraviesa las noches de luna llena y recuerda la historia de dos niños perdidos en la espesura.",
    img: "/edicion-mitos/noche-selva.jpg",
    imgAlt: "Ilustración editorial de La Ayaymama posada bajo la luna llena",
    intro:
      "Quien ha escuchado alguna vez el canto del ave ayaymama (Nyctibius) en una noche clara de la selva difícilmente lo olvida: una secuencia de notas descendentes y dolientes que suena exactamente como una voz humana llamando “¡ay, ay, mamá!”. De ese lamento nocturno nació una de las leyendas más conmovedoras de la Amazonía peruana.",
    subtituloDerecha: "Los niños que se volvieron alas",
    parrafos: [
      "Relatan los antiguos que, tras una epidemia o una desgracia familiar en una comunidad remota, dos hermanos pequeños quedaron solos en medio de la espesura. Caminaron durante días llamando a su madre entre lágrimas hasta que sus fuerzas se agotaron bajo un árbol inmenso.",
      "Compadecido de su dolor, el espíritu del bosque los transformó en aves nocturnas de plumaje mimético para que jamás volvieran a sufrir hambre, frío ni soledad. Desde entonces, cada vez que sale la luna llena sobre Ucayali, se posan en las ramas altas y su canto atraviesa la neblina recordando a las familias el valor del cuidado y el amor materno.",
    ],
    cita: "“El canto del ayaymama recuerda que la selva guarda memoria de todo lo que ocurre bajo su sombra.”",
    fichaTitulo: "Ficha del Mito · La Ayaymama",
    fichaDatos: [
      { etiqueta: "Ave real", valor: "Nictibio común (Nyctibius), maestro del camuflaje nocturno." },
      { etiqueta: "Momento", valor: "Noches despejadas y lunas llenas en toda la Amazonía." },
      { etiqueta: "Significado", valor: "Ternura, nostalgia y protección hacia los niños." },
    ],
    seoKeywords: ["La Ayaymama", "leyenda de la Ayaymama", "ave ayaymama selva peruana", "mitos de Pucallpa"],
  },
  {
    slug: "la-runa-mula",
    numero: "09",
    paginaIzq: "18",
    paginaDer: "19",
    seccion: "Folclore Nocturno",
    subseccion: "El Hechizo de Luna Llena",
    titulo: "LA RUNA MULA",
    bajada: "Nacida en tiempos de los primeros misioneros, su galope nocturno y sus relinchos helaban la sangre de los pueblos amazónicos.",
    img: "/edicion-mitos/la-runa-mula.jpg",
    imgAlt: "Ilustración editorial de La Runa Mula galopando bajo la luna llena",
    intro:
      "La Runa Mula es una de las criaturas más inquietantes del folclore amazónico. La leyenda se remonta a la época de los primeros misioneros españoles en la selva: se contaba que cuando una mujer casada o prometida se veía envuelta en amores prohibidos, un extraño hechizo la transformaba en las noches de luna llena en un ser sobrenatural con cuerpo de mula y cabeza y pecho de mujer.",
    subtituloDerecha: "El galope y la curación del hechizo",
    parrafos: [
      "Bajo el encantamiento, la criatura deambulaba sin rumbo fijo por los pueblos y caseríos, asustando a los habitantes con sus espeluznantes relinchos, el estruendo de sus cascos y chispas que brotaban en la oscuridad. Al escucharla pasar, los vecinos sabían que un secreto prohibido rondaba la comunidad.",
      "Cuando la luna comenzaba a bajar, los más valientes seguían el rastro del animal encantado para descubrir a qué casa regresaba antes del amanecer. Según la tradición, la única forma de liberar a la mujer de la maldición era acudir a un buen curandero, quien mediante baños de plantas medicinales y sesiones de ayahuasca rompía definitivamente el hechizo.",
    ],
    cita: "“Solo los baños de plantas y la sabiduría del curandero podían quebrar el galope nocturno de la Runa Mula.”",
    fichaTitulo: "Ficha del Mito · La Runa Mula",
    fichaDatos: [
      { etiqueta: "Origen", valor: "Época colonial, tras la llegada de los primeros misioneros." },
      { etiqueta: "Aparición", valor: "Noches de luna llena en calles solitarias y caseríos." },
      { etiqueta: "Cómo se rompe", valor: "Baños de plantas y ritual de curación con ayahuasca." },
    ],
    seoKeywords: ["La Runa Mula", "leyenda de la Runa Mula", "Runamula selva peruana", "mitos de Ucayali"],
  },
];

export function capituloPorSlug(slug: string): CapituloMito | undefined {
  return CAPITULOS_MITOS.find((c) => c.slug === slug);
}

export function indiceCapituloPorSlug(slug?: string): number {
  if (!slug) return 0;
  const i = CAPITULOS_MITOS.findIndex((c) => c.slug === slug);
  // 0 es Portada, 1..9 son los 9 mitos
  return i >= 0 ? i + 1 : 0;
}
