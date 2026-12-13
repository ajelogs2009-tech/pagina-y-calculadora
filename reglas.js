// Reglas de negocio puras (sin red ni base de datos): precios y filtro anti-devolución.

// Departamentos que el método excluye: envío caro, mala nomenclatura, muchas devoluciones.
export const DEPARTAMENTOS_RIESGO = [
  'amazonas', 'choco', 'guainia', 'la guajira', 'guajira', 'meta', 'putumayo',
  'san andres', 'san andres y providencia', 'providencia',
];

export function normalizar(txt = '') {
  return String(txt).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// precio_2 y precio_3 son el valor TOTAL del combo (ej. 2 unidades por 259.900).
export function totalPedido(producto, cantidad) {
  const n = Math.max(1, Math.floor(Number(cantidad) || 1));
  if (n === 1) return producto.precio_1;
  if (n === 2 && producto.precio_2) return producto.precio_2;
  if (n === 3 && producto.precio_3) return producto.precio_3;
  return producto.precio_1 * n;
}

// Regla de precio: costo del proveedor + 20.000 de envío + 35.000 de ganancia, redondeado hacia arriba a un número terminado en 900.
export const ENVIO = 20000;
export const GANANCIA = 35000;
export function precioSugerido(costo, envio = ENVIO, ganancia = GANANCIA) {
  const c = Math.round(Number(costo));
  if (!(c > 0)) return null;
  return Math.ceil((c + envio + ganancia - 900) / 1000) * 1000 + 900;
}

export function formatoCOP(valor) {
  return '$' + Math.round(valor).toLocaleString('es-CO').replace(/,/g, '.');
}

const NOMENCLATURA = /\b(calle|cl|cll|carrera|cra|cr|kr|kra|diagonal|dg|transversal|tv|trans|avenida|av|autopista|manzana|mz|mza|casa|lote|vereda|km|kilometro|circular|cq)\b|#|\bno\.?\s*\d/;
const DIRECCION_VAGA = /\b(frente a|al lado|cerca de|diagonal a|por donde|detras de|la casa (azul|blanca|roja|verde|amarilla))\b/;

// Devuelve { puntaje 0-100, nivel, motivos[] }. Mientras más alto, más probable la devolución.
export function evaluarRiesgo(p) {
  const motivos = [];
  let puntaje = 0;
  const dir = normalizar(p.direccion);
  const dep = normalizar(p.departamento);

  if (DEPARTAMENTOS_RIESGO.includes(dep)) { puntaje += 50; motivos.push('Departamento de alto riesgo de devolución'); }
  if (dir.length < 10) { puntaje += 25; motivos.push('Dirección muy corta'); }
  if (!/\d/.test(dir) || !NOMENCLATURA.test(dir)) { puntaje += 25; motivos.push('Dirección sin nomenclatura (calle, carrera, #)'); }
  if (DIRECCION_VAGA.test(dir)) { puntaje += 15; motivos.push('Dirección por referencias ("frente a...")'); }
  if (p.entrega !== 'oficina' && !normalizar(p.barrio)) { puntaje += 10; motivos.push('Falta el barrio'); }
  const tel = String(p.telefono || '').replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '');
  if (!/^3\d{9}$/.test(tel)) { puntaje += 20; motivos.push('Celular no parece colombiano (10 dígitos, empieza por 3)'); }
  if (normalizar(p.nombre).split(/\s+/).filter(Boolean).length < 2) { puntaje += 5; motivos.push('Falta el apellido'); }

  puntaje = Math.min(100, puntaje);
  const nivel = puntaje >= 50 ? 'alto' : puntaje >= 25 ? 'medio' : 'bajo';
  return { puntaje, nivel, motivos };
}

// Texto listo para pegar en Dropi al crear la orden manualmente.
export function textoParaDropi(pedido) {
  return [
    `Nombre: ${pedido.nombre}`,
    `Celular: ${pedido.telefono}`,
    `Departamento: ${pedido.departamento}`,
    `Ciudad: ${pedido.ciudad}`,
    `Dirección: ${pedido.direccion}`,
    pedido.barrio ? `Barrio: ${pedido.barrio}` : null,
    pedido.referencia ? `Referencia: ${pedido.referencia}` : null,
    `Entrega: ${pedido.entrega === 'oficina' ? 'Recoge en oficina (Interrapidísimo)' : 'A domicilio (Envía)'}`,
    `Producto: ${pedido.producto} x${pedido.cantidad}`,
    `Total a cobrar: ${formatoCOP(pedido.total)}`,
  ].filter(Boolean).join('\n');
}

// Mensajes de seguimiento que se mandan al cliente cuando cambia el estado del pedido.
export const ESTADOS = {
  confirmado: { nombre: 'Confirmado', aviso: null },
  en_dropi: { nombre: 'Creado en Dropi', aviso: null },
  guia_generada: { nombre: 'Guía generada', aviso: (p) => `¡Hola ${primerNombre(p.nombre)}! Tu pedido ya fue despachado 📦. Número de guía: ${p.guia || 'pendiente'}${p.transportadora ? ` (${p.transportadora})` : ''}. Recuerda tener listo el pago de ${formatoCOP(p.total)} contra entrega.` },
  en_reparto: { nombre: 'En reparto', aviso: (p) => `¡${primerNombre(p.nombre)}, tu pedido llega HOY! 🚚 Por favor está pendiente del celular y ten listo ${formatoCOP(p.total)}.` },
  en_oficina: { nombre: 'En oficina', aviso: (p) => `${primerNombre(p.nombre)}, tu pedido ya está en la oficina de ${p.transportadora || 'la transportadora'} en ${p.ciudad} 🏢. Recógelo con tu cédula y el número de guía ${p.guia || ''}. Solo lo guardan unos días.` },
  novedad: { nombre: 'Novedad', aviso: (p) => `Hola ${primerNombre(p.nombre)}, la transportadora reportó un problema para entregar tu pedido. ¿Nos confirmas tu dirección y a qué hora estás disponible? Así lo volvemos a enviar sin costo.` },
  entregado: { nombre: 'Entregado', aviso: (p) => `¡Gracias por tu compra, ${primerNombre(p.nombre)}! 🙌 Esperamos que lo disfrutes. Cualquier duda, escríbenos por aquí.` },
  devuelto: { nombre: 'Devuelto', aviso: null },
  cancelado: { nombre: 'Cancelado', aviso: null },
};

export function primerNombre(nombre = '') {
  const n = String(nombre).trim().split(/\s+/)[0] || '';
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
}

// ---- v0.9 ----
export const DEVOLUCION = 20000; // lo que cuesta cada devolución (flete de ida y vuelta)

// Deja el celular en 10 dígitos para comparar clientes (quita +57, espacios, guiones).
export function telefonoLimpio(t = '') {
  const d = String(t).replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d;
}

// Respuestas a "¿confirma su pedido? SÍ o NO".
export function esNo(t) { return /^(no+|nop|nel|cancel\w*|ya no|mejor no)(?![a-z])/.test(normalizar(t)); }
export function esSi(t) { return !esNo(t) && /^(si+|s|dale|claro|confirm\w*|listo|ok\w*|de una|correcto|asi es|perfecto|por supuesto|sisas)(?![a-z])/.test(normalizar(t)); }

export function mensajeConfirmacion(p) {
  return `Hola ${primerNombre(p.nombre)} 👋 Antes de despachar confirmamos su pedido: ${p.producto} x${p.cantidad} por ${formatoCOP(p.total)}, ` +
    `${p.entrega === 'oficina' ? `para recoger en oficina en ${p.ciudad}` : `a ${p.direccion}${p.barrio ? ', ' + p.barrio : ''}, ${p.ciudad}`}. Paga al recibir. ` +
    '¿Lo recibe sin problema? Responda SÍ o NO.';
}

// Costo de una unidad: el que pusieron en el producto o, si no hay, el que da la regla de precio.
const costoUnidad = (p) => (p.costo > 0 ? p.costo : Math.max(0, (p.precio_1 || 0) - ENVIO - GANANCIA));
const margen = (p) => p.total - costoUnidad(p) * p.cantidad - ENVIO;

// Ganancia real: lo entregado menos producto, flete, devoluciones y anuncios.
// tasaHistorica (0-1) sirve para estimar lo que aún va en camino; sin historial se asume 80%.
export function rentabilidad(pedidos, gasto = 0, tasaHistorica = null) {
  const ent = pedidos.filter((p) => p.estado === 'entregado');
  const dev = pedidos.filter((p) => p.estado === 'devuelto');
  const camino = pedidos.filter((p) => !['entregado', 'devuelto', 'cancelado'].includes(p.estado));
  const tasa = ent.length + dev.length ? ent.length / (ent.length + dev.length) : tasaHistorica ?? 0.8;
  const ganancia = ent.reduce((a, p) => a + margen(p), 0) - dev.length * DEVOLUCION - gasto;
  const esperada = Math.round(camino.reduce((a, p) => a + margen(p) * tasa - (1 - tasa) * DEVOLUCION, 0));
  return {
    entregados: ent.length, devueltos: dev.length, en_camino: camino.length,
    tasa_entrega: ent.length + dev.length ? Math.round(tasa * 100) : null,
    ganancia: Math.round(ganancia), ganancia_esperada: esperada,
  };
}

// Pedidos en CSV para abrir en Excel (punto y coma, con BOM para las tildes).
export function csvPedidos(pedidos, estados = ESTADOS) {
  const cols = [['id', 'Pedido'], ['creado', 'Fecha'], ['estado', 'Estado'], ['nombre', 'Nombre'], ['telefono', 'Celular'],
    ['departamento', 'Departamento'], ['ciudad', 'Ciudad'], ['direccion', 'Dirección'], ['barrio', 'Barrio'], ['referencia', 'Referencia'],
    ['entrega', 'Entrega'], ['producto', 'Producto'], ['cantidad', 'Cantidad'], ['total', 'Total'], ['guia', 'Guía'],
    ['transportadora', 'Transportadora'], ['riesgo', 'Riesgo'], ['confirmacion', 'Confirmó']];
  const celda = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const filas = pedidos.map((p) => cols.map(([k]) => celda(k === 'estado' ? estados[p.estado]?.nombre ?? p.estado : p[k])).join(';'));
  return '﻿' + [cols.map((c) => c[1]).join(';'), ...filas].join('\r\n');
}
