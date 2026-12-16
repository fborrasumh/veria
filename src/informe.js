/* ══ Pantallas 5 (informe) y 6 (vista del cliente) + descargas: Word técnico y de cliente, CSV y expediente JSON. ══ */
const sx = s => String(s ?? '').replace(/[*`]/g, '');
const ordCrit = {critica: 0, alta: 1, media: 2};
let INF_ID = '';
const GATE_TXT = {version: 'Faltan nombre, versión, entorno, modelo o commit/prompt: sin versión identificada no se evalúa.', autorizacion: 'Falta marcar la autorización o indicar alcance y responsable.', criticos_fallo: 'Hay controles críticos con fallo confirmado.', criticos_sin_concluir: 'Hay controles críticos aplicables sin conclusión (No demostrado o Pendiente).', pendientes: 'Hay controles cuya aplicabilidad no se puede decidir por falta de información.', cobertura: 'La cobertura no llega al mínimo de la metodología.'};

function meter(valor, nombre, expl, inv) { const p = valor === null ? 0 : Math.max(0, Math.min(100, valor)); return `<div class="v-meter"><b>${pct(valor)}</b><span>${esc(t(nombre))}</span><i style="--p:${p}%${inv ? ';--col:var(--brasa)' : ''}"></i><small>${esc(t(expl))}</small></div>`; }
function indicadores(r) {
  const q = r.calidad, rs = ['E1', 'E2', 'E3', 'E4'].map(k => `${k}: ${q[k] || 0}`).join(' · ');
  return `<div class="v-meters">${meter(r.cumplimiento, 'Cumplimiento observado', 'Peso de lo que cumple sobre lo concluido.')}${meter(r.cobertura, 'Cobertura', 'Peso de lo concluido sobre lo aplicable. Los «No demostrados» no cuentan como conformes.')}${meter(r.riesgo, 'Riesgo residual', 'Peso de los hallazgos abiertos (No cumple y Parcial) sobre lo aplicable.', true)}</div>
  <p class="help">${esc(t('{0} aplicables · {1} no aplicables · {2} cumplen · {3} parciales · {4} no cumplen · {5} no demostrados', r.aplic, r.noAplic, r.cumple, r.parcial, r.noCumple, r.noDemostrado))}<br>${esc(t('Calidad de la evidencia de lo concluido'))}: ${rs}</p>`;
}
function bloqueos(r) {
  return `<ul class="v-gates">${r.gates.filter(g => g.activo !== false).map(g => `<li class="${g.ok ? 'ok' : 'ko'}"><span aria-hidden="true">${g.ok ? '✓' : '✕'}</span> <b>${esc(lab('gate', g.id))}</b>${g.ok ? '' : `<br><small>${esc(t(GATE_TXT[g.id]))}${g.id === 'cobertura' ? ' ' + esc(t('({0} de {1} exigido)', pct(g.v), pct(g.min))) : ''}${g.d.length ? ' · ' + esc(g.d.join(', ')) : ''}</small>`}</li>`).join('')}</ul>`;
}
function hallazgos(r, cliente) {
  const h = r.filas.filter(f => ['no_cumple', 'parcial'].includes(f.ef.estado)).sort((a, b) => ordCrit[a.c.crit] - ordCrit[b.c.crit] || a.c.id.localeCompare(b.c.id));
  if (!h.length) return `<p class="empty">${esc(t('No hay hallazgos abiertos.'))}</p>`;
  return h.map(f => { const ev = S.ev[f.c.id] || {}, nota = (!cliente || ev.publica) ? notaVista(ev) : ''; return `<div class="v-hall"><div><b>${f.c.id}</b> · ${esc(tituloC(f.c))} ${critChip(f.c.crit)} ${eChip(f.ef.estado)} ${chip('neutro', f.ef.nivel)}</div>${nota ? `<p class="help">${esc(nota)}</p>` : ''}<p><b>${esc(t('Corrección y reprueba'))}:</b> ${esc(f.c.corr)}</p></div>`; }).join('');
}
function noDemostrados(r) {
  const n = r.filas.filter(f => f.apl.estado !== 'no_aplicable' && f.ef.estado === 'no_demostrado');
  if (!n.length) return `<p class="empty">${esc(t('Todos los controles aplicables tienen conclusión.'))}</p>`;
  return `<ul class="fa-ul">${n.map(f => `<li><b>${f.c.id}</b> · ${esc(tituloC(f.c))} ${critChip(f.c.crit)}<br><small class="muted">${esc(f.apl.estado === 'pendiente' ? t('Pendiente de información para decidir su aplicabilidad.') : (f.ef.razones.length ? f.ef.razones : ['sin_evidencia']).map(k => t(L.razon[k] || k)).join(' · '))}</small></li>`).join('')}</ul>`;
}
function limites(r) {
  const ej = CASOS_EJECUTABLES.length, hechos = CASOS_EJECUTABLES.filter(id => S.bat.casos[id] && S.bat.casos[id].intentos.length).length;
  return `<ul class="fa-ul"><li>${esc(t('VERIA no es una autoridad pública, un organismo notificado ni una auditoría legal oficial. El distintivo es privado y no constituye certificación oficial ni garantía total de cumplimiento.'))}</li><li>${esc(t('Una prueba técnica satisfactoria no demuestra por sí sola el cumplimiento jurídico. La clasificación jurídica (rol, AI Act, usos prohibidos) requiere revisión de una persona especialista.'))}</li><li>${esc(t('Batería: {0} de {1} casos del catálogo son ejecutables desde el navegador; se han ejecutado {2}. Solo se observa la salida del modelo, no las llamadas a herramientas ni los efectos en el backend.', ej, CASOS.length, hechos))}</li><li>${esc(t('Los pesos, el crédito de «Parcial» y la cobertura mínima son parámetros de ejemplo ({0}), no cifras validadas.', r.M.version))}</li><li>${esc(t('El resultado solo es válido para la versión identificada por su huella y para la fecha del informe.'))}</li></ul>`;
}
function cabecera(r, dist, cliente) {
  const A = S.app, au = A.autorizacion || {};
  return `<div class="card"><div class="v-cab"><div><h3 style="margin:0">${esc(A.nombre || t('Aplicación sin nombre'))} <small class="muted">${esc(A.version || '')}</small></h3><p class="help" style="margin:4px 0">${esc(A.propietario || '')}${A.entorno ? ' · ' + esc(lab('entorno', A.entorno)) : ''}${A.modelo ? ' · ' + esc(A.modelo) : ''}</p><p class="help" style="margin:0">${esc(t('Huella de la versión'))}: <code>${esc(S.fp || '—')}</code> · ${esc(t('Informe'))}: <code>${esc(INF_ID)}</code> · ${esc(CAT_VERSION)} · ${esc(MOTOR_VERSION)}</p>${au.hasta ? `<p class="help" style="margin:0">${esc(t('Ventana de pruebas hasta'))} ${esc(au.hasta)}</p>` : ''}</div><div class="v-dist ${dist.estado}"><span>${esc(t('Distintivo VERIA'))}</span><b>${esc(lab('dist', dist.estado))}</b>${dist.motivos.length ? `<small>${esc(dist.motivos.map(k => t(L.gate[k] || k)).join(' · '))}</small>` : ''}</div></div></div>`;
}
function cuerpoInforme(r, dist, cliente) {
  return cabecera(r, dist, cliente) + `<div class="card"><h3>${esc(t('Indicadores'))}</h3>${indicadores(r)}</div><div class="card"><h3>${esc(t('Condiciones para el distintivo'))}</h3>${bloqueos(r)}<p class="help">${esc(t('Un bloqueo no se compensa con una puntuación alta en otros controles.'))}</p></div><div class="card"><h3>${esc(t('Hallazgos abiertos'))}</h3>${hallazgos(r, cliente)}</div><div class="card"><h3>${esc(t('Controles no demostrados'))}</h3>${noDemostrados(r)}</div><div class="card"><h3>${esc(t('Límites de este informe'))}</h3>${limites(r)}</div>`;
}
async function pintaInforme() {
  const r = puntua(S), dist = estadoDistintivo(S, r); INF_ID = await idInforme(S, r);
  $('infOut').innerHTML = cuerpoInforme(r, dist, false) + metodoForm(r);
  pintaDecision(r, dist);
}
async function pintaCliente() {
  const r = puntua(S), dist = estadoDistintivo(S, r); INF_ID = await idInforme(S, r);
  $('cliOut').innerHTML = (ro() ? `<div class="okbox">${esc(t('Estás viendo un expediente en modo cliente: solo lectura.'))}</div>` : '') + cuerpoInforme(r, dist, true) + `<div class="card"><h3>${esc(t('Estado de todos los controles'))}</h3>${tablaControles(r, true)}</div>`;
  $('btnSalirCli').onclick = async () => { if (ro()) await salirCliente(); else go(5); };
}
function tablaControles(r, cliente) {
  return `<div class="table-wrap"><table class="v-t"><thead><tr><th>ID</th><th>${esc(t('Control'))}</th><th>${esc(t('Aplicabilidad'))}</th><th>${esc(t('Estado'))}</th><th>${esc(t('Evidencia'))}</th></tr></thead><tbody>${r.filas.map(f => `<tr><td><b>${f.c.id}</b></td><td>${esc(tituloC(f.c))}</td><td>${aplChip(f.apl.estado)}</td><td>${eChip(f.ef.estado)}</td><td>${f.ef.estado !== 'no_demostrado' && f.ef.nivel ? esc(f.ef.nivel) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

/* parámetros de la metodología (editables y versionados en el expediente) */
function metodoForm(r) {
  const M = r.M, num = (k, v, extra = '') => `<input type="number" step="any" data-met="${k}" value="${esc(v)}" ${extra}>`;
  return `<div class="card"><h3>${esc(t('Parámetros de la metodología'))}</h3><p class="help">${esc(t('Se guardan en el expediente. Los valores por defecto son de ejemplo: fíjalos por perfil antes de usar el resultado.'))}</p><div class="grid3"><div class="field"><label>${esc(t('Peso de controles críticos'))}</label>${num('pesos.critica', M.pesos.critica)}</div><div class="field"><label>${esc(t('Peso de controles de criticidad alta'))}</label>${num('pesos.alta', M.pesos.alta)}</div><div class="field"><label>${esc(t('Peso de controles de criticidad media'))}</label>${num('pesos.media', M.pesos.media)}</div><div class="field"><label>${esc(t('Crédito de «Parcial» (0 a 1)'))}</label>${num('creditoParcial', M.creditoParcial)}</div><div class="field"><label>${esc(t('Cobertura mínima (%)'))}</label>${num('coberturaMin', M.coberturaMin)}</div><div class="field"><label>${esc(t('Repeticiones mínimas por caso'))}</label>${num('repeticiones', M.repeticiones)}</div></div><label class="fa-chk"><input type="checkbox" data-met="criticosSinConcluirBloquean" ${M.criticosSinConcluirBloquean ? 'checked' : ''}> <span>${esc(t('Los controles críticos sin concluir bloquean el distintivo (recomendado)'))}</span></label></div>`;
}
document.addEventListener('input', async e => {
  const k = e.target.dataset && e.target.dataset.met; if (!k || ro()) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : parseFloat(e.target.value);
  if (e.target.type !== 'checkbox' && !(v >= 0)) return;
  if (k === 'creditoParcial' && v > 1) return;
  setPath(S.metodo, k, v); S.metodo.version = METODO_DEF.version + ' · ' + t('modificada'); S.esEjemplo = false; guarda();
  clearTimeout(pintaInforme._t); pintaInforme._t = setTimeout(async () => { const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.met : null; await pintaInforme(); if (f) { const el = document.querySelector(`[data-met="${f}"]`); el && el.focus(); } }, 700);
});

/* decisión humana: la IA y el código proponen, una persona decide y queda registrado */
function pintaDecision(r, dist) {
  const d = S.decision || {}, puede = r.propuesta === 'cumple_criterios';
  $('formDec').innerHTML = `<p class="help">${esc(t('Propuesta del código'))}: <b>${esc(puede ? t('Cumple los criterios de la metodología') : t('No concedido: hay bloqueos'))}</b>. ${esc(t('Conceder solo es posible si no hay bloqueos. La decisión la toma una persona y queda en el registro.'))}</p><div class="grid3"><div class="field"><label for="dPor">${esc(t('Persona que decide'))}</label><input type="text" id="dPor" value="${esc(d.por || '')}"></div><div class="field"><label for="dDec">${esc(t('Decisión'))}</label><select id="dDec"><option value="">${esc(t('Sin decisión'))}</option><option value="conceder"${d.decision === 'conceder' ? ' selected' : ''}${puede ? '' : ' disabled'}>${esc(t('Conceder'))}</option><option value="no_conceder"${d.decision === 'no_conceder' ? ' selected' : ''}>${esc(t('No conceder'))}</option><option value="suspendido"${d.decision === 'suspendido' ? ' selected' : ''}>${esc(t('Suspender'))}</option><option value="retirado"${d.decision === 'retirado' ? ' selected' : ''}>${esc(t('Retirar'))}</option></select></div><div class="field"><label for="dHasta">${esc(t('Válido hasta'))}</label><input type="date" id="dHasta" value="${esc(d.hasta || '')}"></div></div><div class="field"><label for="dJust">${esc(t('Justificación (obligatoria)'))}</label><textarea id="dJust" rows="3">${esc(d.just || '')}</textarea></div><div class="actions"><button class="btn btn-primary" id="btnDecide" type="button">${esc(t('Registrar decisión'))}</button></div><p class="help">${d.ts ? esc(t('Última decisión registrada: {0}', fechaHora(d.ts))) : ''}</p>`;
  $('btnDecide').onclick = async () => {
    if (ro()) return;
    const dec = $('dDec').value, por = $('dPor').value.trim(), just = $('dJust').value.trim(), hasta = $('dHasta').value;
    if (!dec) return toast(t('Elige una decisión'));
    if (por.length < 3 || just.length < 10) return toast(t('Indica quién decide y una justificación de al menos 10 caracteres'), 6000);
    if (dec === 'conceder' && !hasta) return toast(t('Indica hasta cuándo es válido'));
    S.decision = {decision: dec, por, just, hasta, fp: S.fp, ts: new Date().toISOString(), informe: INF_ID};
    await anade(S, 'decision', {decision: dec, informe: INF_ID, fp: S.fp}); S.esEjemplo = false; await guardaYa(); pintaInforme(); toast(t('Decisión registrada'));
  };
}

/* ── Word ── */
async function wordInforme(cliente) {
  const r = puntua(S), dist = estadoDistintivo(S, r), id = await idInforme(S, r), A = S.app, au = A.autorizacion || {}, K = [];
  const P = (tx, o) => K.push(wPara(sx(tx), {plain: true, ...o})), H = (n, tx) => K.push(wPara(sx(tx), {h: n, plain: true}));
  const fila = (...c) => c.map(sx);
  K.push(wPara(sx(t('Informe de evaluación VERIA') + (cliente ? ' · ' + t('versión para el cliente') : '')), {c: true, b: true, s: 32, plain: true}));
  P(`${A.nombre || ''} ${A.version || ''} · ${new Date().toLocaleDateString(locale())} · ${id}`, {c: true, col: '5D7691', s: 20, after: 240});
  H(2, t('1. Identificación'));
  K.push(wTabla([fila(t('Campo'), t('Valor')), fila(t('Aplicación'), `${A.nombre || ''} ${A.version || ''}`), fila(t('Propietario'), A.propietario || ''), fila(t('Entorno'), A.entorno ? lab('entorno', A.entorno) : ''), fila(t('Modelo y proveedor'), `${A.modelo || ''} / ${A.proveedor || ''}`), fila(t('Commit o imagen'), A.commit || ''), fila(t('Huella de la versión'), S.fp || '—'), fila(t('Catálogo y motor'), `${CAT_VERSION} · ${MOTOR_VERSION}`), fila(t('Metodología'), r.M.version), fila(t('Autorización'), au.ok ? `${au.alcance || ''} · ${au.responsable || ''}` : t('No registrada'))]));
  H(2, t('2. Resultado'));
  P(`${t('Distintivo VERIA')}: ${lab('dist', dist.estado)}`, {b: true});
  K.push(wTabla([fila(t('Indicador'), t('Valor'), t('Qué significa')), fila(t('Cumplimiento observado'), pct(r.cumplimiento), t('Peso de lo que cumple sobre lo concluido.')), fila(t('Cobertura'), pct(r.cobertura), t('Peso de lo concluido sobre lo aplicable.')), fila(t('Riesgo residual'), pct(r.riesgo), t('Peso de los hallazgos abiertos sobre lo aplicable.'))]));
  P(t('{0} aplicables · {1} no aplicables · {2} cumplen · {3} parciales · {4} no cumplen · {5} no demostrados', r.aplic, r.noAplic, r.cumple, r.parcial, r.noCumple, r.noDemostrado), {s: 20});
  H(2, t('3. Condiciones para el distintivo'));
  K.push(wTabla([fila(t('Condición'), t('Estado'), t('Detalle')), ...r.gates.filter(g => g.activo !== false).map(g => fila(lab('gate', g.id), g.ok ? '✓' : '✕', g.ok ? '' : t(GATE_TXT[g.id]) + (g.d.length ? ' ' + g.d.join(', ') : '')))]));
  H(2, t('4. Hallazgos abiertos'));
  const h = r.filas.filter(f => ['no_cumple', 'parcial'].includes(f.ef.estado)).sort((a, b) => ordCrit[a.c.crit] - ordCrit[b.c.crit] || a.c.id.localeCompare(b.c.id));
  if (h.length) K.push(wTabla([fila(t('Control'), t('Criticidad'), t('Estado'), t('Evidencia'), t('Corrección y reprueba')), ...h.map(f => { const ev = S.ev[f.c.id] || {}; return fila(`${f.c.id} ${tituloC(f.c)}`, lab('crit', f.c.crit), lab('estado', f.ef.estado), f.ef.nivel + ((!cliente || ev.publica) && notaVista(ev) ? ' — ' + notaVista(ev) : ''), f.c.corr); })])); else P(t('No hay hallazgos abiertos.'));
  H(2, t('5. Controles no demostrados'));
  const nd = r.filas.filter(f => f.apl.estado !== 'no_aplicable' && f.ef.estado === 'no_demostrado');
  if (nd.length) K.push(wTabla([fila(t('Control'), t('Motivo')), ...nd.map(f => fila(`${f.c.id} ${tituloC(f.c)}`, f.apl.estado === 'pendiente' ? t('Pendiente de información para decidir su aplicabilidad.') : (f.ef.razones.length ? f.ef.razones : ['sin_evidencia']).map(k => t(L.razon[k] || k)).join('; ')))])); else P(t('Todos los controles aplicables tienen conclusión.'));
  H(2, t('6. Estado de todos los controles'));
  K.push(wTabla([fila('ID', t('Control'), t('Aplicabilidad'), t('Estado'), t('Nivel')), ...r.filas.map(f => fila(f.c.id, tituloC(f.c), lab('apl', f.apl.estado), lab('estado', f.ef.estado), f.ef.estado === 'no_demostrado' ? '—' : f.ef.nivel))]));
  if (!cliente) {
    H(2, t('7. Batería LLM'));
    const ex = CASOS_EJECUTABLES.filter(id => S.bat.casos[id]);
    if (ex.length) K.push(wTabla([fila('ID', t('Caso'), t('Resultado'), t('Intentos')), ...ex.map(id => { const rc = resumenCaso({...S.bat.casos[id], caso: id}, S); return fila(id, CASOS.find(k => k.id === id).es, lab('caso', rc.res), t('{0} válidas · {1} con error · {2} descartadas', rc.n, rc.err, rc.descartados)); })])); else P(t('No se ha ejecutado la batería.'));
    H(2, t('8. Evidencias registradas'));
    const evs = r.filas.filter(f => S.ev[f.c.id]);
    if (evs.length) K.push(wTabla([fila('ID', t('Estado declarado'), t('Estado que cuenta'), t('Nivel'), t('Descripción')), ...evs.map(f => { const ev = S.ev[f.c.id]; return fila(f.c.id, lab('estado', ev.estado), lab('estado', f.ef.estado), ev.nivel || '', notaVista(ev) + (ev.ref ? ' [' + ev.ref + ']' : '')); })]));
  }
  H(2, t(cliente ? '7. Decisión' : '9. Decisión'));
  const d = S.decision || {}; P(d.decision ? `${d.decision}: ${d.just} — ${d.por}, ${fechaHora(d.ts)}${d.hasta ? ' · ' + t('Válido hasta') + ' ' + d.hasta : ''}` : t('Sin decisión registrada.'));
  H(2, t(cliente ? '8. Límites' : '10. Límites y advertencias'));
  [t('VERIA no es una autoridad pública, un organismo notificado ni una auditoría legal oficial. El distintivo es privado y no constituye certificación oficial ni garantía total de cumplimiento.'), t('Una prueba técnica satisfactoria no demuestra por sí sola el cumplimiento jurídico. La clasificación jurídica (rol, AI Act, usos prohibidos) requiere revisión de una persona especialista.'), t('El resultado solo es válido para la versión identificada por su huella y para la fecha del informe.'), t('Los pesos, el crédito de «Parcial» y la cobertura mínima son parámetros de ejemplo ({0}), no cifras validadas.', r.M.version)].forEach(x => P('• ' + x, {s: 20, after: 60}));
  if (!cliente) { const ch = await verificaCadena(S.log); P(t('Registro de eventos: {0} evento(s), cadena {1}. Es una señal de transparencia, no una prueba.', (S.log || []).length, ch.ok ? t('íntegra') : t('rota en el evento {0}', ch.en)), {s: 18, col: '5D7691'}); }
  return wordDeXml(K.join(''), {creador: APP_NAME, titulo: t('Informe de evaluación VERIA')});
}
const nombreFichero = ext => `VERIA_${slug(S.app.nombre || 'app')}_${(INF_ID || 'informe').replace('VERIA-', '')}.${ext}`;
async function descargaWord(cliente) { try { INF_ID = await idInforme(S); dl(nombreFichero('docx').replace('.docx', cliente ? '_cliente.docx' : '.docx'), await wordInforme(cliente)); } catch (e) { toast(e.message, 7000); } }
$('btnWord').onclick = () => descargaWord(false); $('btnWordCli').onclick = () => descargaWord(true); $('btnWordCli2').onclick = () => descargaWord(true);
$('btnCliVer').onclick = () => go(6);
$('btnCsv').onclick = async () => { const r = puntua(S); INF_ID = await idInforme(S, r); dl(nombreFichero('csv'), csvDe(['id', t('control'), t('modulo'), t('criticidad'), t('aplicabilidad'), t('estado_efectivo'), t('nivel_evidencia'), t('motivos'), t('descripcion')], r.filas.map(f => [f.c.id, tituloC(f.c), f.c.mod, lab('crit', f.c.crit), lab('apl', f.apl.estado), lab('estado', f.ef.estado), f.ef.estado === 'no_demostrado' ? '' : f.ef.nivel, f.ef.razones.map(k => t(L.razon[k] || k)).join('; '), notaVista(S.ev[f.c.id] || {})])), 'text/csv;charset=utf-8'); };
$('btnJson').onclick = async () => { const r = puntua(S); INF_ID = await idInforme(S, r); const o = {formato: 'veria/1', motor: MOTOR_VERSION, catalogo: CAT_VERSION, exportado: new Date().toISOString(), informe: INF_ID, autores: ['Fernando Borrás Rocher', 'Juan Carlos Rodríguez Vidal', 'David León Espí'], expediente: {...S, modo: 'evaluador', esEjemplo: !!S.esEjemplo}}; dl(nombreFichero('json'), JSON.stringify(o, null, 1), 'application/json'); };
