import { precioSugerido, ENVIO } from './reglas.js';
// Panel de VendeBot: JavaScript simple, sin librerías.
const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cop = (v) => (v === null || v === undefined ? '—' : '$' + Math.round(v).toLocaleString('es-CO'));
const hora = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

let yo = null;
let chatAbierto = null;
let filtroChat = '';
let filtroPedido = '';
let dias = 1;

async function api(ruta, opciones = {}) {
  const r = await fetch('/api' + ruta, {
    ...opciones,
    headers: { 'Content-Type': 'application/json' },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && ruta !== '/login') { mostrarLogin(); throw new Error('Inicia sesión'); }
  if (!r.ok) throw new Error(data.error || 'Algo falló');
  return data;
}

function aviso(texto) {
  const t = $('#aviso'); t.textContent = texto; t.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (t.hidden = true), 3500);
}

function mostrarLogin() { $('#app').hidden = true; $('#login').hidden = false; }

async function iniciar() {
  try { yo = await api('/yo'); } catch { mostrarLogin(); return; }
  $('#login').hidden = true; $('#app').hidden = false;
  $('#tienda').textContent = yo.nombre;
  pintarCuenta();
  aplicarTipo();
  ir('inicio');
}

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/login', { method: 'POST', body: { usuario: f.get('usuario'), clave: f.get('clave') } });
    $('#login-error').textContent = '';
    iniciar();
  } catch (err) { $('#login-error').textContent = err.message; }
});

// ---- Navegación ----
function ir(p) {
  document.querySelectorAll('#pestanas button').forEach((b) => b.classList.toggle('activa', b.dataset.p === p));
  document.querySelectorAll('.pagina').forEach((s) => (s.hidden = s.id !== 'p-' + p));
  ({ manual: cargarManual, agenda: cargarAgenda, interesados: cargarInteresados, inicio: cargarInicio, chats: cargarChats, pedidos: cargarPedidos, productos: cargarProductos, numeros: cargarNumeros, probar: cargarPrueba, ajustes: cargarAjustes })[p]();
}
$('#pestanas').addEventListener('click', (e) => e.target.dataset.p && ir(e.target.dataset.p));

// Según el tipo de negocio se muestran unas pestañas u otras (Dropi solo en dropshipping, Agenda en citas, etc.).
function aplicarTipo() {
  const t = yo.tipo_info || (yo.tipo_info = { modo: 'pedidos', catalogo: 'Productos', item: 'producto', dropi: true, riesgo: true });
  const ver = (p, si) => { const b = $(`#pestanas button[data-p="${p}"]`); if (b) b.hidden = !si; };
  ver('pedidos', t.modo === 'pedidos');
  ver('agenda', t.modo === 'citas' || t.modo === 'interesados');
  ver('interesados', t.modo === 'interesados');
  const b = $('#pestanas button[data-p="productos"]');
  b.textContent = `${{ Menú: '🍔', Servicios: '💆', Inmuebles: '🏠' }[t.catalogo] || '🏷️'} ${t.catalogo || 'Productos'}`;
  $('#titulo-catalogo').textContent = t.catalogo || 'Productos';
  $('#nuevo-producto').textContent = `+ Agregar ${t.item || 'producto'}`;
}

const HOY = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const ESTADOS_CITA = { agendada: 'Agendada', confirmada: 'Confirmada', asistio: 'Asistió', no_asistio: 'No asistió', cancelada: 'Cancelada' };
const hora12 = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'am' : 'pm'}`; };
const fechaLarga = (f) => new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

async function cargarAgenda() {
  const [citas, espera] = await Promise.all([api('/citas'), api('/espera').catch(() => [])]);
  const porDia = {};
  for (const c of citas) (porDia[c.fecha] ||= []).push(c);
  const hoy = HOY();
  $('#lista-citas').innerHTML = Object.keys(porDia).length ? Object.entries(porDia).map(([f, lista]) => `
    <div class="tarjeta dia-agenda ${f < hoy ? 'pasado' : ''}"><h3>${f === hoy ? 'Hoy · ' : ''}${esc(fechaLarga(f))}</h3>
      ${lista.map((c) => `<div class="tarea"><span><strong>${hora12(c.hora)}</strong> · ${esc(c.nombre)}${c.servicio ? ` · ${esc(c.servicio)}` : ''} <span class="suave">+${esc(c.telefono)}</span>${c.anticipo ? ` <span class="chip ${c.anticipo === 'pagado' ? 'ok' : ''}">${c.anticipo === 'pagado' ? '💳 Anticipo pagado' : 'Anticipo pendiente'}</span>` : ''}</span>
        <select data-cita="${c.id}">${Object.entries(ESTADOS_CITA).map(([k, v]) => `<option value="${k}" ${k === c.estado ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`).join('')}
    </div>`).join('') : '<p class="suave">Todavía no hay citas. El bot las agenda solo cuando los clientes escriban.</p>';
  $('#lista-espera').innerHTML = espera.length ? `<div class="tarjeta"><h3>⏳ Lista de espera</h3><p class="suave">Si alguien cancela (o responde NO al recordatorio), el bot le ofrece el cupo al primero de la lista.</p>
    ${espera.map((x) => `<div class="tarea"><span><strong>${esc(fechaLarga(x.fecha))}</strong> · ${esc(x.nombre || 'Cliente')} <span class="suave">+${esc(x.telefono)}</span></span><span class="chip ${x.estado === 'avisado' ? 'ok' : ''}">${x.estado === 'avisado' ? `Cupo ofrecido ${hora12(x.hora_ofrecida)}` : 'Esperando'}</span></div>`).join('')}</div>` : '';
}
$('#lista-citas').addEventListener('change', async (e) => {
  if (!e.target.dataset.cita) return;
  try { await api(`/citas/${e.target.dataset.cita}/estado`, { method: 'POST', body: { estado: e.target.value } }); aviso('Cita actualizada'); } catch (err) { aviso(err.message); }
});

const ESTADOS_INT = { nuevo: 'Nuevo', contactado: 'Contactado', visita: 'Visita agendada', cerrado: 'Cerró negocio', descartado: 'Descartado' };
async function cargarInteresados() {
  const lista = await api('/interesados');
  $('#lista-interesados').innerHTML = lista.length ? lista.map((i) => `
    <article class="tarjeta">
      <div class="fila encabezado"><h3>${esc(i.nombre || 'Sin nombre')}</h3><span class="chip ${i.estado === 'nuevo' ? 'ok' : ''}">${ESTADOS_INT[i.estado] || i.estado}</span></div>
      <div>${i.busca ? `Busca ${i.busca === 'compra' ? 'comprar' : 'arrendar'}` : ''}${i.zona ? ` en ${esc(i.zona)}` : ''}${i.presupuesto ? ` · hasta ${cop(i.presupuesto)}` : ''}</div>
      ${i.inmueble ? `<div class="suave">Le interesa: ${esc(i.inmueble)}</div>` : ''}${i.notas ? `<div class="suave">${esc(i.notas)}</div>` : ''}
      <div class="acciones"><select data-int="${i.id}">${Object.entries(ESTADOS_INT).map(([k, v]) => `<option value="${k}" ${k === i.estado ? 'selected' : ''}>${v}</option>`).join('')}</select>
        ${i.telefono ? `<a class="btn chico" href="https://wa.me/${esc(String(i.telefono).replace(/\D/g, '').replace(/^(3\d{9})$/, '57$1'))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
    </article>`).join('') : '<p class="suave">Todavía no hay interesados.</p>';
}
$('#lista-interesados').addEventListener('change', async (e) => {
  if (!e.target.dataset.int) return;
  try { await api(`/interesados/${e.target.dataset.int}/estado`, { method: 'POST', body: { estado: e.target.value } }); aviso('Guardado'); } catch (err) { aviso(err.message); }
});

function cargarManual() {
  const f = $('.marco-manual');
  if (!f.src) f.src = 'manual.html';
}

function filtros(contenedor, alCambiar) {
  contenedor.addEventListener('click', (e) => {
    if (e.target.dataset.v === undefined) return;
    contenedor.querySelectorAll('button').forEach((b) => b.classList.toggle('activa', b === e.target));
    alCambiar(e.target.dataset.v);
  });
}

// ---- Suscripción ----
// Saldo de créditos (1 crédito = 1 cliente atendido por la IA durante 7 días) y compra de paquetes.
function pintarCreditos() {
  const k = yo.creditos, caja = $('#creditos');
  if (!k || k.ilimitado) { caja.hidden = true; return; }
  const bajo = k.del_plan ? k.total <= k.del_plan * 0.2 : k.total <= 20;
  const texto = k.total <= 0 ? 'Se acabaron tus créditos: el bot responde solo lo básico y te pasa los chats. Compra más para seguir vendiendo con IA.'
    : `Te quedan ${k.total.toLocaleString('es-CO')} créditos${k.extra ? ` (${k.extra} extra)` : ''}. Cada cliente nuevo usa 1 durante 7 días.`;
  caja.hidden = false;
  caja.className = 'cuenta' + (bajo ? ' mal' : ' suave-cuenta');
  caja.innerHTML = `<span>${esc(texto)}</span>` + Object.entries(yo.paquetes || {}).map(([id, p]) =>
    `<button class="btn chico ${bajo ? 'principal' : ''}" data-paquete="${id}">+${p.creditos} · ${cop(p.precio)}</button>`).join('');
  caja.querySelectorAll('[data-paquete]').forEach((b) => (b.onclick = async () => {
    try { const r = await api('/pagar?plan=' + b.dataset.paquete); window.top.location.href = r.url; } catch (err) { aviso(err.message); }
  }));
}

function pintarCuenta() {
  pintarCreditos();
  const c = yo.cuenta, caja = $('#cuenta');
  if (!c) return;
  const plan = yo.planes?.[yo.plan];
  const boton = plan ? `<button class="btn chico principal" id="pagar">Pagar plan ${esc(plan.nombre)} · ${cop(plan.precio)}/mes</button>` : '';
  let texto = '';
  if (!c.activa) texto = c.estado === 'pausada' ? 'Tu cuenta está pausada: el bot no está respondiendo.' : 'Tu plan venció: el bot dejó de responder. Renueva para seguir vendiendo.';
  else if (c.estado === 'prueba') texto = `Te ${c.dias === 1 ? 'queda 1 día' : `quedan ${c.dias} días`} de prueba gratis.`;
  else if (c.dias !== null && c.dias <= 5) texto = `Tu plan vence en ${c.dias} día(s).`;
  caja.hidden = !texto;
  caja.className = 'cuenta' + (c.activa ? '' : ' mal');
  caja.innerHTML = texto ? `<span>${texto}</span>${c.estado === 'pausada' ? '' : boton}` : '';
  const b = $('#pagar');
  if (b) b.onclick = async () => {
    try { const r = await api('/pagar?plan=' + encodeURIComponent(yo.plan)); window.top.location.href = r.url; } catch (err) { aviso(err.message); }
  };
}

// ---- Inicio ----
async function cargarInicio() {
  const [i, n, r] = await Promise.all([api('/inicio'), api('/numeros?dias=1'), api('/reporte').catch(() => null)]);
  pintarReporte(r);
  const h = new Date().getHours();
  $('#saludo').textContent = `${h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'}, ${yo.nombre}`;
  const kpi = (nombre, valor) => `<div class="tarjeta kpi"><div class="valor">${valor}</div><div class="nombre">${nombre}</div></div>`;
  const modo = yo.tipo_info?.modo || 'pedidos', ch = i.citas_hoy || [];
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) + '%' : '—');
  $('#kpis-hoy').innerHTML = kpi('Chats hoy', n.chats) + (modo === 'citas'
    ? kpi('Citas hoy', ch.length) + kpi('Confirmadas hoy', ch.filter((c) => c.estado === 'confirmada').length) + kpi('Asistencia 7 días', pct(r?.asistieron || 0, r?.citas || 0))
    : modo === 'interesados'
      ? kpi('Interesados nuevos', i.interesados_nuevos || 0) + kpi('Visitas hoy', ch.length) + kpi('Interesados 7 días', r?.interesados ?? 0)
      : kpi('Pedidos hoy', n.pedidos) + kpi('Ventas hoy', cop(n.ventas)) + kpi('Cierre', Math.min(n.cierre, 100) + '%'));
  const tareas = [
    ...i.atender.map((c) => ({ t: `🙋 ${esc(c.nombre || c.telefono)} espera que le respondas tú`, b: 'Responder', ir: 'chats', chat: c.id })),
    ...i.novedades.map((p) => ({ t: `📞 Llama a ${esc(p.nombre)} (pedido #${p.id} en novedad u oficina)`, b: 'Ver', ir: 'pedidos' })),
    ...i.riesgosos.map((p) => ({ t: `⚠️ Confirma por llamada el pedido #${p.id} de ${esc(p.nombre)} (riesgo ${p.riesgo}/100)`, b: 'Ver', ir: 'pedidos' })),
    ...(i.por_crear && yo.tipo_info?.modo === 'pedidos' ? [{ t: `📦 ${i.por_crear} pedido(s) ${yo.tipo_info?.dropi === false ? 'por despachar' : 'por crear en Dropi'}`, b: 'Ir', ir: 'pedidos' }] : []),
    ...(i.citas_hoy || []).map((c) => ({ t: `📅 ${hora12(c.hora)} · ${esc(c.nombre)}${c.servicio ? ` (${esc(c.servicio)})` : ''}${c.estado === 'confirmada' ? ' ✅' : ''}`, b: 'Agenda', ir: 'agenda' })),
    ...(i.interesados_nuevos ? [{ t: `🙋 ${i.interesados_nuevos} interesado(s) nuevo(s) por contactar`, b: 'Ver', ir: 'interesados' }] : []),
  ];
  $('#hoy').innerHTML = tareas.length ? tareas.map((x, k) => `<div class="tarea"><span>${x.t}</span><button class="btn chico" data-tarea="${k}">${x.b}</button></div>`).join('')
    : '<p class="suave">Todo al día 🙌. El bot está atendiendo.</p>';
  $('#hoy').onclick = (e) => { const x = tareas[e.target.dataset.tarea]; if (x) { ir(x.ir); if (x.chat) abrirChat(x.chat); } };
  $('#pasos').innerHTML = i.pasos.map((p) => `<li class="${p.hecho ? 'hecho' : ''}" data-ir="${p.ir}"><span class="marca">${p.hecho ? '✓' : ''}</span>${esc(p.texto)}</li>`).join('');
  $('#pasos').onclick = (e) => { const li = e.target.closest('li'); if (li && !li.classList.contains('hecho')) ir(li.dataset.ir); };
}

// Reporte de los últimos 7 días: lo que el bot hizo por la tienda.
function pintarReporte(r) {
  const caja = $('#reporte');
  if (!r) { caja.hidden = true; return; }
  const dato = (valor, nombre, clase = '') => `<div class="dato ${clase}"><strong>${valor}</strong><span>${nombre}</span></div>`;
  caja.hidden = false;
  caja.innerHTML = `<div class="encabezado"><h2>📈 Tu semana con VendeBot</h2><span class="suave">Últimos 7 días</span></div>
    <div class="datos">${(yo.tipo_info?.modo === 'pedidos' ? [
      dato(r.ventas, 'ventas cerradas por el bot', 'v'), dato(cop(r.valor), 'en pedidos'), dato(r.chats, 'clientes atendidos'), dato(r.cierre + '%', 'cierre'),
      ...(yo.tipo_info?.riesgo ? [
        dato(r.devoluciones_evitadas, `devoluciones evitadas${r.ahorro_devoluciones ? ` (te ahorraste ${cop(r.ahorro_devoluciones)})` : ''}`, 'n'),
        dato(r.confirmados, 'pedidos confirmados por WhatsApp'), dato(r.riesgosos, 'pedidos riesgosos detectados'),
        dato(r.entregados + ' / ' + r.devueltos, 'entregados / devueltos')] : []),
      dato(r.recuperados, 'ventas recuperadas de chats fríos'),
    ] : [
      dato(r.citas ?? 0, yo.tipo_info?.modo === 'citas' ? 'citas agendadas por el bot' : 'visitas agendadas por el bot', 'v'),
      ...(yo.tipo_info?.modo === 'interesados' ? [dato(r.interesados ?? 0, 'interesados nuevos', 'n')] : [dato(r.asistieron ?? 0, 'clientes que asistieron', 'n')]),
      dato(r.chats, 'clientes atendidos'),
    ]).join('')}
      ${dato(r.creditos_usados, 'créditos usados')}
    </div>`;
}

// ---- Chats ----
const ETIQUETAS = { nuevo: 'Nuevo', interesado: 'Interesado', pedido: 'Con pedido', novedad: 'Novedad' };
filtros($('#filtro-chats'), (v) => { filtroChat = v; cargarChats(); });

async function cargarChats() {
  const chats = await api('/chats' + (filtroChat ? '?etiqueta=' + filtroChat : ''));
  $('#lista-chats').innerHTML = chats.length ? chats.map((c) => `
    <li data-id="${c.id}" class="${c.id === chatAbierto ? 'sel' : ''}">
      <div class="fila"><strong>${esc(c.nombre || c.telefono)}</strong><span class="suave">${hora(c.ultimo_mensaje)}</span></div>
      <div class="fila"><span class="vista">${c.ultimo_rol === 'cliente' ? '' : '✓ '}${esc(c.ultimo_texto)}</span>
      <span class="chip ${c.etiqueta === 'novedad' ? 'mal' : c.etiqueta === 'pedido' ? 'ok' : ''}">${c.humano ? '🙋 Tú' : ETIQUETAS[c.etiqueta] || c.etiqueta}</span></div>
    </li>`).join('') : '<li class="suave">Todavía no hay chats. Llegarán cuando la gente escriba desde tus anuncios.</li>';
}

$('#lista-chats').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  if (li) abrirChat(Number(li.dataset.id));
});

const rapidas = () => String(yo.respuestas || '').split('\n').map((x) => x.trim()).filter(Boolean);

async function abrirChat(id) {
  chatAbierto = id;
  const { chat, mensajes } = await api('/chats/' + id);
  $('.dividido').classList.add('abierto');
  document.querySelectorAll('#lista-chats li').forEach((li) => li.classList.toggle('sel', Number(li.dataset.id) === id));
  $('#conversacion').innerHTML = `
    <div class="encabezado">
      <div><button class="btn chico" id="volver">←</button> <strong>${esc(chat.nombre || chat.telefono)}</strong>
        <span class="suave">+${esc(chat.telefono)}</span> ${chat.ctwa_clid ? '<span class="chip ok">Llegó por anuncio</span>' : ''}</div>
      <div><button class="btn chico ${chat.humano ? 'principal' : ''}" id="alternar-bot">${chat.humano ? '🤖 Devolver al bot' : '🙋 Atender yo'}</button>
      <button class="btn chico" id="bloquear">${chat.bloqueado ? '✅ Desbloquear' : '🚫 Bloquear'}</button></div>
    </div>
    ${chat.bloqueado ? '<div class="alerta">🚫 Cliente bloqueado: el bot no le responde.</div>' : ''}
    <div class="mensajes">${mensajes.map((m) => `<div class="burbuja ${m.rol}">${esc(m.texto)}<small>${m.rol === 'bot' ? 'Bot · ' : m.rol === 'humano' ? 'Tú · ' : ''}${hora(m.creado)}</small></div>`).join('')}</div>
    ${rapidas().length ? `<div class="rapidas">${rapidas().map((r, i) => `<button class="chip" data-r="${i}">${esc(r.length > 40 ? r.slice(0, 40) + '…' : r)}</button>`).join('')}</div>` : ''}
    <form class="responder" id="form-responder"><input name="texto" placeholder="Escribe como persona (el bot se pausa)" autocomplete="off"><button class="btn principal">Enviar</button></form>`;
  const caja = $('.mensajes'); caja.scrollTop = caja.scrollHeight;
  $('#volver').onclick = () => { $('.dividido').classList.remove('abierto'); chatAbierto = null; };
  $('#bloquear').onclick = async () => {
    if (!chat.bloqueado && !confirm('¿Bloquear a este cliente? El bot dejará de responderle.')) return;
    await api(`/chats/${id}/bloquear`, { method: 'POST', body: { bloquear: !chat.bloqueado } }); abrirChat(id);
  };
  document.querySelectorAll('.rapidas [data-r]').forEach((b) => (b.onclick = () => { const i = $('#form-responder').texto; i.value = rapidas()[b.dataset.r]; i.focus(); }));
  $('#alternar-bot').onclick = async () => { await api(`/chats/${id}/bot`, { method: 'POST', body: { activo: !!chat.humano } }); abrirChat(id); cargarChats(); };
  $('#form-responder').onsubmit = async (e) => {
    e.preventDefault();
    const texto = e.target.texto.value.trim();
    if (!texto) return;
    try {
      if (!chat.humano) await api(`/chats/${id}/bot`, { method: 'POST', body: { activo: false } });
      await api(`/chats/${id}/mensaje`, { method: 'POST', body: { texto } });
      abrirChat(id); cargarChats();
    } catch (err) { aviso(err.message); }
  };
}

// ---- Pedidos ----
async function cargarPedidos() {
  const estados = yo.estados;
  if (!$('#filtro-pedidos').children.length) {
    $('#filtro-pedidos').innerHTML = '<button data-v="" class="activa">Todos</button>' +
      Object.entries(estados).map(([k, v]) => `<button data-v="${k}">${esc(v)}</button>`).join('');
    filtros($('#filtro-pedidos'), (v) => { filtroPedido = v; cargarPedidos(); });
  }
  const pedidos = await api('/pedidos' + (filtroPedido ? '?estado=' + filtroPedido : ''));
  cargarPedidos.datos = pedidos;
  $('#lista-pedidos').innerHTML = pedidos.length ? pedidos.map((p) => `
    <article class="tarjeta pedido">
      <div class="fila encabezado"><h3>#${p.id} · ${esc(p.nombre)}</h3><span><span class="chip ${['novedad', 'devuelto'].includes(p.estado) ? 'mal' : 'ok'}">${esc(estados[p.estado] || p.estado)}</span>${p.anticipo ? ` <span class="chip ${p.anticipo === 'pagado' ? 'ok' : ''}">${p.anticipo === 'pagado' ? '💳 Pagado' : 'Pago pendiente'}</span>` : ''}</span></div>
      <div>${esc(p.producto)} x${p.cantidad} · <strong>${cop(p.total)}</strong></div>
      <div class="suave">${esc(p.ciudad)}, ${esc(p.departamento)} · ${esc(p.direccion)}${p.barrio ? ' · ' + esc(p.barrio) : ''}</div>
      <div class="suave">${p.entrega === 'oficina' ? 'Recoge en oficina' : 'A domicilio'} · ${hora(p.creado)}${p.guia ? ' · Guía ' + esc(p.guia) : ''}${p.reportado_meta ? ' · ✓ Meta' : ''}</div>
      ${p.confirmacion === 'si' ? '<div class="suave">✅ El cliente confirmó por WhatsApp</div>' : p.confirmacion === 'enviada' ? '<div class="suave">⏳ Esperando que el cliente confirme (SÍ/NO)</div>' : p.confirmacion === 'no' ? '<div class="riesgo">❌ El cliente canceló por WhatsApp</div>' : ''}
      ${p.dropi_id ? `<div class="suave">✓ En Dropi (orden ${esc(p.dropi_id)})</div>` : p.dropi_error ? `<div class="riesgo">Dropi: ${esc(p.dropi_error)}. Cópialo a mano o reintenta.</div>` : ''}
      ${p.riesgo >= 25 ? `<div class="riesgo ${p.riesgo >= 50 ? 'alto' : ''}">⚠️ Riesgo de devolución ${p.riesgo >= 50 ? 'ALTO' : 'medio'}: ${p.riesgo_motivos.map(esc).join(', ')}. Llama antes de despachar.</div>` : ''}
      <div class="acciones">
        <button class="btn chico principal" data-copiar="${p.id}">📋 ${yo.tipo_info?.dropi === false ? 'Copiar datos' : 'Copiar para Dropi'}</button>
        ${yo.dropi_auto && yo.tipo_info?.dropi !== false && !p.dropi_id ? `<button class="btn chico" data-dropi="${p.id}">🚀 Enviar a Dropi</button>` : ''}
        <button class="btn chico" data-estado="${p.id}">Cambiar estado</button>
        <a class="btn chico" href="https://wa.me/${esc(p.telefono.replace(/\D/g, '').replace(/^(3\d{9})$/, '57$1'))}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </article>`).join('') : '<p class="suave">No hay pedidos aquí todavía.</p>';
}

$('#exportar-pedidos').onclick = async () => {
  const r = await fetch('/api/pedidos.csv');
  if (!r.ok) return aviso('No se pudo descargar');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await r.blob());
  a.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
};

$('#lista-pedidos').addEventListener('click', async (e) => {
  const copiar = e.target.dataset.copiar, est = e.target.dataset.estado, dropi = e.target.dataset.dropi;
  const p = cargarPedidos.datos?.find((x) => String(x.id) === (copiar || est || dropi));
  if (!p) return;
  if (dropi) {
    e.target.disabled = true;
    try { await api(`/pedidos/${p.id}/dropi`, { method: 'POST' }); aviso('Orden creada en Dropi'); } catch (err) { aviso(err.message); }
    return cargarPedidos();
  }
  if (copiar) {
    await navigator.clipboard.writeText(p.texto_dropi).then(() => aviso('Copiado. Pégalo en Dropi al crear la orden.'), () => prompt('Copia este texto:', p.texto_dropi));
    if (p.estado === 'confirmado') { await api(`/pedidos/${p.id}/estado`, { method: 'POST', body: { estado: 'en_dropi' } }); cargarPedidos(); }
  } else {
    const f = $('#form-estado');
    f.estado.innerHTML = Object.entries(yo.estados).map(([k, v]) => `<option value="${k}" ${k === p.estado ? 'selected' : ''}>${esc(v)}</option>`).join('');
    f.id.value = p.id; f.guia.value = p.guia || ''; f.transportadora.value = p.transportadora || '';
    $('#dlg-estado').showModal();
  }
});

$('#dlg-estado').addEventListener('close', async () => {
  if ($('#dlg-estado').returnValue !== 'guardar') return;
  const f = $('#form-estado');
  try {
    const r = await api(`/pedidos/${f.id.value}/estado`, { method: 'POST', body: { estado: f.estado.value, guia: f.guia.value, transportadora: f.transportadora.value } });
    aviso(r.avisado ? 'Guardado. El cliente ya recibió el aviso.' : 'Guardado.');
  } catch (err) { aviso(err.message); }
  cargarPedidos();
});

// ---- Productos ----
async function cargarProductos() {
  const productos = await api('/productos');
  cargarProductos.datos = productos;
  $('#lista-productos').innerHTML = productos.length ? productos.map((p) => `
    <article class="tarjeta producto">
      <div class="fila encabezado"><h3>${esc(p.nombre)}</h3><span class="chip ${p.activo ? 'ok' : ''}">${p.activo ? 'Activo' : 'Pausado'}</span></div>
      <div><strong>${cop(p.precio_1)}</strong>${p.precio_2 ? ` · 2 por ${cop(p.precio_2)}` : ''}${p.precio_3 ? ` · 3 por ${cop(p.precio_3)}` : ''}</div>
      <div class="suave">${esc(p.descripcion).slice(0, 140)}</div>
      ${p.medios?.length ? `<div class="suave">${[['imagen', '📷'], ['video', '🎬'], ['documento', '📄']].map(([t, i]) => { const n = p.medios.filter((m) => m.tipo === t).length; return n ? `${i} ${n}` : ''; }).filter(Boolean).join(' · ')}</div>` : ''}
      <div class="acciones"><button class="btn chico" data-editar="${p.id}">Editar</button></div>
    </article>`).join('') : '<p class="suave">Agrega tu primer producto para que el bot pueda vender.</p>';
}

function abrirProducto(p = {}) {
  const f = $('#form-producto');
  for (const k of ['id', 'nombre', 'costo', 'precio_1', 'precio_2', 'precio_3', 'dropi_id', 'descripcion', 'preguntas']) f[k].value = p[k] ?? '';
  pintarMedios(p);
  f.activo.checked = p.activo !== 0;
  $('#dlg-producto').showModal();
}
$('#nuevo-producto').onclick = () => abrirProducto();

// Precio con la regla: costo + 20.000 envío + 35.000 ganancia, terminado en 900.
$('#calc-precio').onclick = () => {
  const f = $('#form-producto');
  const p = precioSugerido(f.costo.value);
  if (!p) return aviso('Escribe el costo del proveedor');
  f.precio_1.value = p;
  $('#calc-nota').textContent = `Precio ${cop(p)}: ganas unos ${cop(p - Number(f.costo.value) - ENVIO)} por venta (después del envío).`;
};

// Fotos y videos del producto
function miniatura(m) {
  const vista = m.tipo === 'imagen' ? `<img src="${esc(m.url)}" alt="${esc(m.nombre)}" loading="lazy">`
    : m.tipo === 'video' ? `<video src="${esc(m.url)}" muted preload="metadata"></video>` : `📄<br>${esc(m.nombre)}`;
  return `<div class="medio" title="${esc(m.nombre)}">${vista}<button type="button" data-borrar-medio="${m.id}" aria-label="Quitar">×</button></div>`;
}
function pintarMedios(p) {
  const tiene = !!p.id;
  $('#medios-subir').hidden = !tiene;
  $('#medios-lista').innerHTML = tiene ? (p.medios || []).map(miniatura).join('') : '<p class="suave">Guarda el producto primero y luego agrega fotos y videos.</p>';
}
$('#medios-input').addEventListener('change', async (e) => {
  const f = $('#form-producto'), id = f.id.value;
  for (const archivo of e.target.files) {
    aviso(`Subiendo ${archivo.name}…`);
    try {
      const r = await fetch(`/api/productos/${id}/medios`, { method: 'POST', headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'X-Nombre': encodeURIComponent(archivo.name) }, body: archivo });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'No se pudo subir');
      $('#medios-lista').insertAdjacentHTML('beforeend', miniatura({ id: d.id, url: d.url, nombre: archivo.name, tipo: archivo.type.startsWith('image') ? 'imagen' : archivo.type.startsWith('video') ? 'video' : 'documento' }));
    } catch (err) { aviso(`${archivo.name}: ${err.message}`); }
  }
  e.target.value = '';
  aviso('Archivos listos');
});
$('#medios-lista').addEventListener('click', async (e) => {
  const id = e.target.dataset.borrarMedio;
  if (!id) return;
  try { await api('/medios/' + id, { method: 'DELETE' }); e.target.closest('.medio').remove(); } catch (err) { aviso(err.message); }
});
$('#lista-productos').addEventListener('click', (e) => {
  const p = cargarProductos.datos?.find((x) => String(x.id) === e.target.dataset.editar);
  if (p) abrirProducto(p);
});
$('#dlg-producto').addEventListener('close', async () => {
  if ($('#dlg-producto').returnValue !== 'guardar') return;
  const f = $('#form-producto');
  const datos = Object.fromEntries(new FormData(f));
  datos.activo = f.activo.checked;
  try {
    const r = await api(datos.id ? '/productos/' + datos.id : '/productos', { method: datos.id ? 'PUT' : 'POST', body: datos });
    aviso('Producto guardado. El bot ya lo conoce.');
    if (!datos.id && r.id) { await cargarProductos(); abrirProducto(cargarProductos.datos.find((x) => x.id === r.id)); aviso('Guardado. Ahora agrega fotos y videos.'); return; }
  } catch (err) { aviso(err.message); }
  cargarProductos();
});

// ---- Números ----
filtros($('#filtro-dias'), (v) => { dias = Number(v); cargarNumeros(); });
$('#form-gasto').fecha.value = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
$('#form-gasto').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await api('/gasto', { method: 'POST', body: { fecha: e.target.fecha.value, valor: e.target.valor.value } }); aviso('Gasto guardado'); e.target.valor.value = ''; cargarNumeros(); }
  catch (err) { aviso(err.message); }
});

async function cargarNumeros() {
  const n = await api('/numeros?dias=' + dias);
  $('#alertas').innerHTML = n.alertas.map((a) => `<div class="alerta">⚠️ ${esc(a)}</div>`).join('');
  const kpi = (nombre, valor, mal = false) => `<div class="tarjeta kpi ${mal ? 'mal' : ''}"><div class="valor">${valor}</div><div class="nombre">${nombre}</div></div>`;
  $('#kpis').innerHTML = [
    kpi('Chats nuevos', n.chats),
    kpi('Pedidos', n.pedidos),
    kpi('Ventas', cop(n.ventas)),
    kpi('Cierre (pedidos ÷ chats)', n.cierre + '%'),
    kpi('Costo por compra (meta < 8.000)', cop(n.costo_compra), n.costo_compra > 8000),
    kpi('Costo por chat (meta < 800)', cop(n.costo_chat), n.costo_chat > 800),
    kpi('Pedidos con riesgo alto', n.riesgosos, n.riesgosos > 0),
    ...(n.rentabilidad ? [
      kpi('Ganancia real (entregados − producto − flete − devoluciones − anuncios)', cop(n.rentabilidad.ganancia), n.rentabilidad.ganancia < 0),
      kpi('Tasa de entrega (meta > 80%)', n.rentabilidad.tasa_entrega === null ? '—' : n.rentabilidad.tasa_entrega + '%', n.rentabilidad.tasa_entrega !== null && n.rentabilidad.tasa_entrega < 80),
      kpi(`Ganancia esperada de ${n.rentabilidad.en_camino} pedido(s) en camino`, cop(n.rentabilidad.ganancia_esperada)),
    ] : []),
  ].join('');
  const max = Math.max(1, ...n.estados.map((e) => e.n));
  $('#estados').innerHTML = '<h2>Pedidos por estado</h2>' + (n.estados.length
    ? '<div class="barras">' + n.estados.map((e) => `<div><span>${esc(yo.estados[e.estado] || e.estado)}</span><span class="b" style="width:${(e.n / max) * 100}%"></span><strong>${e.n}</strong></div>`).join('') + '</div>'
    : '<p class="suave">Sin pedidos en este periodo.</p>');
}

// ---- Ajustes ----
async function cargarAjustes() {
  yo = await api('/yo');
  const f = $('#form-ajustes');
  for (const k of ['nombre', 'asesora', 'instrucciones', 'wa_phone_number_id', 'wa_business_account_id', 'plantilla_estado', 'meta_dataset_id', 'dropi_url']) f[k].value = yo[k] ?? '';
  f.recuperar_chats.checked = yo.recuperar_chats;
  f.confirmar_pedidos.checked = yo.confirmar_pedidos;
  f.tipo.innerHTML = Object.entries(yo.tipos || {}).map(([k, v]) => `<option value="${k}" ${k === yo.tipo ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const ag = yo.agenda || { dias: [], inicio: '09:00', fin: '18:00', duracion: 60 };
  f.agenda_inicio.value = ag.inicio; f.agenda_fin.value = ag.fin; f.agenda_duracion.value = String(ag.duracion);
  $('#agenda-dias').innerHTML = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d, k) => `<label class="check"><input type="checkbox" data-dia="${k}" ${ag.dias.includes(k) ? 'checked' : ''}> ${d}</label>`).join('');
  $('#ajustes-agenda').hidden = !['citas', 'interesados'].includes(yo.tipo_info?.modo);
  $('#ajustes-dropi').hidden = yo.tipo_info?.dropi === false;
  $('#ajustes-anticipo').hidden = yo.tipo_info?.dropi !== false;
  const an = yo.anticipo || {};
  f.anticipo.value = an.valor || ''; f.wompi_pub.value = an.wompi_pub || ''; f.wompi_integridad.value = ''; f.wompi_eventos.value = '';
  $('#est-wompi').textContent = an.conectado ? (an.valor ? 'Cobrando' : 'Conectado') : 'Sin conectar'; $('#est-wompi').className = 'chip ' + (an.conectado ? 'ok' : 'mal');
  aplicarTipo();
  f.respuestas.value = yo.respuestas || '';
  f.dropi_auto.checked = yo.dropi_auto;
  f.wa_token.value = ''; f.wa_app_secret.value = '';
  $('#url-wompi').textContent = (yo.webhook?.url || 'https://TU-DOMINIO/webhook').replace(/\/webhook$/, '');
  $('#datos-webhook').innerHTML = yo.webhook ? `En Meta, webhook → URL: <b>${esc(yo.webhook.url)}</b> · Token de verificación: <b>${esc(yo.webhook.token || '(pídelo a soporte)')}</b> · Suscríbete a <b>messages</b>.` : ''; f.meta_capi_token.value = ''; f.dropi_key.value = '';
  const chip = (el, ok) => { el.textContent = ok ? 'Conectado' : 'Sin conectar'; el.className = 'chip ' + (ok ? 'ok' : 'mal'); };
  chip($('#est-wa'), yo.conectado.whatsapp); chip($('#est-meta'), yo.conectado.meta); chip($('#est-dropi'), yo.conectado.dropi);
}
$('#form-ajustes').addEventListener('submit', async (e) => {
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(e.target));
  datos.recuperar_chats = e.target.recuperar_chats.checked;
  datos.confirmar_pedidos = e.target.confirmar_pedidos.checked;
  datos.agenda_dias = [...document.querySelectorAll('#agenda-dias [data-dia]:checked')].map((x) => x.dataset.dia).join(',');
  datos.dropi_auto = e.target.dropi_auto.checked;
  try { await api('/ajustes', { method: 'PUT', body: datos }); aviso('Cambios guardados'); cargarAjustes(); $('#tienda').textContent = datos.nombre; }
  catch (err) { aviso(err.message); }
});
$('#probar-dropi').onclick = async () => {
  try { const r = await api('/dropi/probar', { method: 'POST' }); aviso(`Conectado con Dropi: ${r.ciudades} ciudades disponibles`); }
  catch (err) { aviso(err.message); }
};

// ---- Probar ----
function pintarPrueba(mensajes) {
  const caja = $('#prueba-mensajes');
  caja.innerHTML = mensajes.length ? mensajes.map((m) => `<div class="burbuja ${m.rol}">${esc(m.texto)}</div>`).join('')
    : '<p class="suave centro">Escribe el primer mensaje, como lo haría alguien que vio tu anuncio.</p>';
  caja.scrollTop = caja.scrollHeight;
}
// En Probar, los archivos que mandaría el bot se ven como en WhatsApp.
async function pintarMediosPrueba(medios = []) {
  if (!medios.length) return;
  const caja = $('#prueba-mensajes');
  const marcas = [...caja.querySelectorAll('.burbuja.bot')].filter((b) => /^\[(Foto|Video|PDF)\]/.test(b.textContent));
  medios.forEach((m, i) => {
    const b = marcas[marcas.length - medios.length + i];
    if (!b) return;
    b.innerHTML = m.tipo === 'imagen' ? `<img src="${esc(m.url)}" alt="${esc(m.nombre)}">` : m.tipo === 'video' ? `<video src="${esc(m.url)}" controls></video>` : `📄 ${esc(m.nombre)}`;
  });
}
async function cargarPrueba() { pintarPrueba(await api('/probar')); }
$('#form-prueba').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = e.target.texto, texto = input.value.trim();
  if (!texto) return;
  input.value = ''; input.disabled = true;
  const caja = $('#prueba-mensajes');
  caja.insertAdjacentHTML('beforeend', `<div class="burbuja cliente">${esc(texto)}</div><div class="burbuja bot suave" id="escribiendo">escribiendo…</div>`);
  caja.scrollTop = caja.scrollHeight;
  try {
    const r = await api('/probar', { method: 'POST', body: { texto } });
    await cargarPrueba();
    await pintarMediosPrueba(r.medios);
    if (r.pedido) caja.insertAdjacentHTML('beforeend', `<div class="burbuja pedido-prueba">✅ Aquí el bot creó el pedido (de prueba, no se guarda): ${esc(r.pedido.producto)} x${r.pedido.cantidad}, ${cop(r.pedido.total)}, riesgo ${r.pedido.riesgo}/100</div>`);
    if (r.cita) caja.insertAdjacentHTML('beforeend', `<div class="burbuja pedido-prueba">📅 Aquí el bot agendó la cita (de prueba, no ocupa la agenda): ${esc(r.cita.nombre)}, ${esc(fechaLarga(r.cita.fecha))} a las ${hora12(r.cita.hora)}</div>`);
    if (r.humano) caja.insertAdjacentHTML('beforeend', '<div class="burbuja pedido-prueba">🙋 Aquí el bot pasó el chat a una persona.</div>');
    caja.scrollTop = caja.scrollHeight;
  } catch (err) { $('#escribiendo')?.remove(); aviso(err.message); }
  input.disabled = false; input.focus();
});
$('#reiniciar-prueba').onclick = async () => { await api('/probar/reiniciar', { method: 'POST' }); cargarPrueba(); };

$('#form-clave').onsubmit = async (e) => {
  e.preventDefault();
  try { await api('/clave', { method: 'POST', body: { actual: e.target.actual.value, nueva: e.target.nueva.value } }); e.target.reset(); aviso('Clave cambiada'); }
  catch (err) { aviso(err.message); }
};
$('#salir').onclick = async () => { await api('/salir', { method: 'POST' }).catch(() => {}); mostrarLogin(); };

// Refresca chats cada 15 s mientras la pestaña está abierta.
setInterval(() => { if (!$('#p-chats').hidden && !$('#app').hidden) { cargarChats().catch(() => {}); if (chatAbierto && document.activeElement?.name !== 'texto') abrirChat(chatAbierto).catch(() => {}); } }, 15000);

iniciar().catch(mostrarLogin);
