// Tipos de negocio: el mismo VendeBot (WhatsApp, IA, panel, créditos) con un flujo distinto para cada uno.
// Este archivo también lo usa el navegador (panel y páginas por tipo), así que no importa nada del servidor.

export const TIPOS = {
  dropshipping: {
    nombre: 'Dropshipping contra entrega',
    corto: 'Dropshipping',
    catalogo: 'Productos', item: 'producto',
    modo: 'pedidos', dropi: true, riesgo: true,
    rol: 'asesora de ventas',
    meta: 'resolver sus dudas y cerrar la venta con pago contra entrega',
    campos: ['nombre', 'telefono', 'departamento', 'ciudad', 'direccion', 'barrio', 'producto_id', 'cantidad', 'entrega'],
    pasos: `1. Saluda, confirma qué producto le interesa y resalta el beneficio principal (el problema que le resuelve). Si el producto tiene archivos, envía las fotos y el video con enviar_medios en ese primer mensaje (los archivos llegan antes de tu texto, así que no digas "te envío", di "mire las fotos").
2. Resuelve dudas SOLO con la información del catálogo. Si no sabes algo, no lo inventes: usa pasar_a_humano.
3. Si existe combo y el cliente pide 1 unidad, antes del resumen ofrécelo una sola vez diciendo cuánto ahorra ("por solo X más se lleva 2 y ahorra Y"). Si dice que no, sigue con 1 sin insistir.
4. El pago es contra entrega (paga al recibir) y el envío es GRATIS solo para las compras de esta semana. Úsalo para dar urgencia sin mentir sobre nada más.
5. Pide los datos de envío: nombre y apellido, celular, departamento, ciudad, dirección con calle/carrera y número, barrio, y si prefiere a domicilio u oficina de la transportadora. Guarda cada dato con guardar_datos apenas lo recibas.
6. Si guardar_datos devuelve alertas de la dirección, pide la dirección exacta con amabilidad (ejemplo: "Calle 10 # 5-20").
7. Con todo completo, muestra el resumen (producto, cantidad, total, dirección) y pregunta "¿Confirmamos su pedido?". Solo cuando diga que sí, usa confirmar_pedido.
8. Después de confirmar, agradece, dile que le llegará en 2 a 5 días hábiles según su ciudad y que esté pendiente del celular porque la transportadora lo llamará.`,
    landing: {
      titulo: 'Tu asesora que vende contra entrega 24/7',
      sub: 'Atiende los chats de tus anuncios, cierra la venta, filtra direcciones riesgosas y deja el pedido listo para Dropi.',
      beneficios: ['Cierra ventas a cualquier hora', 'Detecta pedidos con riesgo de devolución', 'Confirma cada pedido por WhatsApp antes de despachar', 'Pedido listo para copiar en Dropi'],
      chat: [['c', 'Hola, info del corrector de postura'], ['b', '¡Hola! Mire las fotos 😊 Corrige la postura desde la primera semana. Hoy está en $68.900 con envío gratis y paga al recibir. ¿Para usted?'], ['c', 'sí, cómo pido?'], ['b', 'Listo. Me regala nombre, celular, ciudad y dirección con barrio 🙌']],
    },
  },
  tienda: {
    nombre: 'Tienda de ropa o productos',
    corto: 'Tienda',
    catalogo: 'Productos', item: 'producto',
    modo: 'pedidos', dropi: false, riesgo: true,
    rol: 'asesora de ventas',
    meta: 'ayudarle a elegir (talla, color, referencia) y cerrar el pedido',
    campos: ['nombre', 'telefono', 'ciudad', 'direccion', 'barrio', 'producto_id', 'cantidad', 'entrega'],
    pasos: `1. Saluda y pregunta qué está buscando. Si el producto tiene fotos, envíalas con enviar_medios (llegan antes de tu texto: di "mire las fotos").
2. Ayúdale a elegir: talla, color o referencia. Usa SOLO la información del catálogo y de las preguntas frecuentes. Si no sabes algo (existencias, una talla que no aparece), usa pasar_a_humano.
3. Puede llevar varios productos: guárdalos todos en items con guardar_datos.
4. Explica las formas de pago y de entrega que dicen las instrucciones de la tienda. Si no dicen nada, ofrece pago contra entrega.
5. Pide nombre y apellido, celular, ciudad, dirección y barrio, o si prefiere recoger en la tienda (entrega "oficina"). Guarda cada dato apenas lo recibas.
6. Con todo completo, muestra el resumen (productos, total, entrega) y pregunta "¿Confirmamos su pedido?". Solo si dice que sí, usa confirmar_pedido.
7. Después de confirmar, agradece y dile cuándo le llega o cuándo puede recoger, según las instrucciones de la tienda.`,
    landing: {
      titulo: 'Vende tu ropa por WhatsApp sin estar pegado al celular',
      sub: 'Muestra fotos, resuelve tallas y colores, toma el pedido con dirección y te lo deja listo para despachar.',
      beneficios: ['Manda las fotos de cada prenda', 'Pregunta talla y color sin que tú escribas', 'Toma pedidos de varios productos', 'Recupera clientes que preguntaron y no compraron'],
      chat: [['c', 'Hola, la chaqueta negra en talla M?'], ['b', '¡Hola! Mire las fotos 😊 Sí la tenemos en M por $139.900. ¿Se la separo?'], ['c', 'sí, y también el jean azul talla 10'], ['b', 'Perfecto, las 2 prendas quedan en $229.800. ¿A qué dirección se las enviamos?']],
    },
  },
  restaurante: {
    nombre: 'Restaurante o comidas a domicilio',
    corto: 'Restaurante',
    catalogo: 'Menú', item: 'plato',
    modo: 'pedidos', dropi: false, riesgo: false,
    rol: 'asesora de pedidos',
    meta: 'tomar el pedido completo de forma rápida y sin errores',
    campos: ['nombre', 'telefono', 'direccion', 'barrio', 'producto_id', 'cantidad', 'entrega'],
    pasos: `1. Saluda y ofrece el menú. Si piden la carta, envía los archivos con enviar_medios (llegan antes de tu texto).
2. Anota cada plato y su cantidad en items con guardar_datos. Pregunta por adiciones o bebidas una sola vez, sin insistir.
3. Usa SOLO los platos y precios del menú. Si piden algo que no está, dilo con amabilidad y ofrece algo parecido del menú.
4. Pregunta si es a domicilio o para recoger (entrega "oficina" = recoger en el local). Para domicilio pide nombre, celular, dirección y barrio. Guarda cada dato apenas lo recibas.
5. Muestra el resumen (platos, total, dirección o recoger) y pregunta "¿Confirmamos su pedido?". Solo si dice que sí, usa confirmar_pedido.
6. Después de confirmar, agradece y dile el tiempo de entrega que dicen las instrucciones del restaurante. Si no dicen, di que pronto le confirman.`,
    landing: {
      titulo: 'Toma pedidos a domicilio por WhatsApp sin perder ni uno',
      sub: 'Manda la carta, anota cada plato y adición, suma el total y te deja el pedido con la dirección listo para la cocina.',
      beneficios: ['Atiende todos los chats en hora pico', 'Suma el pedido sin errores', 'Ofrece bebidas y adiciones', 'Sabe qué hay y qué no en el menú'],
      chat: [['c', 'Buenas, 2 hamburguesas sencillas y una gaseosa'], ['b', '¡Con gusto! 2 hamburguesas sencillas y 1 gaseosa: $41.000. ¿Le agrego papas por $6.000?'], ['c', 'no así está bien, a domicilio'], ['b', 'Listo 🙌 Me regala nombre, dirección y barrio, por favor.']],
    },
  },
  citas: {
    nombre: 'Clínica estética, spa, barbería o citas',
    corto: 'Citas',
    catalogo: 'Servicios', item: 'servicio',
    modo: 'citas', dropi: false, riesgo: false,
    rol: 'asesora de agenda',
    meta: 'resolver sus dudas sobre los servicios y agendarle una cita',
    campos: [],
    pasos: `1. Saluda y pregunta qué servicio le interesa. Si el servicio tiene fotos o video (antes y después), envíalos con enviar_medios.
2. Resuelve dudas SOLO con la información del catálogo (precio, duración, cuidados). Nunca des consejos médicos ni prometas resultados: si preguntan algo de salud, usa pasar_a_humano.
3. Cuando quiera agendar, pregunta qué día le sirve y usa ver_disponibilidad para ofrecerle 2 o 3 horas libres de ese día.
4. Pide nombre y celular, y agenda con agendar_cita. Solo agenda horas que ver_disponibilidad mostró libres.
   Si el día está lleno y no le sirve otro, ofrécele la lista de espera de ese día (anotar_espera): si alguien cancela, le escribimos.
5. Confirma la cita (servicio, día y hora) y dile que el día antes le recordamos por aquí.
6. Si quiere cambiar o cancelar una cita, usa pasar_a_humano.`,
    landing: {
      titulo: 'Tu agenda se llena sola por WhatsApp',
      sub: 'Resuelve dudas de tus servicios, muestra horas libres, agenda la cita y le recuerda al cliente el día antes.',
      beneficios: ['Agenda citas a cualquier hora', 'Solo ofrece horas libres', 'Recordatorio automático para que no falten', 'Manda fotos de antes y después'],
      chat: [['c', 'Hola, cuánto vale la limpieza facial?'], ['b', '¡Hola! La limpieza facial profunda está en $90.000 y dura 1 hora. ¿Qué día le queda bien?'], ['c', 'el sábado'], ['b', 'El sábado tengo libre 9:00, 11:00 y 3:00 pm. ¿Cuál le separo? 😊']],
    },
  },
  inmobiliaria: {
    nombre: 'Inmobiliaria o finca raíz',
    corto: 'Inmobiliaria',
    catalogo: 'Inmuebles', item: 'inmueble',
    modo: 'interesados', dropi: false, riesgo: false,
    rol: 'asesora inmobiliaria',
    meta: 'entender qué busca, mostrarle los inmuebles que le sirven y conseguir una visita',
    campos: [],
    pasos: `1. Saluda y pregunta si busca comprar o arrendar, en qué zona y con qué presupuesto.
2. Muéstrale SOLO inmuebles del catálogo que le sirvan, con fotos o video usando enviar_medios. No inventes inmuebles, precios ni características.
3. Guarda lo que busca con registrar_interesado apenas lo sepas (nombre, presupuesto, zona, compra o arriendo, inmueble de interés).
4. Si un inmueble le gusta, ofrécele una visita: pregunta el día, usa ver_disponibilidad, y agenda con agendar_cita (pide nombre y celular).
5. Si pregunta por crédito, papeles, negociación del precio o algo que no está en el catálogo, usa pasar_a_humano.
6. Despídete confirmando la visita o diciendo que un asesor lo contacta.`,
    landing: {
      titulo: 'Convierte cada chat en una visita agendada',
      sub: 'Pregunta qué busca, muestra los inmuebles que le sirven con fotos y video, guarda el interesado y agenda la visita.',
      beneficios: ['Filtra por zona y presupuesto', 'Manda fotos y video de cada inmueble', 'Guarda cada interesado con lo que busca', 'Agenda visitas sin llamadas'],
      chat: [['c', 'Hola, busco apto en arriendo en Pereira, hasta 1.5 millones'], ['b', '¡Hola! Tengo 2 que le sirven. Mire las fotos del apto en Pinares: $1.400.000 con administración 😊'], ['c', 'me gusta, se puede ver?'], ['b', 'Claro. ¿Qué día le queda bien para la visita?']],
    },
  },
};

export const tipoDe = (n) => TIPOS[n?.tipo] ?? TIPOS.dropshipping;
export const esTipo = (t) => Object.prototype.hasOwnProperty.call(TIPOS, t);
