// Fuente única de verdad para la Edición Especial Nº 02 de la Revista De la Selva:
// "May Yushin · Mitos y Leyendas de la Selva".
// Cada mito es un reportaje completo de 4 páginas (2 dobles páginas) que funciona a la vez como:
//  1) Capítulo del libro (/revista/mitos-y-leyendas)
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
  /** Subtítulo y párrafos de desarrollo de la segunda página. */
  subtituloDerecha: string;
  parrafos: string[];
  cita: string;
  fichaTitulo: string;
  fichaDatos: { etiqueta: string; valor: string }[];
  seoKeywords: string[];
  /** Segundo pliego (páginas 3 y 4 del reportaje). */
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
      "En el monte cerrado de Ucayali, nadie se pierde de golpe: uno se pierde paso a paso, confiado. Los mitayeros y chacareros lo describen siempre igual. Vas por una trocha que conoces desde niño y de pronto aparece un primo, un vecino o un viejo amigo entre las raíces de lupuna: «Ven por acá, más allá hay buena caza». Habla igual, ríe igual y camina despacio para que no te quedes atrás.",
    subtituloDerecha: "El instante en que el sendero se borra",
    parrafos: [
      "Lo sigues diez minutos, luego media hora, convencido de que estás a pocos pasos de la chacra. Pero el canto de los pájaros cambia, la luz cae más verde y los árboles conocidos desaparecen sin ruido. Recién entonces algo te inquieta, bajas la mirada al barro húmedo y te hiela la espalda.",
      "Una de sus pisadas es humana; la otra es pequeña, de venado, de cabra o volteada hacia atrás. En quechua, chulla significa desigual y chaqui significa pie. Cuando vuelves a levantar la vista para reclamarle, ya no hay nadie entre las hojas: solo una risa seca que se pierde en la espesura.",
    ],
    cita: "“En el monte no te pierdes por falta de mapa: te pierdes cuando olvidas mirar las huellas del que va adelante.”",
    segundoPliego: {
      paginaIzq: "04",
      paginaDer: "05",
      subtituloIzq: "El guardián que castiga la soberbia",
      parrafosIzq: [
        "En las comunidades de Pucallpa y las quebradas del Ucayali, los abuelos aclaran que el Chullachaqui no es un demonio simple ni un monstruo que persigue por maldad ciega. Es el cuidador de las plantas, los animales y los rincones intactos del bosque. Su rabia despierta cuando alguien entra a cazar más de lo que necesita, corta árboles por pura codicia o se burla de los espíritus del monte.",
        "También suele tentar a los niños que se alejan de casa al caer la tarde y a los viajeros que presumen de no temerle a la selva. Los relatos hablan de personas que vagaron días enteros dando vueltas en el mismo claro, escuchando las voces de sus familiares a pocos metros sin lograr salir, hasta que un curandero o una búsqueda con humo de tabaco rompió el encanto.",
        "Algunos cazadores cuentan que el Chullachaqui tiene sus propias chacras ocultas en el corazón de la purma, donde siembra plantas venenosas idénticas a las comestibles. Probar un fruto de su mano significa olvidar para siempre el camino de vuelta al pueblo.",
      ],
      subtituloDer: "La primera regla que se aprende en la selva",
      parrafosDer: [
        "Aunque hoy las carreteras y los motocarros acortaron distancias, nadie que entra al monte en Ucayali ignora el nombre del Chullachaqui. Sigue vivo en las advertencias de las madres, en las historias de campamento y en el gesto instintivo de pedir permiso antes de abrir una trocha nueva.",
        "Porque detrás del duende de pies desiguales hay una lección que no envejece: el bosque tiene sus propias leyes, y el que camina con humildad y ojos atentos siempre encuentra el camino de regreso a casa.",
      ],
      citaFinal: "“Quien entra al monte con respeto vuelve a casa; quien entra creyéndose dueño de todo, termina caminando en círculos.”",
    },
    fichaTitulo: "Ficha del Mito · El Chullachaqui",
    fichaDatos: [
      { etiqueta: "Significado", valor: "Del quechua chulla (desigual) + chaqui (pie)." },
      { etiqueta: "La señal", valor: "Un pie humano y el otro de venado, cabra o volteado hacia atrás." },
      { etiqueta: "Regla del bosque", valor: "Pedir permiso al entrar y mirar siempre las huellas en el barro." },
    ],
    seoKeywords: ["El Chullachaqui", "leyenda del Chullachaqui", "mitos de Pucallpa", "duende de la selva"],
  },
  {
    slug: "el-tunche",
    numero: "02",
    paginaIzq: "06",
    paginaDer: "07",
    seccion: "Bestiario · La Noche",
    subseccion: "El Silbido que Engaña",
    titulo: "EL TUNCHE",
    bajada: "Nadie logra describir su rostro con certeza, porque al Tunche no se le ve: se le escucha cuando la noche se queda sin viento.",
    img: "/edicion-mitos/el-tunche.jpg",
    imgAlt: "Ilustración editorial de El Tunche en un camino nocturno de la selva",
    intro:
      "Hay madrugadas en los caseríos de Ucayali en que los perros dejan de ladrar al mismo tiempo y el aire tibio de la noche se vuelve frío de golpe. Ni los grillos suenan. Entonces cruza la oscuridad un silbido fino, largo y helado: «fin… fin… fin…». No es un pájaro ni es un vecino regresando tarde. Quien ha crecido en la selva reconoce el timbre en el primer segundo y baja la voz sin que nadie se lo pida.",
    subtituloDerecha: "Cuando suena lejos, está cerca",
    parrafos: [
      "El Tunche es un espíritu errante que vaga por los caminos oscuros, los puertos solitarios y los bordes de las quebradas. Su truco más temido es el engaño del oído: cuando el silbido parece venir del otro lado del monte, en realidad está rondando a pocos pasos; cuando retumba fuerte junto a la ventana, ya se está alejando.",
      "A veces no se conforma con silbar. Quienes han caminado de noche por trochas rurales cuentan que puede imitar la voz exacta de un familiar ausente llamándote desde la sombra, solo para hacerte detener el paso o abrir la puerta de tu casa.",
    ],
    cita: "“Cuando el silbido del Tunche parece venir de lejos, guarda silencio: ya está caminando a tu espalda.”",
    segundoPliego: {
      paginaIzq: "08",
      paginaDer: "09",
      subtituloIzq: "El alma que nunca debe ser provocada",
      parrafosIzq: [
        "En las noches de lluvia o vela, los mayores cuentan que el Tunche es el espíritu de alguien que murió con cuentas pendientes o sin paz, condenado a recorrer los senderos que amó o temió en vida. Otros dicen que no es una sola ánima, sino el eco mismo de la noche amazónica probando el temple de los caminantes.",
        "La advertencia no admite discusión: jamás le silbes de vuelta, nunca te burles de su sonido ni le lances insultos para hacerte el valiente frente a tus amigos. Las historias de pueblo coinciden en el desenlace: quien lo desafía amanece con fiebre inexplicable, escalofríos o un susto profundo que solo un curandero sabe recoger.",
        "Incluso los pescadores que salen antes del alba prefieren remar en silencio cuando oyen el silbido cruzar la neblina del río. Saben que ignorarlo con calma es la forma más sabia de dejarlo seguir su ruta.",
      ],
      subtituloDer: "El respeto como única linterna",
      parrafosDer: [
        "Generación tras generación, el Tunche ha sido la frontera invisible entre el día que pertenece a la gente y la noche que pertenece a la selva. No necesita mostrarse con garras ni formas monstruosas: le basta un silbido para recordar lo pequeño que es el ser humano frente a la inmensidad del bosque oscuro.",
        "Por eso, si alguna madrugada en Pucallpa o camino a un caserío el aire se queda quieto y un silbido agudo corta el silencio, recuerda la enseñanza de los abuelos: guarda calma, no respondas y sigue tu camino con respeto.",
      ],
      citaFinal: "“Al Tunche no se le enfrenta ni se le imita: se le deja pasar en silencio, porque la noche tiene sus propios dueños.”",
    },
    fichaTitulo: "Ficha del Mito · El Tunche",
    fichaDatos: [
      { etiqueta: "Dónde aparece", valor: "Caminos solitarios, puertos y bordes de quebrada de madrugada." },
      { etiqueta: "La señal", valor: "Silbido agudo («fin… fin…») que invierte la distancia real." },
      { etiqueta: "Regla de la noche", valor: "No responderle, no burlarse y seguir el paso en calma." },
    ],
    seoKeywords: ["El Tunche", "leyenda del Tunche", "silbido del Tunche", "mitos de la selva peruana"],
  },
  {
    slug: "la-yacumama",
    numero: "03",
    paginaIzq: "10",
    paginaDer: "11",
    seccion: "Aguas Encantadas",
    subseccion: "La Madre del Agua",
    titulo: "LA YACUMAMA",
    bajada: "Yaku es agua y mama es madre. En las cochas más quietas duerme una boa tan inmensa que su paso abre quebradas nuevas.",
    img: "/edicion-mitos/yacumama-agua.jpg",
    imgAlt: "Ilustración editorial de La Yacumama bajo una laguna amazónica",
    intro:
      "Todo pescador de Pucallpa conoce alguna cocha donde el agua parece un espejo negro y nadie echa la red sin pensarlo dos veces. No es miedo al río: es respeto. Bajo esa superficie inmóvil, dice la tradición amazónica, vive la Yacumama —la madre del agua—, una anaconda colosal de decenas de metros cuyo cuerpo, al desplazarse en época de creciente, abre canales nuevos y derriba árboles a su paso.",
    subtituloDerecha: "Cuando la laguna se defiende",
    parrafos: [
      "Cuentan que la Yacumama no molesta a quien pesca lo justo para su mesa. Pero cuando entra un forastero con codicia, arroja dinamita o hace bulla faltándole el respeto a una cocha virgen, el cielo despejado se cierra de golpe, el agua empieza a hervir en remolinos y una tormenta repentina vuelca la canoa.",
      "Los viejos navegantes del Ucayali dicen que antes de salir a cazar, la serpiente absorbe agua con tal fuerza que las aves y los peces son arrastrados hacia su remolino. Por eso, al entrar a una laguna poco visitada, muchos soplan humo de tabaco sobre la orilla y piden permiso en voz baja antes de hundir el remo.",
    ],
    cita: "“Si el agua de una cocha quieta empieza a hervir sin viento, recoge los remos: la madre del agua está despierta.”",
    segundoPliego: {
      paginaIzq: "12",
      paginaDer: "13",
      subtituloIzq: "El Yacuruna y La Yara: el reino sumergido",
      parrafosIzq: [
        "La Yacumama no gobierna sola. En el imaginario amazónico, el fondo de los ríos y lagunas alberga ciudades luminosas donde habitan otros guardianes del agua. Uno de ellos es El Yacuruna, el señor de las profundidades, que navega de noche montado sobre un caimán negro y viste serpientes como collares para vigilar que nadie profane las cochas sagradas.",
        "Junto a él aparece La Yara, la sirena de los ríos amazónicos, dueña de una belleza hipnótica y una voz tan dulce que hace olvidar la hora a los pescadores solitarios al caer la tarde. Quien se deja seducir y se lanza tras ella no vuelve a pisar tierra firme.",
        "Aunque cada relato tiene su propio protagonista, todos comparten el mismo corazón: recordar a los pueblos ribereños que los ríos y lagunas no son depósitos sin fondo, sino territorios vivos con dueños que exigen equilibrio.",
      ],
      subtituloDer: "El río como ser vivo",
      parrafosDer: [
        "En Ucayali la vida entera gira en torno al agua: el pescado de la mesa, el viaje en peque-peque, la frescura de la tarde en Yarinacocha y Cashibococha. Que la leyenda de la Yacumama siga viva hoy no es casualidad.",
        "Cuando las aguas se contaminan o se pesca sin respetar las vedas, el antiguo mito vuelve a cobrar sentido literal: cuidar los ríos y cochas es cuidar la fuente misma de nuestra vida.",
      ],
      citaFinal: "“El río no es solo agua que corre: es un ser vivo que sabe quién lo cuida y quién viene a saquearlo.”",
    },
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
    paginaIzq: "14",
    paginaDer: "15",
    seccion: "Leyenda del Río",
    subseccion: "El Forastero de Blanco",
    titulo: "EL BUFEO COLORADO",
    bajada: "Cuando cae la tarde sobre Yarinacocha, su lomo rosado rompe el agua. En noches de fiesta, cuentan los puertos, baja a bailar vestido de blanco.",
    img: "/edicion-mitos/bufeo-fiesta.jpg",
    imgAlt: "Ilustración editorial de El Bufeo Colorado saltando al atardecer",
    intro:
      "Quien ha navegado al atardecer por el Ucayali o los canales de Yarinacocha conoce ese instante mágico en que el agua se abre sin ruido y asoma el lomo rosado del bufeo colorado (Inia geoffrensis). Respira hondo, te mira un segundo y vuelve a hundirse. De esa presencia casi humana nació la leyenda más romántica, misteriosa y traviesa de los puertos amazónicos.",
    subtituloDerecha: "El secreto bajo el sombrero",
    parrafos: [
      "Cuentan en las comunidades ribereñas que, cuando hay fiesta patronal y suena la música junto al río, el bufeo deja el agua y llega al baile convertido en un forastero apuesto, alto, elegante y gran bailarín. Viste siempre de blanco impecable, invita tragos y conquista con su conversación a las jóvenes del pueblo.",
      "Pero hay un detalle que jamás cambia: lleva puesto un sombrero de ala ancha que no se quita ni para bailar ni para saludar. Según la leyenda, debajo oculta el espiráculo —el orificio en lo alto de la cabeza— por donde respira cuando vuelve a ser delfín en el río.",
    ],
    cita: "“Cuando el forastero de blanco no se quita el sombrero en toda la noche, es el río entero el que está bailando en la fiesta.”",
    segundoPliego: {
      paginaIzq: "16",
      paginaDer: "17",
      subtituloIzq: "La huida antes del primer gallo",
      parrafosIzq: [
        "El visitante encanta a todos durante la madrugada, pero vigila siempre el cielo. Sabe que el primer rayo del alba rompe su transformación. Por eso, justo antes de que cante el gallo y claree el horizonte, se despide con prisa, camina hacia el puerto entre la neblina y se sumerge de nuevo en la corriente oscura.",
        "Muchas historias cuentan que alguna muchacha enamorada lo siguió hasta la orilla y solo alcanzó a ver el sombrero flotando sobre el agua y un lomo rosado alejándose hacia el centro de la cocha. En los pueblos antiguos, cuando una joven esperaba un hijo cuyo padre nadie conocía, los mayores sonreían con picardía y decían: «Seguro fue el bufeo».",
        "También existen versiones más oscuras que advierten sobre sus poderes para hechizar a quien nada solo al anochecer, recordando a los jóvenes no confiarse de las aguas hondas cuando cae el sol.",
      ],
      subtituloDer: "Un mito que protegió a una especie real",
      parrafosDer: [
        "Más allá de su encanto literario, la leyenda del Bufeo Colorado cumplió durante siglos una función ecológica extraordinaria: la gente evitaba pescarlo o lastimarlo por temor y respeto a su espíritu encantado.",
        "Hoy el delfín rosado amazónico es una especie vulnerable frente a la contaminación y la pesca incidental. En Pucallpa y Yarinacocha, verlo saltar libre al atardecer sigue siendo uno de los mayores tesoros vivos de nuestra selva.",
      ],
      citaFinal: "“Durante siglos el mito salvó al delfín rosado; hoy nos toca protegerlo porque sin él el río perdería su magia.”",
    },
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
    paginaIzq: "18",
    paginaDer: "19",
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
      paginaIzq: "20",
      paginaDer: "21",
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
    paginaIzq: "22",
    paginaDer: "23",
    seccion: "Colosos del Bosque",
    subseccion: "Padre Monte",
    titulo: "EL MAPINGUARI",
    bajada: "Antes de verlo, el aire se vuelve espeso y las ramas crujen sin viento. Es el gigante que castiga a quienes depredan la selva sin medida.",
    img: "/edicion-mitos/el-mapinguari.jpg",
    imgAlt: "Ilustración editorial de El Mapinguari entre helechos amazónicos",
    intro:
      "Entre madereros, castañeros y cazadores de la Amazonía occidental, hay un nombre que todavía hace bajar la voz alrededor de la fogata: el Mapinguari, conocido en Ucayali como Padre Monte. Los relatos lo pintan más alto que cualquier hombre, cubierto de un pelaje largo y rojizo enredado con ramas secas, y rodeado de un olor penetrante que se siente mucho antes de que rompa la maleza.",
    subtituloDerecha: "Un rugido que paraliza las quebradas",
    parrafos: [
      "Quienes aseguran haberlo sentido cerca describen un bramido seco que retumba entre los árboles como un trueno cercano. Dicen que su piel es tan dura como la corteza de un árbol centenario, capaz de resistir golpes y perdigones, y que camina erguido dejando huellas enormes en las cabeceras de los ríos.",
      "Pero el Padre Monte no ataca al poblador humilde que entra al bosque a buscar sustento para su familia. Su furia se desata contra quienes matan animales por diversión, envenenan quebradas o talan el monte virgen por pura codicia.",
    ],
    cita: "“Cuando el aire del monte se vuelve espeso y las ramas crujen sin viento, el Padre Monte está vigilando.”",
    segundoPliego: {
      paginaIzq: "24",
      paginaDer: "25",
      subtituloIzq: "El eco real de un gigante prehistórico",
      parrafosIzq: [
        "Durante décadas, los forasteros tomaron la historia del Mapinguari como pura fantasía de campamento. Sin embargo, a finales del siglo XX, varios paleontólogos y antropólogos notaron algo inquietante: cada detalle que describían los pueblos amazónicos coincidía con un animal real que sí existió en Sudamérica.",
        "Se trata del megaterio y otros perezosos terrestres gigantes: criaturas de más de dos metros de altura al erguirse, cubiertas de pelaje grueso rojizo, armadas con garras curvas para arrancar ramas, con una coraza de pequeños huesos bajo la piel y glándulas de olor fuerte para ahuyentar depredadores.",
        "Esos gigantes convivieron con los primeros pobladores humanos de la Amazonía hace miles de años. Es posible que la tradición oral haya conservado viva su silueta durante siglos, transformando la memoria de la megafauna en el guardián más temible del bosque.",
      ],
      subtituloDer: "El límite que nadie debería cruzar",
      parrafosDer: [
        "Sea memoria prehistórica o espíritu protector del monte, el Mapinguari sigue cumpliendo su papel en las historias de frontera entre Ucayali y Brasil: marcar un límite moral frente a la depredación.",
        "Cada vez que un grupo entra demasiado lejos en la selva virgen, el nombre del Padre Monte recuerda que el bosque tiene memoria larga y defensores que no duermen.",
      ],
      citaFinal: "“La selva nunca olvida lo que caminó bajo sus árboles: la memoria del gigante sigue vigilando el monte virgen.”",
    },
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
    paginaIzq: "26",
    paginaDer: "27",
    seccion: "Colosos del Bosque",
    subseccion: "La Isla Viviente",
    titulo: "EL MOTELO MAMA",
    bajada: "Hay pequeñas colinas en la Amazonía que en realidad no son cerros: son el caparazón de una tortuga milenaria que carga un bosque entero.",
    img: "/edicion-mitos/el-motelo-mama.jpg",
    imgAlt: "Ilustración editorial de El Motelo Mama con bosque sobre su caparazón",
    intro:
      "Hermana espiritual de la Sachamama y madre de todas las tortugas terrestres de la selva, la Motelo Mama es una criatura tan antigua que el tiempo parece no correr para ella. Permanece inmóvil durante generaciones enteras en rincones apartados del bosque, tan quieta que la tierra fértil se acumula sobre su caparazón gigante hasta que brotan helechos, lianas, orquídeas y árboles enteros.",
    subtituloDerecha: "La colina que amaneció en otro lugar",
    parrafos: [
      "Los ancianos cuentan historias de viajeros que armaron campamento sobre lo que creían una loma fresca cubierta de sombra, agradeciendo el suelo firme y la abundancia de frutos alrededor. Dormían tranquilos sin imaginar que estaban descansando sobre el lomo de la madre de los motelos.",
      "Solo cuando la tierra se inclinaba con un crujido lento, las hojas temblaban y las copas de los árboles comenzaban a desplazarse despacio entre la neblina, comprendían que no estaban sobre una colina cualquiera, sino frente a una criatura sagrada del monte.",
    ],
    cita: "“Hay colinas en la selva que no aparecen en ningún mapa porque, cada cierto siglo, cambian de lugar.”",
    segundoPliego: {
      paginaIzq: "28",
      paginaDer: "29",
      subtituloIzq: "Cuando el bosque decide mudarse",
      parrafosIzq: [
        "En la tradición amazónica, la Motelo Mama encarna la fertilidad silenciosa y el refugio de los animales pequeños. Bajo su caparazón encuentran sombra las aves, los insectos y los brotes tiernos que necesitan humedad para sobrevivir a los veranos más secos.",
        "Pero su paciencia tiene un límite. Cuentan los abuelos que cuando una zona de la selva sufre incendios, venenos o depredación sin freno, la Motelo Mama despierta de su largo sueño, recoge a las especies pequeñas bajo su sombra y camina lentamente hacia tierras más tranquilas.",
        "A su paso deja el territorio vacío y estéril, como prueba de que la abundancia no es eterna ni pertenece a quien la maltrata.",
      ],
      subtituloDer: "La paciencia de la tierra",
      parrafosDer: [
        "Hoy el motelo real —la tortuga terrestre amazónica— enfrenta amenazas constantes por el tráfico ilegal y la pérdida de su hábitat. Volver a leer la leyenda de su madre mítica nos devuelve la perspectiva que tenían los antiguos pobladores de Ucayali.",
        "Donde el bosque es cuidado con respeto, la Motelo Mama duerme en paz y todo florece a su alrededor; donde prima la destrucción, la vida simplemente se levanta y se marcha.",
      ],
      citaFinal: "“Si una zona del bosque es maltratada sin piedad, la Motelo Mama despierta y se lleva la vida a otro lugar.”",
    },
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
    paginaIzq: "30",
    paginaDer: "31",
    seccion: "Folclore Nocturno",
    subseccion: "El Llanto bajo la Luna",
    titulo: "LA AYAYMAMA",
    bajada: "Quien escucha su canto en una noche clara de Ucayali nunca lo olvida: suena exactamente como un niño llamando a su madre entre los árboles.",
    img: "/edicion-mitos/noche-selva.jpg",
    imgAlt: "Ilustración editorial de La Ayaymama posada bajo la luna llena",
    intro:
      "En las noches despejadas de luna llena, cuando los caseríos ya apagaron las luces y solo queda el rumor del río, baja desde las ramas más altas un lamento que estremece incluso a los más curtidos: «¡ay, ay, mamá!». Es el canto real del ave ayaymama (Nyctibius), un pájaro nocturno tan mimético que de día cierra los ojos y parece la punta seca de una rama rota.",
    subtituloDerecha: "Los hermanos perdidos en la espesura",
    parrafos: [
      "Ningún sonido de la selva despierta tanta nostalgia como ese llamado. Para explicarlo nació una de las leyendas más conmovedoras de la Amazonía peruana. Cuentan los antiguos que, hace mucho tiempo, una peste o una desgracia familiar dejó solos a dos hermanos pequeños en una comunidad apartada.",
      "Desamparados, los niños se internaron en el monte buscando a su madre. Caminaron durante días llamándola entre lágrimas, hambrientos y cansados, mientras el bosque se volvía cada vez más alto y oscuro alrededor de ellos.",
    ],
    cita: "“El canto del ayaymama recuerda que la selva guarda memoria de todo lo que ocurre bajo su sombra.”",
    segundoPliego: {
      paginaIzq: "32",
      paginaDer: "33",
      subtituloIzq: "La compasión del espíritu del bosque",
      parrafosIzq: [
        "Cuando sus fuerzas se apagaron bajo un árbol inmenso y la noche amenazaba con vencerlos, el espíritu del bosque se compadeció de su llanto. Para que jamás volvieran a sufrir hambre, frío ni abandono, los transformó suavemente en aves nocturnas de plumaje suave del color de la corteza.",
        "De pronto pudieron alzar el vuelo por encima de las copas que antes los atrapaban. Sin embargo, ni siquiera con alas olvidaron la voz de su madre. Por eso, cada vez que la luna llena ilumina el cielo de Ucayali, regresan a las ramas altas y vuelven a llamar con ese canto triste que parece humano.",
        "En muchas casas de Pucallpa, cuando se escucha al ayaymama cerca, las madres abrazan instintivamente a sus hijos pequeños y recuerdan en voz baja la historia.",
      ],
      subtituloDer: "Ternura en medio del misterio",
      parrafosDer: [
        "A diferencia de otras leyendas amazónicas que nacen del temor o de la advertencia, la Ayaymama brota de la ternura. Nos recuerda que la selva no solo impone respeto con serpientes gigantes o silbidos nocturnos: también siente compasión y abraza a los desamparados.",
        "La próxima vez que escuches ese lamento descendente bajo la luna llena, levanta la vista hacia los árboles altos: la memoria más dulce del bosque sigue cantando.",
      ],
      citaFinal: "“Ni siquiera al convertirse en alas pudieron olvidar el nombre de su madre en la noche amazónica.”",
    },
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
    paginaIzq: "34",
    paginaDer: "35",
    seccion: "Folclore Nocturno",
    subseccion: "El Hechizo de Luna Llena",
    titulo: "LA RUNA MULA",
    bajada: "Su galope sacudía los caseríos en noches de luna llena. Nacida en tiempos de los primeros misioneros, solo el curandero podía romper su hechizo.",
    img: "/edicion-mitos/la-runa-mula.jpg",
    imgAlt: "Ilustración editorial de La Runa Mula galopando bajo la luna llena",
    intro:
      "En los pueblos antiguos de la selva, cuando los perros aullaban hacia la luna llena y se oía un galope desbocado golpeando la tierra húmeda, nadie se asomaba por la ventana. La leyenda de la Runa Mula comenzó con la llegada de los primeros misioneros españoles a la Amazonía: se decía que cuando una mujer casada o prometida caía en amores prohibidos, un extraño hechizo la transformaba de noche en una criatura con cuerpo de mula y cabeza y pecho de mujer.",
    subtituloDerecha: "Relinchos y chispas en la oscuridad",
    parrafos: [
      "Bajo el encantamiento, la Runa Mula deambulaba sin rumbo fijo por los pueblos y caseríos, asustando a los habitantes con relinchos espeluznantes y el estruendo de sus cascos golpeando las piedras, de donde brotaban chispas en medio de la oscuridad.",
      "Al escucharla cruzar la calle solitaria, los vecinos sabían en silencio que un secreto prohibido rondaba la comunidad. Los animales domésticos se inquietaban y las familias aseguraban sus puertas hasta que el eco del galope se perdía hacia el monte.",
    ],
    cita: "“Cuando los cascos echaban chispas bajo la luna llena, todo el caserío sabía que un secreto prohibido recorría las calles.”",
    segundoPliego: {
      paginaIzq: "36",
      paginaDer: "37",
      subtituloIzq: "El rastro al amanecer y la curación",
      parrafosIzq: [
        "Cuando la luna comenzaba a bajar y el encantamiento perdía fuerza, los hombres más valientes del pueblo se armaban de valor para seguir el rastro del animal encantado a distancia, buscando ver hacia qué casa regresaba antes de que despuntara el sol.",
        "Al alba, la criatura desaparecía sin dejar rastro y la mujer amanecía agotada, con el cuerpo adolorido y sin recordar con claridad lo ocurrido durante la noche. Pero la tradición de la selva no buscaba destruirla, sino sanarla.",
        "Según cuentan los mayores, ni los regaños ni las amenazas bastaban para quebrar la maldición: era necesario acudir a un buen curandero, quien mediante baños de plantas medicinales y sesiones de ayahuasca lograba liberarla definitivamente del hechizo.",
      ],
      subtituloDer: "El encuentro de dos mundos",
      parrafosDer: [
        "La Runa Mula es una de las leyendas más singulares de nuestra región porque refleja el choque cultural de la época colonial: la culpa moral traída por los misioneros mezclada con la cosmovisión amazónica, donde el mal no se castiga con fuego, sino que se cura con la sabiduría de las plantas.",
        "Siglos después, su silueta galopando bajo la luna llena sigue siendo uno de los relatos más recordados en las noches de historias de Pucallpa y todo Ucayali.",
      ],
      citaFinal: "“Solo los baños de plantas y la sabiduría del curandero podían quebrar el galope nocturno de la Runa Mula.”",
    },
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
  return i >= 0 ? i + 1 : 0;
}
