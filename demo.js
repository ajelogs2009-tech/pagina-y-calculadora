// Modo demo: reemplaza el servidor por datos en memoria para ver el panel funcionando en el navegador.
// Las respuestas del "bot" en la pestaña Probar son un guion de ejemplo, no la IA real.
import { TIPOS } from './tipos.js';
import { totalPedido, formatoCOP, evaluarRiesgo, textoParaDropi, ESTADOS, rentabilidad, csvPedidos } from './reglas.js';

const ahora = (min = 0) => new Date(Date.now() - min * 60000).toISOString().slice(0, 19).replace('T', ' ');
const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
let sig = 100;
// En la demo el tipo se elige con ?tipo=restaurante (o en Ajustes) y queda guardado en el navegador.
const guardado = { get: () => { try { return localStorage.getItem('vb-demo-tipo'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('vb-demo-tipo', v); } catch {} } };
let tipoDemo = new URLSearchParams(location.search).get('tipo') || guardado.get() || 'dropshipping';
if (!TIPOS[tipoDemo]) tipoDemo = 'dropshipping';
guardado.set(tipoDemo);
const dia = (n) => new Date(Date.now() - 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const citas = [
  { id: 1, fecha: dia(0), hora: '10:00', nombre: 'Valentina Ríos', telefono: '573001112233', servicio: 'Limpieza facial', estado: 'confirmada', anticipo: 'pagado' },
  { id: 2, fecha: dia(0), hora: '15:00', nombre: 'Paula Henao', telefono: '573004445566', servicio: 'Depilación láser', estado: 'agendada', anticipo: 'pendiente' },
  { id: 3, fecha: dia(1), hora: '09:00', nombre: 'Juliana Mejía', telefono: '573127778899', servicio: 'Valoración gratis', estado: 'agendada' },
];
const interesados = [
  { id: 1, nombre: 'Andrés López', telefono: '3104567890', busca: 'arriendo', zona: 'Pinares', presupuesto: 1800000, inmueble: 'Apartamento 3 habitaciones', notas: 'Quiere visitar el sábado', estado: 'nuevo' },
  { id: 2, nombre: 'Sandra Castro', telefono: '3157654321', busca: 'compra', zona: 'Cerritos', presupuesto: 450000000, inmueble: 'Casa campestre', notas: '', estado: 'contactado' },
];

const negocio = {
  nombre: 'Tienda Demo', usuario: 'demo', asesora: 'Laura', instrucciones: 'Despachamos de lunes a sábado.',
  recuperar_chats: true, plantilla_estado: 'actualizacion_pedido', wa_phone_number_id: '', wa_business_account_id: '',
  meta_dataset_id: '', dropi_auto: false, dropi_url: '', wa: false, meta: false, dropi: false,
  confirmar_pedidos: true, respuestas: 'Su pedido va en camino, le llega en 2 a 5 días hábiles.\n¿Me confirma su dirección completa con barrio?\nLa transportadora lo llamará antes de llegar.',
};
const productos = [
  { id: 1, nombre: 'Faja reductora moldeadora', precio_1: 129900, precio_2: 219900, precio_3: null, dropi_id: '', activo: 1,
    descripcion: 'Moldea la cintura y la espalda desde el primer uso. Tela transpirable, no se nota debajo de la ropa.',
    preguntas: '¿Qué tallas hay? S a 3XL.\n¿Cuánto demora? 2 a 5 días hábiles.' },
];
const chats = [
  { id: 1, telefono: '573001234567', nombre: 'Ana Gómez', etiqueta: 'pedido', humano: 0, ctwa_clid: 'x', min: 12 },
  { id: 2, telefono: '573109998877', nombre: 'Carlos Ruiz', etiqueta: 'interesado', humano: 0, ctwa_clid: 'x', min: 40 },
  { id: 3, telefono: '573205556677', nombre: 'Marta Díaz', etiqueta: 'interesado', humano: 1, ctwa_clid: null, min: 5 },
];
const mensajes = {
  1: [['cliente', 'Estoy interesado en la faja'], ['bot', '¡Hola Ana! Soy Laura 😊 La faja moldea la cintura desde el primer uso. Hoy está en $129.900 con envío gratis solo esta semana y paga al recibir. ¿Es para usted?'],
      ['cliente', 'si cuanto por 2?'], ['bot', 'Las 2 le quedan en $219.900 en total, ahorra $39.900 🙌 ¿Se las separo?'], ['cliente', 'dale'],
      ['bot', 'Listo. Para el envío me regala: nombre y apellido, celular, ciudad, dirección con calle o carrera, y barrio.'],
      ['cliente', 'Ana Gómez 3001234567 Pereira Risaralda, Calle 20 # 8-35 barrio Centro'],
      ['bot', 'Le confirmo: 2 fajas por $219.900, a Calle 20 # 8-35, Centro, Pereira. Paga al recibir. ¿Confirmamos su pedido?'],
      ['cliente', 'sí'], ['bot', '¡Pedido confirmado! 🎉 Le llega en 2 a 5 días hábiles. Esté pendiente del celular, la transportadora la llamará.']],
  2: [['cliente', 'precio?'], ['bot', 'Hola Carlos 😊 La faja está en $129.900 con envío gratis solo esta semana, y paga al recibir. ¿Para usted o para regalar?']],
  3: [['cliente', 'Hola, mi pedido no ha llegado y ya pasó una semana'], ['bot', 'Ya le paso con una persona del equipo, en un momento le responde 🙌']],
};
for (const c of chats) mensajes[c.id] = mensajes[c.id].map(([rol, texto], i, arr) => ({ rol, texto, creado: ahora(c.min + (arr.length - i)) }));

function nuevoPedido(id, chat_id, d, estado, min) {
  const prod = productos[0];
  const total = totalPedido(prod, d.cantidad);
  const r = evaluarRiesgo(d);
  return { id, chat_id, producto_id: 1, producto: prod.nombre, cantidad: d.cantidad, total, estado, riesgo: r.puntaje,
    riesgo_motivos: r.motivos, guia: d.guia || null, transportadora: d.transportadora || null, reportado_meta: 1,
    dropi_id: null, dropi_error: null, creado: ahora(min), entrega: 'domicilio', ...d };
}
const pedidos = [
  nuevoPedido(3, 1, { nombre: 'Ana Gómez', telefono: '3001234567', departamento: 'Risaralda', ciudad: 'Pereira', direccion: 'Calle 20 # 8-35', barrio: 'Centro', cantidad: 2 }, 'confirmado', 10),
  nuevoPedido(2, 2, { nombre: 'Luis', telefono: '311', departamento: 'Chocó', ciudad: 'Quibdó', direccion: 'frente a la iglesia', cantidad: 1 }, 'confirmado', 90),
  nuevoPedido(5, 2, { nombre: 'Jorge Peña', telefono: '3014445566', departamento: 'Antioquia', ciudad: 'Medellín', direccion: 'Calle 50 # 40-12', barrio: 'Prado', cantidad: 1 }, 'entregado', 4000),
  nuevoPedido(4, 3, { nombre: 'Diana López', telefono: '3123334455', departamento: 'Valle', ciudad: 'Cali', direccion: 'Carrera 5 # 12-30', barrio: 'San Antonio', cantidad: 2 }, 'entregado', 5000),
  nuevoPedido(1, 1, { nombre: 'Sofía Herrera', telefono: '3157778899', departamento: 'Caldas', ciudad: 'Manizales', direccion: 'Carrera 23 # 65-10', barrio: 'Palermo', cantidad: 1, guia: '240019876', transportadora: 'Envía' }, 'novedad', 1500),
];
pedidos[0].confirmacion = 'si';
pedidos[1].confirmacion = 'enviada';
const gasto = { [hoy()]: 15000 };
let prueba = [];
let pasoPrueba = 0;

// ---- "Bot" de ejemplo para la pestaña Probar ----
function botDeEjemplo(texto) {
  const p = productos.find((x) => x.activo) ?? productos[0];
  const t = ' ' + texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[!¡?¿.,]/g, ' ') + ' ';
  const cant = / (3|tres) /.test(t) ? 3 : / (2|dos|par) /.test(t) ? 2 : / (1|una|uno) /.test(t) ? 1 : null;
  const si = / (si|dale|confirmo|listo|ok|claro|de una|confirmado) /.test(t);
  const pregunta = / (cuanto|precio|vale|valor|cuesta) /.test(t);

  if (pasoPrueba >= 5) return { respuesta: 'Su pedido ya quedó registrado 🙌 Cualquier duda me escribe por aquí.' };
  if (pasoPrueba === 4) {
    if (!si) return { respuesta: '¿Le confirmo el pedido así? Responda "sí" y lo despachamos, o dígame qué cambio.' };
    pasoPrueba = 5;
    const d = prueba.datos;
    return { respuesta: '¡Pedido confirmado! 🎉 Le llega en 2 a 5 días hábiles. Esté pendiente del celular, la transportadora lo llamará.',
      pedido: { producto: p.nombre, cantidad: d.cantidad, total: totalPedido(p, d.cantidad), riesgo: evaluarRiesgo(d).puntaje } };
  }
  if (pasoPrueba === 3) {
    const tel = (texto.match(/3\d{9}/) || [''])[0];
    const dir = (texto.match(/(calle|carrera|cra|cl|kr|avenida|av|diagonal|transversal)[^,\n]*/i) || [''])[0].trim();
    if (cant && !tel) { prueba.cantidad = cant; return { respuesta: `Perfecto, ${cant} por ${formatoCOP(totalPedido(p, cant))}. ¿Me regala nombre, celular, ciudad y dirección?` }; }
    if (!tel || !dir) return { respuesta: 'Gracias 🙏 Para que la transportadora no se pierda, ¿me confirma el celular (10 dígitos) y la dirección con calle o carrera y número? Ej: Calle 10 # 5-20.' };
    prueba.datos = { nombre: texto.split(/[\d,]/)[0].trim() || 'Cliente', telefono: tel, departamento: 'Risaralda', ciudad: 'Pereira', direccion: dir, barrio: /barrio/i.test(texto) ? 'x' : '', cantidad: prueba.cantidad || 1 };
    pasoPrueba = 4;
    return { respuesta: `Le confirmo: ${prueba.datos.cantidad} × ${p.nombre} por ${formatoCOP(totalPedido(p, prueba.datos.cantidad))}, a ${dir}. Paga al recibir. ¿Confirmamos su pedido?` };
  }
  if (pasoPrueba >= 1 && cant && pregunta) {
    pasoPrueba = 2;
    prueba.cantidad = cant;
    return { respuesta: `${cant === 1 ? 'Una' : 'Las ' + cant} le ${cant === 1 ? 'queda' : 'quedan'} en ${formatoCOP(totalPedido(p, cant))} en total, con envío gratis esta semana 🙌 ¿Se ${cant === 1 ? 'la' : 'las'} separo?` };
  }
  if (pasoPrueba >= 1 && (cant || si || / (quiero|separ|compr|llevo|pedir) /.test(t))) {
    prueba.cantidad = cant || prueba.cantidad || 1;
    pasoPrueba = 3;
    return { respuesta: `Listo, ${prueba.cantidad} por ${formatoCOP(totalPedido(p, prueba.cantidad))} 🙌 Para el envío me regala: nombre y apellido, celular, ciudad, dirección con calle o carrera, y barrio.` };
  }
  if (pasoPrueba >= 1) {
    pasoPrueba = 2;
    return { respuesta: p.precio_2 ? `Muchas clientas llevan 2 por ${formatoCOP(p.precio_2)} en total y ahorran. ¿Le separo 1 o 2?` : '¿Le separo la suya? El envío gratis es solo para esta semana.' };
  }
  pasoPrueba = 1;
  return { respuesta: `¡Hola! Soy ${negocio.asesora} de ${negocio.nombre} 😊 ${p.descripcion.split('.')[0]}. Hoy está en ${formatoCOP(p.precio_1)} con envío gratis solo esta semana y paga al recibir. ¿Es para usted o para regalar?` };
}

// ---- Rutas falsas ----
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const err = (m) => json({ error: m }, 400);

function rutas(metodo, ruta, b) {
  let m;
  if (ruta === '/login') return json({ ok: true });
  if (ruta === '/salir') return json({ ok: true });
  if (ruta === '/citas') return json(citas);
  if (ruta === '/interesados') return json(interesados);
  if (ruta === '/espera') return json(TIPOS[tipoDemo].modo === 'citas' ? [{ id: 1, fecha: dia(1), nombre: 'Camila Ortiz', estado: 'esperando', telefono: '573015551234' }] : []);
  if ((m = ruta.match(/^\/(citas|interesados)\/(\d+)\/estado$/))) { const x = (m[1] === 'citas' ? citas : interesados).find((y) => y.id === +m[2]); if (x) x.estado = b.estado; return json({ ok: true }); }
  if (ruta === '/reporte') return json({ dias: 7, chats: 23, ventas: 9, valor: 1268100, cierre: 39, entregados: 4, devueltos: 1, cancelados: 1, confirmados: 6, devoluciones_evitadas: 1, ahorro_devoluciones: 20000, riesgosos: 2, recuperados: 2, creditos_usados: 23, gasto_ia: 690, citas: 14, asistieron: 11, interesados: 6 });
  if (ruta === '/clave') return err('En la demo no se cambia la clave');
  if (ruta.startsWith('/pagar')) return err('En la demo no hay pagos reales');
  if (ruta === '/yo') return json({ ...negocio, tipo: tipoDemo, tipo_info: TIPOS[tipoDemo], tipos: Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.nombre])), agenda: { dias: [1, 2, 3, 4, 5, 6], inicio: '09:00', fin: '18:00', duracion: 60 }, anticipo: { valor: 20000, wompi_pub: 'pub_prod_demo', conectado: true, eventos: true }, plan: 'pro', creditos: { plan: 612, extra: 0, total: 612, ilimitado: false, del_plan: 800 }, paquetes: { c200: { creditos: 200, precio: 29900 }, c500: { creditos: 500, precio: 59900 } }, cuenta: { estado: 'prueba', activa: true, dias: 5 }, planes: { basico: { nombre: 'Básico', precio: 79900 }, pro: { nombre: 'Pro', precio: 149900 } }, conectado: { whatsapp: negocio.wa, meta: negocio.meta, dropi: negocio.dropi },
    estados: Object.fromEntries(Object.entries(ESTADOS).map(([k, v]) => [k, v.nombre])) });
  if (ruta === '/ajustes') {
    if (b.tipo && TIPOS[b.tipo] && b.tipo !== tipoDemo) { tipoDemo = b.tipo; guardado.set(tipoDemo); }
    for (const k of ['nombre', 'asesora', 'instrucciones', 'plantilla_estado', 'wa_phone_number_id', 'wa_business_account_id', 'meta_dataset_id', 'dropi_url']) if (b[k] !== undefined) negocio[k] = b[k];
    negocio.recuperar_chats = !!b.recuperar_chats; negocio.dropi_auto = !!b.dropi_auto;
    negocio.confirmar_pedidos = !!b.confirmar_pedidos; if (b.respuestas !== undefined) negocio.respuestas = b.respuestas;
    if (b.wa_token && negocio.wa_phone_number_id) negocio.wa = true;
    if (b.meta_capi_token && negocio.meta_dataset_id) negocio.meta = true;
    if (b.dropi_key) negocio.dropi = true;
    return json({ ok: true });
  }
  if (ruta === '/inicio') return json({
    pasos: [
      { hecho: productos.some((p) => p.activo), texto: `Carga tus ${TIPOS[tipoDemo].catalogo.toLowerCase()} con precio y preguntas frecuentes`, ir: 'productos' },
      { hecho: prueba.length > 0, texto: 'Prueba una conversación como si fueras cliente', ir: 'probar' },
      { hecho: negocio.wa, texto: 'Conecta tu número de WhatsApp oficial', ir: 'ajustes' },
      { hecho: true, texto: 'Recibe el primer chat desde un anuncio', ir: 'chats' },
      { hecho: negocio.meta, texto: 'Conecta el reporte de compras a Meta (opcional)', ir: 'ajustes' },
      { hecho: negocio.dropi && negocio.dropi_auto, texto: 'Conecta Dropi para crear órdenes solas (opcional)', ir: 'ajustes' },
    ].filter((x) => TIPOS[tipoDemo].dropi || !x.texto.includes('Dropi')),
    citas_hoy: ['citas', 'interesados'].includes(TIPOS[tipoDemo].modo) ? citas.filter((c) => c.fecha === dia(0)) : [],
    interesados_nuevos: TIPOS[tipoDemo].modo === 'interesados' ? interesados.filter((x) => x.estado === 'nuevo').length : 0,
    atender: chats.filter((c) => c.humano),
    por_crear: pedidos.filter((p) => p.estado === 'confirmado').length,
    riesgosos: !TIPOS[tipoDemo].riesgo ? [] : pedidos.filter((p) => p.riesgo >= 50 && ['confirmado', 'en_dropi'].includes(p.estado)),
    novedades: pedidos.filter((p) => ['novedad', 'en_oficina'].includes(p.estado)),
  });
  if (ruta.startsWith('/chats') && metodo === 'GET' && !(m = ruta.match(/^\/chats\/(\d+)/))) {
    const et = new URLSearchParams(ruta.split('?')[1]).get('etiqueta');
    return json(chats.filter((c) => !et || c.etiqueta === et).map((c) => {
      const ult = mensajes[c.id].at(-1);
      return { ...c, ultimo_mensaje: ult?.creado, ultimo_texto: ult?.texto, ultimo_rol: ult?.rol, de_anuncio: !!c.ctwa_clid };
    }).sort((a, b) => (a.ultimo_mensaje < b.ultimo_mensaje ? 1 : -1)));
  }
  if ((m = ruta.match(/^\/chats\/(\d+)$/))) { const c = chats.find((x) => x.id === +m[1]); return json({ chat: c, mensajes: mensajes[c.id] }); }
  if ((m = ruta.match(/^\/chats\/(\d+)\/mensaje$/))) { mensajes[+m[1]].push({ rol: 'humano', texto: b.texto, creado: ahora() }); return json({ ok: true }); }
  if ((m = ruta.match(/^\/chats\/(\d+)\/bloquear$/))) { chats.find((x) => x.id === +m[1]).bloqueado = b.bloquear ? 1 : 0; return json({ ok: true }); }
  if (ruta === '/pedidos.csv') return new Response(csvPedidos(pedidos), { headers: { 'Content-Type': 'text/csv' } });
  if ((m = ruta.match(/^\/chats\/(\d+)\/bot$/))) { chats.find((x) => x.id === +m[1]).humano = b.activo ? 0 : 1; return json({ ok: true }); }
  if (ruta.startsWith('/pedidos') && metodo === 'GET') {
    const es = new URLSearchParams(ruta.split('?')[1]).get('estado');
    return json(pedidos.filter((p) => !es || p.estado === es).map((p) => ({ ...p, texto_dropi: textoParaDropi(p) })));
  }
  if ((m = ruta.match(/^\/pedidos\/(\d+)\/estado$/))) {
    const p = pedidos.find((x) => x.id === +m[1]);
    if (!ESTADOS[b.estado]) return err('Estado no válido');
    Object.assign(p, { estado: b.estado, guia: b.guia || p.guia, transportadora: b.transportadora || p.transportadora });
    const aviso = ESTADOS[b.estado].aviso?.(p);
    if (aviso) mensajes[p.chat_id].push({ rol: 'bot', texto: aviso, creado: ahora() });
    return json({ avisado: !!aviso });
  }
  if (ruta.match(/^\/pedidos\/\d+\/dropi$/)) return err('En la demo no hay conexión real con Dropi');
  if (ruta === '/dropi/probar') return err('En la demo no hay conexión real con Dropi');
  if (ruta === '/productos' && metodo === 'GET') return json(productos.map((p) => ({ ...p, medios: p.medios || [] })));
  if ((m = ruta.match(/^\/productos\/(\d+)\/medios$/))) {
    const p = productos.find((x) => x.id === +m[1]);
    if (!(b instanceof Blob)) return err('Archivo no válido');
    const tipo = b.type.startsWith('image') ? 'imagen' : b.type.startsWith('video') ? 'video' : 'documento';
    const medio = { id: ++sig, tipo, nombre: b.name || 'archivo', url: URL.createObjectURL(b) };
    (p.medios ||= []).push(medio);
    return json({ id: medio.id, url: medio.url });
  }
  if ((m = ruta.match(/^\/medios\/(\d+)$/))) { productos.forEach((p) => (p.medios = (p.medios || []).filter((x) => x.id !== +m[1]))); return json({ ok: true }); }
  if (ruta.startsWith('/productos')) {
    if (!b.nombre || !(+b.precio_1 > 0)) return err('Pon el nombre y el precio de 1 unidad');
    const datos = { ...b, precio_1: +b.precio_1, precio_2: +b.precio_2 || null, precio_3: +b.precio_3 || null, activo: b.activo === false ? 0 : 1 };
    if (metodo === 'POST') productos.unshift({ ...datos, id: ++sig });
    else Object.assign(productos.find((x) => x.id === +ruta.split('/')[2]), datos, { id: +ruta.split('/')[2] });
    return json({ ok: true });
  }
  if (ruta.startsWith('/numeros')) {
    const ped = pedidos.filter((p) => p.estado !== 'cancelado');
    const g = Object.values(gasto).reduce((a, x) => a + x, 0);
    const cc = Math.round(g / ped.length), ch = Math.round(g / chats.length);
    const est = {}; pedidos.forEach((p) => (est[p.estado] = (est[p.estado] || 0) + 1));
    const alertas = [];
    if (cc > 8000) alertas.push(`Costo por compra de $${cc.toLocaleString('es-CO')}: pasa de 8.000. Cambia el video o el producto.`);
    if (ch > 800) alertas.push(`Cada chat te cuesta $${ch.toLocaleString('es-CO')}: pasa de 800. Prueba otro video.`);
    if (est.novedad) alertas.push(`${est.novedad} pedido(s) en novedad: llama hoy para que no se vuelvan devolución.`);
    return json({ chats: chats.length, chats_anuncio: 2, pedidos: ped.length, ventas: ped.reduce((a, p) => a + p.total, 0),
      cierre: Math.round((ped.length / chats.length) * 100), riesgosos: ped.filter((p) => p.riesgo >= 50).length, gasto: g,
      rentabilidad: rentabilidad(pedidos.map((p) => ({ ...p, precio_1: productos[0].precio_1 })), g),
      costo_compra: cc, costo_chat: ch, estados: Object.entries(est).map(([estado, n]) => ({ estado, n })), alertas });
  }
  if (ruta === '/gasto') { gasto[b.fecha] = +b.valor; return json({ ok: true }); }
  if (ruta === '/probar' && metodo === 'GET') return json(prueba);
  if (ruta === '/probar') {
    prueba.push({ rol: 'cliente', texto: b.texto });
    const r = botDeEjemplo(b.texto);
    if (pasoPrueba === 1) {
      r.medios = ((productos.find((x) => x.activo) ?? productos[0]).medios || []).filter((x) => x.tipo !== 'documento').slice(0, 5);
      r.medios.forEach((x) => prueba.push({ rol: 'bot', texto: `[${x.tipo === 'imagen' ? 'Foto' : 'Video'}] ${x.nombre}` }));
    }
    prueba.push({ rol: 'bot', texto: r.respuesta });
    return json(r);
  }
  if (ruta === '/probar/reiniciar') { prueba = []; pasoPrueba = 0; return json({ ok: true }); }
  return json({ error: 'No existe' }, 404);
}

const fetchReal = window.fetch.bind(window);
window.fetch = async (url, op = {}) => {
  const u = String(url);
  if (!u.startsWith('/api/')) return fetchReal(url, op);
  await new Promise((r) => setTimeout(r, u === '/api/probar' && op.method === 'POST' ? 700 : 60));
  const body = op.body instanceof Blob ? op.body : op.body ? JSON.parse(op.body) : {};
  return rutas(op.method || 'GET', u.slice(4), body);
};
