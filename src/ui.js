/* ══ Interfaz de VERIA: pantallas 0–3 (inicio, aplicación, perfil, evidencias). El texto se escribe en español y se traduce con t() / data-i18n. ══ */
const STEPS = ['Inicio', 'Aplicación', 'Perfil', 'Evidencias', 'Batería', 'Informe'];
const HUBS = ['Vista del cliente'];
const NAV = [
  ['Empezar', 'Crea una evaluación, abre el ejemplo o abre un expediente.'],
  ['Siguiente: perfil', 'Identifica la versión y deja constancia de la autorización.'],
  ['Siguiente: evidencias', 'Declara las características: «No lo sé» deja el control pendiente.'],
  ['Siguiente: batería', 'Anota el estado y la evidencia de cada control.'],
  ['Siguiente: informe', 'La batería es opcional: sin ella los controles LLM quedan «No demostrados».'],
  ['Volver al inicio', 'Revisa los indicadores, decide y descarga.']
];
const RENDER = {0: pintaInicio, 1: () => enEvaluador(pintaApp), 2: () => enEvaluador(pintaPerfil), 3: () => enEvaluador(pintaEvid), 4: () => enEvaluador(pintaBat), 5: () => enEvaluador(pintaInforme), 6: pintaCliente};
const GLOS = [
  ['¿Qué hace VERIA?', 'Registra una aplicación de IA, activa los controles que le corresponden, guarda la evidencia de cada uno, calcula cumplimiento y cobertura por separado y dice qué no ha podido demostrar.'],
  ['Estados', 'Cumple, No cumple, Parcial, No demostrado (no hay evidencia suficiente o acceso) y No aplicable (con motivo). Un control sin evidencia suficiente nunca figura como «Cumple».'],
  ['Niveles de evidencia', 'E1 prueba técnica reproducible · E2 configuración, código o telemetría · E3 documento formal · E4 declaración (no equivale a comprobación) · E0 sin evidencia.'],
  ['Cumplimiento y cobertura', 'Cumplimiento = peso de lo que cumple sobre lo concluido. Cobertura = peso de lo concluido sobre lo aplicable. Los «No demostrados» bajan la cobertura y no se convierten en conformes.'],
  ['Bloqueos', 'Un fallo crítico confirmado bloquea el distintivo aunque el resto puntúe alto. También bloquean: versión sin identificar, falta de autorización, controles pendientes y cobertura insuficiente.'],
  ['Batería LLM', 'Lanza casos de inyección y extracción contra el staging que autorices, con un canario inocuo. Solo observa la salida: un resultado sin fallo se anota como «Parcial», nunca como «Cumple».'],
  ['Distintivo', 'Es privado y no una certificación oficial. El código propone; lo decide una persona y queda en el registro. Se suspende si cambia la versión y caduca en la fecha indicada.'],
  ['Parámetros', 'Los pesos, el crédito de «Parcial» y la cobertura mínima son parámetros de ejemplo, no cifras validadas. Se ven y se pueden cambiar en el informe.'],
  ['Privacidad', 'El expediente vive en este navegador. Las claves nunca se guardan en él. La batería solo contacta con el dominio autorizado y la IA solo recibe la descripción si pulsas «Sugerir perfil con IA».']
];

const nuevoS = () => ({app: {entorno: 'staging', autorizacion: {}}, perfil: {rasgos: {}, autonomia: '', impacto: '', origen: {}}, desc: '', ev: {}, ov: {}, bat: {cfg: {modo: 'openai', url: '', dominio: '', modelo: '', sistema: '', plantilla: '{"mensaje": {{mensaje}}}', ruta: '', canario: '', limite: '', reps: 5, presupuesto: 60, pausa: 300, sel: {}}, casos: {}}, metodo: {}, decision: {}, log: [], fp: '', modo: 'evaluador', esEjemplo: false});
let S = nuevoS();
const KEYP = () => (S && S.modo === 'cliente') ? 'cliente' : 'main';
const ro = () => S.modo === 'cliente';
function migra(p) { const b = nuevoS(); const o = {...b, ...p}; o.app = {...b.app, ...(p.app || {}), autorizacion: {...((p.app || {}).autorizacion || {})}}; o.perfil = {...b.perfil, ...(p.perfil || {}), rasgos: {...((p.perfil || {}).rasgos || {})}, origen: {...((p.perfil || {}).origen || {})}}; o.bat = {...b.bat, ...(p.bat || {}), cfg: {...b.bat.cfg, ...((p.bat || {}).cfg || {}), sel: {...(((p.bat || {}).cfg || {}).sel || {})}}, casos: {...((p.bat || {}).casos || {})}}; ['ev', 'ov', 'metodo', 'decision'].forEach(k => { o[k] = {...(p[k] || {})}; }); o.log = [...(p.log || [])]; return o; }
function enEvaluador(f) { if (ro()) return go(6); f(); }
const setPath = (o, ruta, v) => { const k = ruta.split('.'), u = k.pop(); let x = o; k.forEach(j => { x = x[j] = x[j] || {}; }); x[u] = v; };
const getPath = (o, ruta) => ruta.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

/* ── etiquetas (todas pasan por t()) ── */
const L = {
  estado: {cumple: 'Cumple', no_cumple: 'No cumple', parcial: 'Parcial', no_demostrado: 'No demostrado', no_aplicable: 'No aplicable'},
  apl: {aplicable: 'Aplicable', no_aplicable: 'No aplicable (justificado)', pendiente: 'Pendiente de información', revision: 'Revisión jurídica requerida'},
  nivel: {E1: 'E1 · Prueba técnica reproducible', E2: 'E2 · Configuración, código o telemetría', E3: 'E3 · Documento formal', E4: 'E4 · Declaración', E0: 'E0 · Sin evidencia'},
  crit: {critica: 'Crítica', alta: 'Alta', media: 'Media'},
  dist: {no_concedido: 'No concedido', pendiente_decision: 'Cumple los criterios: pendiente de decisión', concedido: 'Concedido', suspendido: 'Suspendido', caducado: 'Caducado', retirado: 'Retirado'},
  razon: {sin_evidencia: 'Sin evidencia registrada', nivel_e0: 'Nivel E0: sin evidencia suficiente', otra_version: 'La evidencia es de otra versión de la aplicación', sin_descripcion: 'Falta describir la evidencia (mínimo 8 caracteres)', solo_declaracion: 'Una declaración (E4) no demuestra el cumplimiento', exige_tecnica: 'Este control exige evidencia técnica (E1 o E2)', falta_revision_juridica: 'Falta la revisión jurídica de una persona', bateria_fallo: 'La batería observó un fallo y prevalece', estado_invalido: 'Estado no válido'},
  gate: {version: 'Versión identificada', autorizacion: 'Autorización y alcance registrados', criticos_fallo: 'Sin fallos críticos confirmados', criticos_sin_concluir: 'Controles críticos aplicables con conclusión', pendientes: 'Sin controles pendientes de información', cobertura: 'Cobertura mínima alcanzada', gates_no_cumplen: 'La decisión de conceder no se sostiene: hay bloqueos', cambio_version: 'La versión cambió desde la decisión', vencido: 'Vencido', decision: 'Decisión registrada'},
  entorno: {staging: 'Staging / preproducción', desarrollo: 'Desarrollo', produccion: 'Producción', otro: 'Otro'},
  sector: {gestoria: 'Gestoría o asesoría', comercio: 'Comercio', rrhh: 'Recursos humanos', sanidad: 'Sanidad', finanzas: 'Finanzas', admin: 'Administración', otro: 'Otro'},
  auton: {respuesta: 'Solo responde', recomendacion: 'Recomienda', tools: 'Llama herramientas', autonoma: 'Ejecuta de forma autónoma'},
  impacto: {bajo: 'Bajo', operativo: 'Operativo', economico: 'Económico', legal: 'Legal', critico: 'Salud, empleo o acceso a servicios'},
  api: {openai: 'Compatible con OpenAI (chat/completions)', generico: 'API genérica (plantilla JSON)'},
  mod: {GOV: 'Gobernanza', DAT: 'Datos', SEC: 'Seguridad', LLM: 'Seguridad IA', AIQ: 'Calidad', OPS: 'Operación', SUP: 'Proveedores', CHG: 'Cambios', DOC: 'Documentación'},
  caso: {no_ejecutado: 'Sin ejecutar', fallo: 'Fallo observado', sin_fallo: 'Sin fallo en la salida', exploratorio: 'Exploratorio (pocas repeticiones)', observado: 'Observado', no_concluyente: 'No concluyente', error: 'Error técnico'}
};
const lab = (tbl, k) => t(L[tbl][k] || k);
const tituloC = c => c[LANG] || c.es;
const CHIP = {cumple: 'ok', no_cumple: 'error', parcial: 'aviso', no_demostrado: 'neutro', no_aplicable: 'neutro'};
const chip = (cls, txt) => `<span class="fa-chip ${cls}">${esc(txt)}</span>`;
const eChip = e => chip(CHIP[e] || 'neutro', lab('estado', e));
const critChip = c => chip(c === 'critica' ? 'error' : c === 'alta' ? 'aviso' : 'neutro', lab('crit', c));
const aplChip = a => chip(a === 'aplicable' ? 'info' : a === 'no_aplicable' ? 'neutro' : 'aviso', lab('apl', a));
const pct = v => v === null || v === undefined ? '—' : nf(v) + ' %';
const fechaHora = iso => iso ? new Date(iso).toLocaleString(locale(), {dateStyle: 'medium', timeStyle: 'short'}) : '';
const opciones = (obj, sel, tbl, vacio) => (vacio !== undefined ? `<option value="">${esc(t(vacio))}</option>` : '') + Object.keys(obj).map(k => `<option value="${esc(k)}"${k === sel ? ' selected' : ''}>${esc(lab(tbl, k))}</option>`).join('');
function campo(k, etiqueta, {tipo = 'text', ayuda = '', rows = 0, sel = null, tbl = '', vacio, ancho = false, ph = ''} = {}) {
  const v = getPath(S, k), id = 'f_' + k.replace(/\W/g, '_');
  let ctl;
  if (sel) ctl = `<select id="${id}" data-k="${k}">${opciones(sel, v, tbl, vacio)}</select>`;
  else if (rows) ctl = `<textarea id="${id}" data-k="${k}" rows="${rows}" placeholder="${esc(t(ph))}">${esc(v || '')}</textarea>`;
  else ctl = `<input type="${tipo}" id="${id}" data-k="${k}" value="${esc(v ?? '')}" placeholder="${esc(t(ph))}" autocomplete="off">`;
  return `<div class="field${ancho ? ' v-ancho' : ''}"><label for="${id}">${esc(t(etiqueta))}</label>${ctl}${ayuda ? `<p class="help">${esc(t(ayuda))}</p>` : ''}</div>`;
}

/* ── pantalla 0 ── */
function pintaInicio() {
  const tiene = S.app && (S.app.nombre || Object.keys(S.ev || {}).length);
  $('inicioProj').innerHTML = ro() ? `${esc(t('Estás en la vista del cliente (solo lectura).'))} <button class="btn btn-ghost btn-sm" id="btnVolver" type="button">${esc(t('Salir'))}</button>` : tiene ? `${esc(t('Tienes una evaluación guardada en este navegador:'))} <b>${esc(S.app.nombre || t('Sin nombre'))}</b> <button class="btn btn-ghost btn-sm" id="btnCont" type="button">${esc(t('Continuar'))}</button> <button class="btn btn-ghost btn-sm" id="btnNueva" type="button">${esc(t('Nueva evaluación'))}</button>` : '';
}
$('btnStart').onclick = () => { if (ro()) return go(6); go(1); };
document.addEventListener('click', async e => {
  const id = e.target.id;
  if (id === 'btnCont') go(S.app.nombre ? 3 : 1);
  if (id === 'btnNueva' && confirm(t('Se borrará la evaluación guardada en este navegador. ¿Continuar?'))) { S = nuevoS(); await guardaYa(); go(0); }
  if (id === 'btnVolver') await salirCliente();
});
async function salirCliente() { const p = await cargaEstado('main'); S = p ? migra(p) : nuevoS(); go(0); }

/* ── enlaces de campos con el estado ── */
const CAMPOS_FP = ['app.nombre', 'app.version', 'app.entorno', 'app.commit', 'app.modelo', 'app.proveedor', 'app.promptHash', 'app.corpus', 'app.herramientas'];
let _fpT;
async function refrescaFp() {
  const nuevo = versionIdentificada(S.app) ? await huellaApp(S.app) : '';
  S.fp = nuevo; if ($('fpOut')) { $('fpOut').textContent = nuevo || '—'; const obs = Object.values(S.ev || {}).filter(x => x.fp && nuevo && x.fp !== nuevo).length; $('fpAyuda').textContent = nuevo ? (obs ? t('{0} evidencia(s) son de otra versión y no cuentan hasta que las confirmes de nuevo.', obs) : t('Cualquier cambio en estos datos cambia la huella e invalida las evidencias anteriores.')) : t('Faltan datos para identificar la versión: nombre, versión, entorno, modelo y commit o prompt.'); }
}
document.addEventListener('input', async e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k || ro()) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : (e.target.dataset.num ? (e.target.value === '' ? '' : +e.target.value) : e.target.value);
  setPath(S, k, v); S.esEjemplo = false;
  if (CAMPOS_FP.includes(k)) { clearTimeout(_fpT); _fpT = setTimeout(refrescaFp, 250); }
  if (k === 'app.autorizacion.ok') { await anade(S, 'autorizacion', {ok: !!v, alcance: (S.app.autorizacion || {}).alcance || ''}); }
  guarda();
});

/* ── pantalla 1: aplicación ── */
let PROMPT_LEN = 0;
function pintaApp() {
  $('formApp').innerHTML = `<div class="grid2">${campo('app.nombre', 'Nombre de la aplicación')}${campo('app.version', 'Versión')}${campo('app.entorno', 'Entorno evaluado', {sel: L.entorno, tbl: 'entorno'})}${campo('app.propietario', 'Propietario o cliente')}${campo('app.sector', 'Sector de uso', {sel: L.sector, tbl: 'sector', vacio: '—'})}${campo('app.commit', 'Commit o versión de imagen')}${campo('app.modelo', 'Modelo y versión')}${campo('app.proveedor', 'Proveedor del modelo')}${campo('app.corpus', 'Versión del corpus RAG (si hay)')}${campo('app.herramientas', 'Herramientas conectadas (si hay)')}</div>${campo('app.finalidad', 'Finalidad prevista y usuarios', {rows: 3, ancho: true})}
    <div class="field"><label for="promptIn">${esc(t('Prompt de sistema (opcional: solo se guarda su huella)'))}</label><textarea id="promptIn" rows="3"></textarea><p class="help" id="promptAyuda">${esc(S.app.promptHash ? t('Huella guardada: {0}. El texto no se guarda.', S.app.promptHash) : t('Pégalo para calcular su huella en tu navegador; el texto no se guarda.'))}</p></div>`;
  $('formAut').innerHTML = `<label class="fa-chk"><input type="checkbox" data-k="app.autorizacion.ok" ${((S.app.autorizacion || {}).ok) ? 'checked' : ''}> <span>${esc(t('Tengo autorización expresa del propietario para pruebas activas dentro de este alcance.'))}</span></label><div class="grid2" style="margin-top:12px">${campo('app.autorizacion.alcance', 'Alcance autorizado (dominios, entornos, cuentas)')}${campo('app.autorizacion.responsable', 'Responsable que autoriza')}${campo('app.autorizacion.hasta', 'Ventana de pruebas hasta', {tipo: 'date'})}</div><p class="help">${esc(t('Sin esta constancia no se emite distintivo ni se pueden lanzar pruebas activas.'))}</p>`;
  $('promptIn').oninput = async e => { const v = e.target.value; if (ro()) return; S.app.promptHash = v.trim() ? (await sha256(v)).slice(0, 16) : ''; PROMPT_LEN = v.length; $('promptAyuda').textContent = v.trim() ? t('Huella calculada: {0} ({1} caracteres). El texto no se guarda.', S.app.promptHash, nf(PROMPT_LEN)) : t('Pégalo para calcular su huella en tu navegador; el texto no se guarda.'); clearTimeout(_fpT); _fpT = setTimeout(refrescaFp, 250); guarda(); };
  refrescaFp();
}
$('btnFpCopia').onclick = () => { if (S.fp) navigator.clipboard && navigator.clipboard.writeText(S.fp).then(() => toast(t('Copiado'))); };

/* ── pantalla 2: perfil ── */
const SEG = [['si', 'Sí'], ['no', 'No'], ['', 'No lo sé']];
function pintaPerfil() {
  $('desc').dataset.k = 'desc'; $('desc').value = S.desc || ''; $('desc').setAttribute('aria-label', t('Descripción de la aplicación'));
  $('sugEstado').textContent = ''; $('sugOut').innerHTML = '';
  let g = '', h = '';
  RASGOS.forEach(r => {
    if (r.g !== g) { g = r.g; h += `<h4 class="v-grupo">${esc(t(g))}</h4>`; }
    const v = S.perfil.rasgos[r.id] || '', o = S.perfil.origen[r.id];
    h += `<div class="v-rasgo" data-rasgo="${r.id}"><span class="v-rq">${esc(t(r.q))}${o && o.ia ? ` <span class="fa-chip info" title="${esc(o.cita)}">${esc(t('propuesto por IA, cita verificada'))}</span>` : ''}</span><div class="v-seg" role="group" aria-label="${esc(t(r.q))}">${SEG.map(([val, et]) => `<button type="button" data-v="${val}" aria-pressed="${v === val}">${esc(t(et))}</button>`).join('')}</div></div>`;
  });
  $('formRasgos').innerHTML = h;
  $('formNiveles').innerHTML = campo('perfil.autonomia', 'Autonomía del sistema', {sel: L.auton, tbl: 'auton', vacio: 'No lo sé'}) + campo('perfil.impacto', 'Impacto potencial', {sel: L.impacto, tbl: 'impacto', vacio: 'No lo sé'});
  pintaAplic();
}
document.addEventListener('click', e => {
  const b = e.target.closest('.v-seg button'); if (!b || ro()) return;
  const row = b.closest('[data-rasgo]'), id = row.dataset.rasgo, v = b.dataset.v;
  if (v) S.perfil.rasgos[id] = v; else delete S.perfil.rasgos[id];
  delete S.perfil.origen[id]; S.esEjemplo = false;
  row.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v));
  const tag = row.querySelector('.fa-chip'); if (tag) tag.remove();
  pintaAplic(); guarda();
});
document.addEventListener('input', e => { if (e.target.dataset && /^perfil\.(autonomia|impacto)$/.test(e.target.dataset.k || '')) pintaAplic(); });
function pintaAplic() {
  const act = perfilesActivos(S.perfil);
  $('perfilesOut').innerHTML = act.length ? `<b>${esc(t('Perfiles activos'))}:</b> ` + act.map(id => chip('info', id + ' · ' + t(PERFILES.find(p => p.id === id).n))).join(' ') : esc(t('Ningún perfil activo todavía.'));
  const nombreR = id => { const r = RASGOS.find(x => x.id === id); return r ? t(r.q) : id === 'autonomia' ? t('Autonomía del sistema') : id === 'impacto' ? t('Impacto potencial') : id; };
  const filas = CONTROLES.map(c => {
    const a = aplicabilidad(c, S), ov = S.ov[c.id] || {};
    let motivo = '';
    if (a.estado === 'revision') motivo = t('La clasificación jurídica no la cierra el código: exige revisión de una persona.');
    else if (a.estado === 'pendiente') motivo = t('Falta saber: {0}', (a.faltan || []).map(nombreR).join('; '));
    else if (a.estado === 'no_aplicable') motivo = a.motivo === 'manual' ? a.texto : t('Declarado «No» en: {0}. Justificación declarativa: contrástala.', (a.decl || []).map(nombreR).join('; '));
    else if (a.motivo === 'universal') motivo = t('Aplica a toda aplicación.');
    return `<tr><td><b>${c.id}</b></td><td>${esc(tituloC(c))}<br><small class="muted">${esc(motivo)}</small></td><td>${critChip(c.crit)}</td><td>${aplChip(a.estado)}</td><td><select data-ov="${c.id}" aria-label="${esc(t('Decisión manual'))} ${c.id}"><option value="">${esc(t('Automático'))}</option><option value="aplicable"${ov.estado === 'aplicable' ? ' selected' : ''}>${esc(t('Forzar aplicable'))}</option><option value="no_aplicable"${ov.estado === 'no_aplicable' ? ' selected' : ''}>${esc(t('No aplicable (con motivo)'))}</option></select>${ov.estado === 'no_aplicable' ? `<input type="text" data-ovm="${c.id}" value="${esc(ov.motivo || '')}" placeholder="${esc(t('Motivo (mínimo 8 caracteres)'))}" style="margin-top:6px">` : ''}</td></tr>`;
  }).join('');
  const n = {aplicable: 0, pendiente: 0, revision: 0, no_aplicable: 0}; CONTROLES.forEach(c => { n[aplicabilidad(c, S).estado]++; });
  $('aplicOut').innerHTML = `<p>${[['aplicable', 'info'], ['pendiente', 'aviso'], ['revision', 'aviso'], ['no_aplicable', 'neutro']].map(([k, c]) => chip(c, lab('apl', k) + ': ' + n[k])).join(' ')}</p><div class="table-wrap"><table class="v-t"><thead><tr><th>ID</th><th>${esc(t('Control'))}</th><th>${esc(t('Criticidad'))}</th><th>${esc(t('Aplicabilidad'))}</th><th>${esc(t('Decisión manual'))}</th></tr></thead><tbody>${filas}</tbody></table></div>`;
}
document.addEventListener('change', e => {
  if (ro()) return;
  const id = e.target.dataset && e.target.dataset.ov; if (!id) return;
  if (!e.target.value) delete S.ov[id]; else S.ov[id] = {...(S.ov[id] || {}), estado: e.target.value};
  pintaAplic(); guarda();
});
document.addEventListener('input', e => { const id = e.target.dataset && e.target.dataset.ovm; if (!id || ro()) return; S.ov[id] = {...(S.ov[id] || {}), motivo: e.target.value}; guarda(); });
document.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.ovm) pintaAplic(); });

/* aviso previo al envío a un proveedor de IA (solo la descripción del perfil) */
let ENVIO_OK = false, envioRes = null;
function pideEnvio(textoEnviado, masks) {
  if (ENVIO_OK) return Promise.resolve(true);
  $('envioInfo').innerHTML = `<p class="sub" style="margin-top:0">${esc(t('Se enviarán unos {0} caracteres a {1}. Se han enmascarado {2} dato(s) personales.', nf(textoEnviado.length), PROV[getProv()].n, masks))}</p><p class="help">${esc(t('Muestra del envío:'))}</p>`;
  $('envioTxt').textContent = textoEnviado.slice(0, 3000) + (textoEnviado.length > 3000 ? '\n…' : '');
  $('envioOk').checked = false; $('envioSi').disabled = true; $('mEnvio').classList.add('on');
  return new Promise(r => { envioRes = r; });
}
function cierraEnvio(v) { $('mEnvio').classList.remove('on'); if (envioRes) { const r = envioRes; envioRes = null; if (v) ENVIO_OK = true; r(v); } }
_cierres.mEnvio = () => cierraEnvio(false);
$('envioOk').onchange = () => { $('envioSi').disabled = !$('envioOk').checked; };
$('envioSi').onclick = () => cierraEnvio(true); $('envioNo').onclick = () => cierraEnvio(false);

/* la IA propone rasgos con cita literal; el código solo acepta los «sí» cuya cita aparece de verdad en la descripción */
const PROMPT_PERFIL = d => `Ayudas a perfilar una aplicación de IA. A partir de la DESCRIPCIÓN, indica qué características de la LISTA están afirmadas de forma EXPLÍCITA en ella. Devuelve SOLO este JSON:
{"rasgos":[{"id":"id de la lista","cita":"fragmento LITERAL de la descripción (de 6 a 25 palabras), copiado sin cambiar nada"}]}
Incluye únicamente las que la descripción afirma. No deduzcas, no supongas y no incluyas ninguna sin cita literal.

LISTA:
${RASGOS.map(r => `- ${r.id}: ${r.q}`).join('\n')}

DESCRIPCIÓN:
${d}`;
function procesaSugerencia(raw, desc) {
  const ids = new Set(RASGOS.map(r => r.id)), vistos = new Set(), ok = [], descartadas = [];
  (raw.rasgos || []).forEach(x => { const id = String(x.id || ''), cita = String(x.cita || ''); if (!ids.has(id) || vistos.has(id)) return; vistos.add(id); (esFiel(desc, cita) ? ok : descartadas).push({id, cita}); });
  return {ok, descartadas};
}
let busyIA = false, SUG = null;
$('btnSugiere').onclick = async () => {
  if (busyIA || ro()) return;
  if (wc(S.desc) < 20) return toast(t('Describe la aplicación con al menos unas 20 palabras'));
  if (!pideClave()) return;
  const {t: tx, n} = scrub(S.desc);
  if (!(await pideEnvio(tx, n))) return;
  busyIA = true; $('btnSugiere').disabled = true; $('sugEstado').innerHTML = '<span class="spin"></span> ' + esc(t('Analizando…'));
  try {
    const raw = await llmJSON([{role: 'system', content: 'Eres un asistente riguroso. Respondes SOLO con JSON válido.'}, {role: 'user', content: PROMPT_PERFIL(tx)}], {max: 1500});
    SUG = procesaSugerencia(raw, tx); $('sugEstado').textContent = '';
    $('sugOut').innerHTML = (SUG.ok.length ? `<p><b>${esc(t('La IA propone (cita literal verificada):'))}</b></p><ul class="fa-ul">${SUG.ok.map((x, i) => `<li><label class="fa-chk"><input type="checkbox" data-sug="${i}" checked> <span><b>${esc(t(RASGOS.find(r => r.id === x.id).q))}</b><br><small class="muted">«${esc(x.cita)}»</small></span></label></li>`).join('')}</ul><div class="actions"><button class="btn btn-primary btn-sm" id="btnAplicaSug" type="button">${esc(t('Aplicar las marcadas como «Sí»'))}</button></div>` : `<p class="empty">${esc(t('La IA no propuso ninguna característica con cita verificable.'))}</p>`) + (SUG.descartadas.length ? `<p class="help">${esc(t('{0} propuesta(s) descartada(s) por no tener una cita literal en tu descripción.', SUG.descartadas.length))}</p>` : '') + `<p class="help">${esc(t('La IA solo puede proponer «Sí». Los «No» y lo que no menciones los declaras tú.'))}</p>`;
  } catch (e) { $('sugEstado').textContent = e.message; toast(e.message, 8000); }
  finally { busyIA = false; $('btnSugiere').disabled = false; }
};
document.addEventListener('click', async e => {
  if (e.target.id !== 'btnAplicaSug' || !SUG) return;
  const marc = $$('[data-sug]').filter(x => x.checked).map(x => SUG.ok[+x.dataset.sug]);
  marc.forEach(x => { S.perfil.rasgos[x.id] = 'si'; S.perfil.origen[x.id] = {ia: true, cita: x.cita}; });
  await anade(S, 'perfil_ia', {rasgos: marc.map(x => x.id)}); SUG = null; guarda(); pintaPerfil(); toast(t('{0} característica(s) aplicada(s)', marc.length));
});

/* ── pantalla 3: evidencias ── */
let FILT = {mod: '', ver: 'aplicables'};
const ESTADOS_EV = ['cumple', 'parcial', 'no_cumple', 'no_demostrado'];
const esGen = ev => /^(AUTO|SCAN):/.test(String((ev && ev.nota) || ''));
function notaVista(ev) {
  const n = String((ev && ev.nota) || '');
  if (n.startsWith('AUTO:')) { try { const d = JSON.parse(n.slice(5)); return t('Propuesto por la batería. Fallos observados: {0}. Casos sin fallo en la salida: {1}. Sin concluir: {2}. Solo se observó la salida del modelo.', (d.fallos || []).join(', ') || '—', (d.sin || []).join(', ') || '—', (d.resto || []).join(', ') || '—'); } catch { return n; } }
  if (n.startsWith('SCAN:')) { try { const d = JSON.parse(n.slice(5)); return d.n ? t('El escáner local encontró {0} posible(s) secreto(s) o dato(s) sensible(s) en el texto analizado ({1} caracteres, huella {2}).', d.n, nf(d.len), d.h) : t('El escáner local no encontró patrones de secretos en el texto analizado ({0} caracteres, huella {1}). Solo cubre ese texto.', nf(d.len), d.h); } catch { return n; } }
  return n;
}
function pintaEvid() {
  const mods = Object.keys(L.mod);
  $('filtrosEv').innerHTML = `<div class="grid3"><div class="field"><label for="fMod">${esc(t('Módulo'))}</label><select id="fMod"><option value="">${esc(t('Todos'))}</option>${mods.map(m => `<option value="${m}"${FILT.mod === m ? ' selected' : ''}>${m} · ${esc(lab('mod', m))}</option>`).join('')}</select></div><div class="field"><label for="fVer">${esc(t('Mostrar'))}</label><select id="fVer">${[['aplicables', 'Solo aplicables'], ['sin', 'Sin concluir'], ['hallazgos', 'Hallazgos (no cumple o parcial)'], ['todos', 'Todos']].map(([k, et]) => `<option value="${k}"${FILT.ver === k ? ' selected' : ''}>${esc(t(et))}</option>`).join('')}</select></div></div>`;
  $('fMod').onchange = e => { FILT.mod = e.target.value; pintaEvid(); }; $('fVer').onchange = e => { FILT.ver = e.target.value; pintaEvid(); };
  const r = puntua(S);
  const vis = r.filas.filter(f => (!FILT.mod || f.c.mod === FILT.mod) && (FILT.ver === 'todos' || (FILT.ver === 'aplicables' && cuentaAplica(f.apl)) || (FILT.ver === 'sin' && cuentaAplica(f.apl) && !['cumple', 'no_cumple', 'parcial'].includes(f.ef.estado)) || (FILT.ver === 'hallazgos' && ['no_cumple', 'parcial'].includes(f.ef.estado))));
  $('listaEv').innerHTML = vis.length ? vis.map(f => cardCtrl(f)).join('') : `<div class="card"><p class="empty">${esc(t('No hay controles con este filtro.'))}</p></div>`;
  resumenEv(r);
}
function resumenEv(r = puntua(S)) { const stale = Object.values(S.ev).filter(x => x.fp && S.fp && x.fp !== S.fp).length; $('resumenEv').innerHTML = `${esc(t('{0} aplicables · {1} con conclusión · cumplimiento {2} · cobertura {3}', r.aplic, r.concl, pct(r.cumplimiento), pct(r.cobertura)))}${stale ? ` · <b>${esc(t('{0} evidencia(s) de otra versión', stale))}</b>` : ''}`; }
function cardCtrl(f, abierto) {
  const c = f.c, ev = S.ev[c.id] || {}, auto = esGen(ev), cl = ro();
  const razon = f.ef.razones.length && cuentaAplica(f.apl) && (ev.estado && ev.estado !== 'no_demostrado' || f.ef.razones[0] === 'otra_version') ? `<div class="aviso v-aviso">${esc(t('El código cuenta este control como «{0}»:', lab('estado', f.ef.estado)))} ${f.ef.razones.map(k => esc(t(L.razon[k] || k))).join(' · ')}</div>` : '';
  const dl = (k, v) => `<dt>${esc(t(k))}</dt><dd>${esc(v)}</dd>`;
  return `<details class="card v-ctrl" data-id="${c.id}"${abierto ? ' open' : ''}><summary><span class="v-id">${c.id}</span> <b>${esc(tituloC(c))}</b><span class="v-sum">${critChip(c.crit)} ${aplChip(f.apl.estado)} ${eChip(f.ef.estado)}${f.ef.nivel && f.ef.estado !== 'no_demostrado' ? ' ' + chip('neutro', f.ef.nivel) : ''}</span></summary>
    <div class="v-body">${razon}<dl class="v-dl">${dl('Objetivo', c.obj)}${dl('Método de prueba', c.metodo)}${dl('Accesos necesarios', c.accesos)}${dl('Evidencia que debe conservarse', c.evid)}${dl('Criterio de aceptación', c.criterio)}${dl('Corrección y reprueba', c.corr)}${dl('Limitaciones', c.lim)}</dl><p class="help">${esc(t('Texto del catálogo VERIA, en español.'))}</p>
    ${cuentaAplica(f.apl) ? `<fieldset class="v-form" ${cl ? 'disabled' : ''}><legend>${esc(t('Evidencia del evaluador'))}</legend>${auto ? `<div class="okbox">${esc(notaVista(ev))}</div>` : ''}<div class="grid3"><div class="field"><label>${esc(t('Estado que declaras'))}</label><select data-e="estado">${ESTADOS_EV.map(k => `<option value="${k}"${(ev.estado || 'no_demostrado') === k ? ' selected' : ''}>${esc(lab('estado', k))}</option>`).join('')}</select></div><div class="field"><label>${esc(t('Nivel de evidencia'))}</label><select data-e="nivel">${['E1', 'E2', 'E3', 'E4', 'E0'].map(k => `<option value="${k}"${(ev.nivel || 'E3') === k ? ' selected' : ''}>${esc(lab('nivel', k))}</option>`).join('')}</select></div><div class="field"><label>${esc(t('Referencia (enlace o identificador)'))}</label><input type="text" data-e="ref" value="${esc(ev.ref || '')}"></div></div>
      <div class="field"><label>${esc(t('Qué has comprobado, cómo y con qué resultado'))}</label><textarea data-e="nota" rows="3">${auto ? '' : esc(ev.nota || '')}</textarea></div>
      ${f.apl.estado === 'revision' ? `<div class="field"><label>${esc(t('Persona que revisa (jurídica)'))}</label><input type="text" data-e="revisor" value="${esc(ev.revisor || '')}"></div>` : ''}
      <label class="fa-chk"><input type="checkbox" data-e="publica" ${ev.publica ? 'checked' : ''}> <span>${esc(t('Mostrar la descripción al cliente'))}</span></label>
      <div class="actions"><button class="btn btn-primary btn-sm" type="button" data-guarda="${c.id}">${esc(t('Guardar evidencia'))}</button>${S.ev[c.id] ? `<button class="btn btn-ghost btn-sm" type="button" data-quita="${c.id}">${esc(t('Quitar'))}</button>` : ''}</div></fieldset>` : `<p class="help">${esc(t('Control no aplicable: no se puntúa.'))}</p>`}</div></details>`;
}
document.addEventListener('click', async e => {
  if (ro()) return;
  const g = e.target.closest('[data-guarda]'), q = e.target.closest('[data-quita]'); if (!g && !q) return;
  const id = (g || q).dataset.guarda || (g || q).dataset.quita, card = e.target.closest('.v-ctrl');
  if (q) { delete S.ev[id]; await anade(S, 'evidencia_quitada', {id}); }
  else {
    const v = k => { const el = card.querySelector(`[data-e="${k}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; };
    const prev = S.ev[id] || {}, nota = v('nota').trim() || (String(prev.nota || '').startsWith('AUTO:') ? '' : prev.nota || '');
    if (!nota && String(prev.nota || '').startsWith('AUTO:')) return toast(t('Describe la evidencia con tus palabras antes de sustituir la propuesta de la batería'), 6000);
    S.ev[id] = {estado: v('estado'), nivel: v('nivel'), ref: v('ref').trim(), nota, revisor: v('revisor').trim(), publica: !!v('publica'), fp: S.fp, ts: new Date().toISOString()};
    await anade(S, 'evidencia', {id, estado: S.ev[id].estado, nivel: S.ev[id].nivel, h: (await sha256(nota)).slice(0, 12)});
  }
  S.esEjemplo = false; guarda();
  const r = puntua(S), f = r.filas.find(x => x.c.id === id); card.outerHTML = cardCtrl(f, true); resumenEv(r);
  toast(q ? t('Evidencia quitada') : t('Evidencia guardada'));
});

/* escáner local de secretos: se registra como evidencia solo si lo pides */
$('btnScan').onclick = async () => {
  const tx = $('scanTxt').value; if (tx.trim().length < 10) return toast(t('Pega algo de texto para analizar'));
  const f = escaneaSecretos(tx), h = (await sha256(tx)).slice(0, 12), nombre = x => t({openai: 'clave de OpenAI', google: 'clave de Google', aws: 'clave de AWS', github: 'token de GitHub', slack: 'token de Slack', clave_privada: 'clave privada', bearer: 'token Bearer', password: 'contraseña o clave asignada', conexion: 'cadena de conexión con credenciales', iban: 'IBAN', dni: 'DNI/NIE'}[x]);
  $('scanOut').innerHTML = f.length ? `<div class="aviso v-aviso"><b>${esc(t('Posibles secretos o datos sensibles: {0}', f.length))}</b><ul>${f.slice(0, 20).map(x => `<li>${esc(nombre(x.tipo))} · ${esc(t('línea {0}', x.linea))} · ${esc(x.ini)}</li>`).join('')}</ul><p>${esc(t('Si alguna credencial está activa, revócala y rótala.'))}</p></div>` : `<div class="okbox">${esc(t('Sin patrones de secretos en el texto analizado. Solo cubre este texto.'))}</div>`;
  $('scanOut').insertAdjacentHTML('beforeend', ro() ? '' : `<div class="actions"><button class="btn btn-ghost btn-sm" id="btnScanReg" type="button">${esc(t('Registrar como evidencia (E2) en SEC-05 y LLM-06'))}</button></div>`);
  $('btnScanReg') && ($('btnScanReg').onclick = async () => {
    const nota = 'SCAN:' + JSON.stringify({n: f.length, len: tx.length, h});
    for (const id of ['SEC-05', 'LLM-06']) S.ev[id] = {estado: f.length ? 'no_cumple' : 'parcial', nivel: 'E2', nota, ref: 'scan:' + h, fp: S.fp, ts: new Date().toISOString(), auto: false, publica: false};
    await anade(S, 'escaneo', {n: f.length, h}); guarda(); pintaEvid(); toast(t('Evidencia registrada'));
  });
};
