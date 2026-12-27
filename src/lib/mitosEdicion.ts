// Fuente única de verdad para la Edición Especial Nº 02 de la Revista De la Selva:
// "May Yushin · Mitos y Leyendas de la Selva".
// Cada capítulo funciona a la vez como:
//  1) Doble página dentro del libro (/revista/mitos-y-leyendas)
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
  /** Reportaje extendido de 4 páginas (2 dobles páginas, estilo reportaje central de revista). */
  segundoPliego?: {
    paginaIzq: string;
    paginaDer: string;
    subtituloIzq: string;
    parrafosIzq: string[];
    subtituloDer: string;
    parrafosDer: string[];
    citaFinal: string;
  };
};

export const CAPITULOS_MITOS: CapituloMito[] = [
  {
    slug: "el-chullachaqui",
    numero: "01",
    paginaIzq: "02",
    paginaDer: "03",
    seccion: "Bestiario · El Monte",
    subseccion: "El Engaño de la Trocha",
    titulo: "EL CHULLACHAQUI",
    bajada: "Camina con el rostro de alguien que quieres y te llama por tu nombre. Solo sus pies desiguales delatan que el monte te está probando.",
    img: "/edicion-mitos/chullachaqui-tunche.jpg",
    imgAlt: "Ilustración editorial de El Chullachaqui en un sendero de la selva",
    intro:
      "En el monte cerrado de Ucayali, nadie se pierde de golpe: uno se pierde paso a paso, confiado. Los mitayeros y chacareros cuentan siempre lo mismo. Vas por la trocha conocida y de pronto aparece un primo, un vecino o un amigo de infancia que te hace señas entre las raíces de lupuna: «Ven por acá, más allá hay buena caza». Habla igual, ríe igual y camina despacio para que lo sigas.",
    subtituloDerecha: "Mirar siempre las huellas",
    parrafos: [
      "Lo sigues diez minutos, luego media hora, hasta que el canto de los pájaros cambia y el sendero que conocías de memoria ya no existe. Recién entonces bajas la mirada al barro húmedo y te hiela la espalda: una huella es humana, pero la otra es de venado, de cabra o apunta hacia atrás. Chulla es desigual; chaqui es pie. Estás frente al Chullachaqui.",
      "Los mayores dicen que no engaña por crueldad gratuita, sino para cobrarle el descuido a quien entra al bosque creyéndose dueño de todo. Quien caza con medida y pide permiso vuelve a casa; quien entra con soberbia termina dando vueltas en el mismo claro hasta que cae la tarde. Por eso, en la selva, la primera regla se aprende de niño: antes de seguir a cualquiera, mira siempre sus pisadas.",
    ],
    cita: "“En el monte no te pierdes por falta de mapa: te pierdes cuando olvidas mirar las huellas del que va adelante.”",
    fichaTitulo: "Ficha del Mito · El Chullachaqui",
    fichaDatos: [
      { etiqueta: "Dónde aparece", valor: "Trochas lejanas, purmas cerradas y raíces de lupuna." },
      { etiqueta: "La señal", valor: "Un pie humano y el otro de venado o volteado hacia atrás." },
      { etiqueta: "Regla del bosque", valor: "Pedir permiso al entrar y no seguir voces sin mirar el suelo." },
    ],
    seoKeywords: ["El Chullachaqui", "leyenda del Chullachaqui", "mitos de Pucallpa", "duende de la selva"],
  },
  {
    slug: "el-tunche",
    numero: "02",
    paginaIzq: "04",
    paginaDer: "05",
    seccion: "Bestiario · La Noche",
    subseccion: "El Silbido que Engaña",
    titulo: "EL TUNCHE",
    bajada: "Nadie logra describir su rostro con certeza, porque al Tunche no se le ve: se le escucha cuando la noche se queda sin viento.",
    img: "/edicion-mitos/el-tunche.jpg",
    imgAlt: "Ilustración editorial de El Tunche en un camino nocturno de la selva",
    intro:
      "Hay madrugadas en los caseríos de Ucayali en que los perros dejan de ladrar al mismo tiempo y el aire se vuelve frío de golpe. Entonces cruza la oscuridad un silbido fino, largo y helado: «fin… fin… fin…». No suena como un pájaro ni como una persona. Quien ha crecido en la selva reconoce el timbre en el primer segundo y baja la voz sin que nadie se lo pida.",
    subtituloDerecha: "Cuando suena lejos, está cerca",
    parrafos: [
      "El Tunche es un alma errante que recorre los caminos rurales y los bordes de las quebradas sin descanso. Su truco más temido es el engaño de la distancia: cuando el silbido parece venir del otro lado del monte, en realidad está rondando a pocos pasos; cuando retumba fuerte junto al oído, ya se está marchando. A veces imita la voz de un familiar ausente para que abras la puerta o te detengas en la trocha.",
      "La advertencia de los abuelos no admite discusión: jamás le silbes de vuelta, no te burles ni lo insultes para hacerte el valiente. Quien lo provoca amanece con fiebre, susto o la mente extraviada. Al Tunche se le deja pasar en silencio, porque la noche en la selva tiene sus propios dueños y el respeto es la única linterna que nunca se apaga.",
    ],
    cita: "“Cuando el silbido del Tunche parece venir de lejos, guarda silencio: ya está caminando a tu espalda.”",
    fichaTitulo: "Ficha del Mito · El Tunche",
    fichaDatos: [
      { etiqueta: "Dónde aparece", valor: "Caminos solitarios, puertos y bordes de quebrada de noche." },
      { etiqueta: "La señal", valor: "Silbido agudo («fin… fin…») que invierte la distancia real." },
      { etiqueta: "Regla de la noche", valor: "No responderle, no imitarlo y seguir el paso en calma." },
    ],
    seoKeywords: ["El Tunche", "leyenda del Tunche", "silbido del Tunche", "mitos de la selva peruana"],
  },
  {
    slug: "la-yacumama",
    numero: "03",
    paginaIzq: "06",
    paginaDer: "07",
    seccion: "Aguas Encantadas",
    subseccion: "La Madre del Agua",
    titulo: "LA YACUMAMA",
    bajada: "Yaku es agua y mama es madre. En las cochas más quietas duerme una boa tan inmensa que su paso abre quebradas nuevas.",
    img: "/edicion-mitos/yacumama-agua.jpg",
    imgAlt: "Ilustración editorial de La Yacumama bajo una laguna amazónica",
    intro:
      "Todo pescador de Pucallpa conoce alguna cocha donde el agua parece un espejo negro y nadie echa la red sin pensarlo dos veces. No es miedo al río: es respeto. Bajo esa superficie inmóvil, dice la tradición amazónica, vive la Yacumama —la madre del agua—, una anaconda colosal de decenas de metros cuyo cuerpo, al arrastrarse en época de creciente, abre canales y derriba árboles a su paso.",
    subtituloDerecha: "Cuando la laguna se defiende",
    parrafos: [
      "Cuentan que la Yacumama no molesta a quien pesca lo justo para su mesa. Pero cuando entra un forastero con codicia o alguien hace bulla faltándole el respeto a una laguna encantada, el cielo despejado se cierra de golpe, el agua empieza a hervir en remolinos y una tormenta repentina vuelca la canoa. Por eso los mayores soplan humo de tabaco sobre la orilla y piden permiso antes de remar.",
      "Ese mundo sumergido también lo habitan El Yacuruna —señor de las ciudades bajo el agua que navega sobre caimanes negros— y La Yara, la sirena de voz hipnótica que espera al caer la tarde. Distintas figuras para un mismo recordatorio: el río no es solo agua que corre, es un ser vivo que sabe quién lo cuida y quién viene a saquearlo.",
    ],
    cita: "“Si el agua de una cocha quieta empieza a hervir sin viento, recoge los remos: la madre del agua está despierta.”",
    fichaTitulo: "Ficha del Mito · La Yacumama",
    fichaDatos: [
      { etiqueta: "Dónde habita", valor: "Cochas vírgenes, meandros hondos y remolinos del Ucayali." },
      { etiqueta: "La señal", valor: "Oleaje repentino sin brisa y nubes negras en pleno sol." },
      { etiqueta: "Reino del agua", valor: "Comparte las profundidades con El Yacuruna y La Yara." },
    ],
    seoKeywords: ["La Yacumama", "leyenda de la Yacumama", "Yacuruna", "La Yara", "mitos del río Ucayali"],
  },
  {
    slug: "el-bufeo-colorado",
    numero: "04",
    paginaIzq: "08",
    paginaDer: "09",
    seccion: "Leyenda del Río",
    subseccion: "El Forastero de Blanco",
    titulo: "EL BUFEO COLORADO",
    bajada: "Cuando cae la tarde sobre Yarinacocha, su lomo rosado rompe el agua. En noches de fiesta, cuentan los puertos, baja a bailar vestido de blanco.",
    img: "/edicion-mitos/bufeo-fiesta.jpg",
    imgAlt: "Ilustración editorial de El Bufeo Colorado saltando al atardecer",
    intro:
      "Quien ha navegado al atardecer por el Ucayali o los canales de Yarinacocha conoce ese instante mágico en que el agua se abre sin ruido y asoma el lomo rosado del bufeo colorado (Inia geoffrensis). Respira hondo, te mira un segundo y vuelve a hundirse. De esa presencia casi humana nació la leyenda más romántica y traviesa de los puertos amazónicos.",
    subtituloDerecha: "El secreto bajo el sombrero",
    parrafos: [
      "Cuentan en las comunidades ribereñas que, cuando hay fiesta patronal y suena la música junto al río, el bufeo deja el agua y llega al baile convertido en un forastero apuesto, elegante y gran bailarín. Viste siempre de blanco impecable, invita tragos, conquista con su conversación y lleva un sombrero que jamás se quita —porque debajo esconde el orificio por donde respira en el río—.",
      "Justo antes de que cante el primer gallo y claree el horizonte, el desconocido se despide con prisa, camina hacia el puerto y se sumerge de nuevo en la corriente oscura. Más allá del encanto del relato, el mito protegió durante siglos al delfín rosado: la gente evitaba lastimarlo por temor y respeto a su poder espiritual.",
    ],
    cita: "“Cuando el forastero de blanco no se quita el sombrero en toda la noche, es el río entero el que está bailando en la fiesta.”",
    fichaTitulo: "Ficha & Conservación · Bufeo Colorado",
    fichaDatos: [
      { etiqueta: "Especie real", valor: "Inia geoffrensis (delfín rosado de agua dulce)." },
      { etiqueta: "El detalle", valor: "Nunca se quita el sombrero porque oculta su espiráculo." },
      { etiqueta: "Hoy en Ucayali", valor: "Especie vulnerable; emblema del ecoturismo en Yarinacocha." },
    ],
    seoKeywords: ["El Bufeo Colorado", "leyenda del Bufeo Colorado", "delfín rosado Pucallpa", "Yarinacocha"],
  },
  {
    slug: "la-sachamama",
    numero: "05",
    paginaIzq: "10",
    paginaDer: "11",
    seccion: "Reportaje Central",
    subseccion: "El Bosque que Respira",
    titulo: "LA SACHAMAMA",
    bajada: "Sacha es selva y mama es madre. En lo más profundo del bosque duerme una serpiente tan antigua que los árboles crecieron sobre su cuerpo.",
    img: "/edicion-mitos/sachamama-bosque.jpg",
    imgAlt: "Ilustración editorial de La Sachamama cubierta de musgo en la selva",
    intro:
      "Hay lugares de la selva donde el silencio pesa distinto. Los guías y cazadores lo describen igual: entras a una zona de bosque primario, de árboles tan altos que la luz llega verde y filtrada, y de pronto los pájaros dejan de cantar. No hay viento, pero las hojas se mueven. El suelo, cubierto de raíces y musgo, parece tibio.",
    subtituloDerecha: "La serpiente cubierta de bosque",
    parrafos: [
      "Ahí, dice la tradición amazónica, duerme la Sachamama: la madre de la selva. Una serpiente colosal, tan grande y tan vieja que lleva siglos quieta en el mismo sitio. Sobre su lomo crecieron arbustos, lianas y hasta árboles enteros. Su piel se confunde con la corteza y la tierra, de modo que quien camina por ahí puede estar pisándola sin saberlo.",
      "Cuentan que su cabeza es enorme, con ojos que brillan como brasas cuando se abren, y que su aliento es tan fuerte que puede atraer a los animales y a las personas hacia su boca sin que se den cuenta. Los relatos hablan de cazadores que sintieron una atracción rara, unas ganas de seguir caminando hacia un punto del bosque, y que solo se salvaron porque un compañero los jaló de vuelta o porque recordaron la advertencia de los viejos.",
    ],
    cita: "“No hay viento, pero las hojas se mueven. El suelo, cubierto de raíces y musgo, parece tibio.”",
    segundoPliego: {
      paginaIzq: "12",
      paginaDer: "13",
      subtituloIzq: "La madre que no se debe despertar",
      parrafosIzq: [
        "La Sachamama no persigue a nadie: ella simplemente está, sosteniendo el equilibrio del bosque. En la cosmovisión de los pueblos amazónicos, es la madre de todos los seres de la selva: de los animales, de las plantas medicinales, de los espíritus del monte. Mientras ella duerme, la selva vive. Si algún día despierta y se mueve, dicen, la tierra temblará y el bosque entero cambiará de lugar.",
        "Por eso la regla es clara: si en el monte encuentras un lugar donde todo está demasiado quieto, donde el suelo parece moverse despacio o donde los animales no se acercan, no te quedes. Sal en silencio, sin correr, sin hacer bulla. Despertarla sería una desgracia para todos.",
        "También se le atribuye la abundancia: donde duerme la Sachamama, la caza es buena, las plantas curan y el agua nunca falta. Es su manera de cuidar a sus hijos, siempre que sus hijos la cuiden a ella. Quien destruye el bosque por ambición, en cambio, se arriesga a que la madre se canse de dormir.",
      ],
      subtituloDer: "Un mito que defiende el bosque",
      parrafosDer: [
        "Hoy, cuando la deforestación avanza sobre Ucayali y cada año se pierden miles de hectáreas de bosque, la Sachamama se lee distinto. Lo que los abuelos contaban como leyenda, hoy suena a advertencia: la selva es un ser vivo, enorme y antiguo, que nos sostiene mientras la dejemos en paz.",
        "Quizás por eso su historia se sigue contando en las comunidades, en las escuelas y en las noches de fogata. Porque en el fondo, todos en la selva entienden el mensaje: bajo nuestros pies, entre las raíces y la tierra húmeda, duerme una madre. Y a una madre que duerme, se la respeta.",
      ],
      citaFinal: "“Bajo nuestros pies, entre las raíces y la tierra húmeda, duerme una madre. Y a una madre que duerme, se la respeta.”",
    },
    fichaTitulo: "Ficha del Mito · La Sachamama",
    fichaDatos: [
      { etiqueta: "Significado", valor: "Del quechua sacha (selva) + mama (madre)." },
      { etiqueta: "La señal", valor: "Silencio súbito en el bosque primario y suelo tibio bajo el musgo." },
      { etiqueta: "Regla del monte", valor: "Salir en silencio, sin correr y sin hacer bulla." },
    ],
    seoKeywords: ["La Sachamama", "leyenda de la Sachamama", "serpiente dormida selva", "madre del monte Ucayali"],
  },
  {
    slug: "el-mapinguari",
    numero: "06",
    paginaIzq: "14",
    paginaDer: "15",
    seccion: "Colosos del Bosque",
    subseccion: "Padre Monte",
    titulo: "EL MAPINGUARI",
    bajada: "Antes de verlo, el aire se vuelve espeso y las ramas crujen sin viento. Es el gigante que castiga a quienes depredan la selva sin medida.",
    img: "/edicion-mitos/el-mapinguari.jpg",
    imgAlt: "Ilustración editorial de El Mapinguari entre helechos amazónicos",
    intro:
      "Entre madereros, castañeros y cazadores de la Amazonía occidental, hay un nombre que todavía hace bajar la voz alrededor de la fogata: el Mapinguari, conocido también como Padre Monte. Los relatos lo pintan más alto que cualquier hombre, cubierto de un pelaje largo y rojizo enredado con ramas secas, y rodeado de un olor penetrante que se siente mucho antes de que rompa la maleza.",
    subtituloDerecha: "El eco de un gigante prehistórico",
    parrafos: [
      "Quienes juran haberlo escuchado cuentan que su grito retumba entre las quebradas como un trueno seco y que su piel es tan dura como la corteza de un árbol centenario. No molesta al poblador humilde que entra al monte por sustento, pero persigue sin tregua a los cazadores furtivos y a quienes talan por pura ambición, dejándolos sin rumbo hasta que abandonan la espesura.",
      "Lo más asombroso es que varios paleontólogos y antropólogos encuentran una raíz real detrás del mito: su estatura, sus garras curvas y su pelaje rojizo coinciden con el megaterio, el perezoso gigante que caminó por Sudamérica y convivió con los primeros pueblos humanos hace miles de años. La selva, parece, nunca olvida lo que vio.",
    ],
    cita: "“Cuando el aire del monte se vuelve espeso y las ramas crujen sin viento, el Padre Monte está vigilando.”",
    fichaTitulo: "Ficha del Mito · El Mapinguari",
    fichaDatos: [
      { etiqueta: "Otros nombres", valor: "Padre Monte, Guardián de la Selva Virgen." },
      { etiqueta: "La señal", valor: "Olor penetrante en el aire y un rugido seco entre las quebradas." },
      { etiqueta: "Raíz histórica", valor: "Asociado a la memoria oral del perezoso gigante sudamericano." },
    ],
    seoKeywords: ["El Mapinguari", "Padre Monte", "leyenda del Mapinguari", "mitos de Ucayali"],
  },
  {
    slug: "el-motelo-mama",
    numero: "07",
    paginaIzq: "16",
    paginaDer: "17",
    seccion: "Colosos del Bosque",
    subseccion: "La Isla Viviente",
    titulo: "EL MOTELO MAMA",
    bajada: "Hay pequeñas colinas en la Amazonía que en realidad no son cerros: son el caparazón de una tortuga milenaria que carga un bosque entero.",
    img: "/edicion-mitos/el-motelo-mama.jpg",
    imgAlt: "Ilustración editorial de El Motelo Mama con bosque sobre su caparazón",
    intro:
      "Hermana espiritual de la Sachamama y madre de todas las tortugas terrestres de la selva, la Motelo Mama es una criatura tan antigua que el tiempo parece no correr para ella. Permanece inmóvil durante generaciones en rincones apartados del bosque, tan quieta que la tierra fértil se acumula sobre su caparazón gigante hasta que brotan helechos, lianas, orquídeas y árboles enteros.",
    subtituloDerecha: "Cuando el bosque decide mudarse",
    parrafos: [
      "Los ancianos cuentan historias de viajeros que armaron campamento sobre lo que creían una loma fresca cubierta de sombra, sin imaginar que estaban durmiendo sobre el lomo de la madre de los motelos. Solo cuando el suelo se inclina con un crujido lento y las copas de los árboles se desplazan, comprenden que están pisando un ser vivo sagrado.",
      "Dice la tradición que cuando una zona de la selva sufre incendios, venenos o depredación sin freno, la Motelo Mama despierta de su largo sueño, cobija a los animales pequeños bajo su sombra y camina lentamente hacia tierras más tranquilas, llevándose consigo la abundancia del lugar. Donde el bosque es respetado, en cambio, ella duerme en paz y todo florece.",
    ],
    cita: "“Si una zona del bosque es maltratada sin piedad, la Motelo Mama despierta y se lleva la vida a otro lugar.”",
    fichaTitulo: "Ficha del Mito · El Motelo Mama",
    fichaDatos: [
      { etiqueta: "Símbolo", valor: "Madre protectora del motelo (tortuga terrestre amazónica)." },
      { etiqueta: "Rasgo mágico", valor: "Lleva un ecosistema vivo de árboles y aves sobre su espalda." },
      { etiqueta: "Enseñanza", valor: "La abundancia solo permanece donde se cuida la tierra." },
    ],
    seoKeywords: ["El Motelo Mama", "leyenda del Motelo Mama", "tortuga mítica selva", "mitos amazónicos"],
  },
  {
    slug: "la-ayaymama",
    numero: "08",
    paginaIzq: "18",
    paginaDer: "19",
    seccion: "Folclore Nocturno",
    subseccion: "El Llanto bajo la Luna",
    titulo: "LA AYAYMAMA",
    bajada: "Quien escucha su canto en una noche clara de Ucayali nunca lo olvida: suena exactamente como un niño llamando a su madre entre los árboles.",
    img: "/edicion-mitos/noche-selva.jpg",
    imgAlt: "Ilustración editorial de La Ayaymama posada bajo la luna llena",
    intro:
      "En las noches despejadas de luna llena, cuando los caseríos ya apagaron las luces y solo queda el rumor del río, baja desde las ramas más altas un lamento que estremece incluso a los más curtidos: «¡ay, ay, mamá!». Es el canto real del ave ayaymama (Nyctibius), un pájaro nocturno tan mimético que de día parece la punta seca de una rama rota.",
    subtituloDerecha: "Los hermanos que se volvieron alas",
    parrafos: [
      "La leyenda explica ese llanto con una historia de ternura y pérdida. Cuentan que, hace mucho tiempo, dos hermanos pequeños quedaron solos en el monte tras una desgracia familiar. Caminaron durante días llamando a su madre por la espesura, sin comida ni abrigo, hasta que sus fuerzas se apagaron bajo un árbol inmenso.",
      "Compadecido de su dolor, el espíritu del bosque los transformó en aves nocturnas para que nunca volvieran a pasar hambre, frío ni miedo. Desde entonces, cada vez que sale la luna llena sobre la Amazonía, se posan en lo alto de la copa y su canto atraviesa la neblina recordándonos que la selva guarda memoria de cada lágrima y del valor sagrado de cuidar a los niños.",
    ],
    cita: "“El canto del ayaymama recuerda que la selva guarda memoria de todo lo que ocurre bajo su sombra.”",
    fichaTitulo: "Ficha del Mito · La Ayaymama",
    fichaDatos: [
      { etiqueta: "Ave real", valor: "Nictibio común (Nyctibius), maestro del camuflaje nocturno." },
      { etiqueta: "Cuándo se oye", valor: "Noches claras y lunas llenas en los bosques de Ucayali." },
      { etiqueta: "Corazón del mito", valor: "Ternura, nostalgia y protección hacia los más pequeños." },
    ],
    seoKeywords: ["La Ayaymama", "leyenda de la Ayaymama", "ave ayaymama selva peruana", "mitos de Pucallpa"],
  },
  {
    slug: "la-runa-mula",
    numero: "09",
    paginaIzq: "20",
    paginaDer: "21",
    seccion: "Folclore Nocturno",
    subseccion: "El Hechizo de Luna Llena",
    titulo: "LA RUNA MULA",
    bajada: "Su galope sacudía los caseríos en noches de luna llena. Nacida en tiempos de los primeros misioneros, solo el curandero podía romper su hechizo.",
    img: "/edicion-mitos/la-runa-mula.jpg",
    imgAlt: "Ilustración editorial de La Runa Mula galopando bajo la luna llena",
    intro:
      "En los pueblos antiguos de la selva, cuando los perros aullaban hacia la luna llena y se oía un galope desbocado golpeando la tierra húmeda, nadie se asomaba por la ventana. La leyenda de la Runa Mula nació con la llegada de los primeros misioneros españoles: se contaba que cuando una mujer casada o prometida caía en amores prohibidos, un extraño hechizo la transformaba de noche en una criatura con cuerpo de mula y cabeza y pecho de mujer.",
    subtituloDerecha: "El rastro al alba y la curación",
    parrafos: [
      "Bajo el encantamiento, la Runa Mula deambulaba sin rumbo por los caseríos y los bordes del monte, helando la sangre de los vecinos con relinchos espeluznantes y chispas que brotaban de sus cascos en la oscuridad. Al escucharla cruzar la calle vacía, la gente sabía en silencio que un secreto prohibido rondaba la comunidad.",
      "Cuando la luna empezaba a bajar, los más valientes se armaban de valor para seguir el rastro del animal encantado y ver hacia qué casa desaparecía antes del amanecer. Según la tradición, ni los rezos ni los regaños bastaban para salvarla: solo un buen curandero, mediante baños de plantas medicinales y sesiones de ayahuasca, lograba quebrar el hechizo y devolverle su paz.",
    ],
    cita: "“Solo los baños de plantas y la sabiduría del curandero podían quebrar el galope nocturno de la Runa Mula.”",
    fichaTitulo: "Ficha del Mito · La Runa Mula",
    fichaDatos: [
      { etiqueta: "Origen", valor: "Época colonial, tras la llegada de los primeros misioneros." },
      { etiqueta: "La aparición", valor: "Noches de luna llena, con relinchos y chispas en la trocha." },
      { etiqueta: "Cómo se cura", valor: "Baños de plantas medicinales y sesiones de ayahuasca." },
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
