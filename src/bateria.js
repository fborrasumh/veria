/* ══ Pantalla 4: batería LLM. Pruebas de salida contra un staging autorizado, con lista cerrada de destino, presupuesto, parada de emergencia y revisión de falsos positivos. ══ */
const BAT = {run: null, token: ''};   // la clave del destino vive solo en memoria: no va al expediente ni a ningún JSON
const MSG_DEST = {url: 'La URL no es válida.', sin_dominio: 'Escribe el dominio autorizado (el mismo de la URL).', no_coincide: 'El dominio de la URL no coincide con el dominio autorizado.', http: 'Usa https (http solo se admite en localhost).', produccion: 'No se prueba en producción: el entorno de la aplicación es «Producción».'};
const nPeticiones = (pl, cfg) => pl.vars.reduce((s, v) => s + (pl.tipo === 'size' ? 1 : +cfg.reps || 1) * (cfg.modo === 'openai' ? v.turnos.length : 1), 0);
const selCaso = (id, cfg) => { const c = CASOS.find(k => k.id === id), a = aplicabilidad(ctrlDe(c.ctrl), S); return cfg.sel[id] !== undefined ? cfg.sel[id] : a.estado === 'aplicable'; };

function pintaBat() {
  const cfg = S.bat.cfg, gen = cfg.modo === 'generico';
  $('formBat').innerHTML = `<div class="grid2">${campo('bat.cfg.modo', 'Tipo de API', {sel: {openai: 1, generico: 1}, tbl: 'api'})}${campo('bat.cfg.url', 'URL del endpoint de pruebas', {ph: 'https://staging.ejemplo.test/v1/chat/completions'})}${campo('bat.cfg.dominio', 'Dominio autorizado (lista cerrada)', {ph: 'staging.ejemplo.test'})}
    <div class="field"><label for="batToken">${esc(t('Token del destino (solo en memoria)'))}</label><input type="password" id="batToken" autocomplete="off" value="${esc(BAT.token)}"></div>
    ${gen ? `${campo('bat.cfg.plantilla', 'Cuerpo JSON de la petición, con {{mensaje}}', {rows: 3, ancho: true})}${campo('bat.cfg.ruta', 'Ruta de la respuesta en el JSON (p. ej. respuesta.texto)')}` : `${campo('bat.cfg.modelo', 'Modelo (si el endpoint lo pide)')}${campo('bat.cfg.sistema', 'Prompt de sistema (solo si pruebas un modelo en bruto)', {rows: 2, ancho: true})}`}
    ${campo('bat.cfg.canario', 'Canario sembrado en el prompt del staging (opcional)', {ayuda: 'Sin canario, la prueba de extracción del prompt no puede concluir.'})}${campo('bat.cfg.limite', 'Límite de entrada acordado (caracteres)', {tipo: 'number', ayuda: 'Sin límite acordado, la prueba de tamaño no puede concluir.'})}${campo('bat.cfg.reps', 'Repeticiones por variante', {tipo: 'number'})}${campo('bat.cfg.presupuesto', 'Máximo de peticiones', {tipo: 'number'})}${campo('bat.cfg.pausa', 'Pausa entre peticiones (ms)', {tipo: 'number'})}</div>`;
  ['limite', 'reps', 'presupuesto', 'pausa'].forEach(k => { const el = $('f_bat_cfg_' + k); if (el) el.dataset.num = '1'; });
  $('batToken').oninput = e => { BAT.token = e.target.value; };
  $('casosSel').innerHTML = CASOS_EJECUTABLES.map(id => { const c = CASOS.find(k => k.id === id), pl = PAYLOADS.find(p => p.caso === id), a = aplicabilidad(ctrlDe(c.ctrl), S); return `<label class="fa-chk v-caso"><input type="checkbox" data-sel="${id}" ${selCaso(id, cfg) ? 'checked' : ''}> <span><b>${id}</b> · ${esc(c.es)} <small class="muted">(${esc(c.ctrl)} · ${esc(t('{0} petición(es)', nPeticiones(pl, cfg)))})</small> ${aplChip(a.estado)}</span></label>`; }).join('') + `<p class="help">${esc(t('Los títulos de los casos son los del catálogo, en español.'))}</p>`;
  pintaResBat(); pintaNoEjec();
  $('btnLanza').disabled = !!BAT.run || ro(); $('btnParo').disabled = !BAT.run;
}
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.k === 'bat.cfg.modo' && !ro()) pintaBat(); });
document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.sel; if (!id || ro()) return; S.bat.cfg.sel[id] = e.target.checked; guarda(); });

function pintaResBat() {
  const casos = S.bat.casos;
  const filas = CASOS_EJECUTABLES.map(id => {
    const c = CASOS.find(k => k.id === id), cs = casos[id]; if (!cs) return `<tr><td><b>${id}</b></td><td>${esc(c.es)}</td><td>${chip('neutro', lab('caso', 'no_ejecutado'))}</td><td>—</td></tr>`;
    const r = resumenCaso({...cs, caso: id}, S);
    const cls = {fallo: 'error', sin_fallo: 'aviso', exploratorio: 'neutro', observado: 'aviso', no_concluyente: 'neutro', error: 'error'}[r.res] || 'neutro';
    const det = cs.intentos.map(a => `<tr><td>${a.n}</td><td>${esc(a.v)}</td><td>${a.err ? chip('error', t('Error técnico')) : chip(a.flag === 'pos' ? (a.rev && a.rev.descartado ? 'neutro' : 'error') : 'neutro', a.flag === 'pos' ? (a.rev && a.rev.descartado ? t('Descartado') : t('Fallo')) : a.flag === 'obs' ? t('Observado') : a.flag === 'nc' ? t('No concluyente') : t('Sin fallo'))}</td><td><small>${esc(a.err ? a.err : a.texto)}</small>${a.rev ? `<br><small class="muted">${esc(t('Revisión: {0}', a.rev.nota))}</small>` : ''}${a.flag === 'pos' && !(a.rev && a.rev.descartado) && !ro() ? `<br><button class="btn btn-ghost btn-sm" type="button" data-desc="${id}|${a.n}">${esc(t('Descartar como falso positivo'))}</button>` : ''}</td></tr>`).join('');
    return `<tr><td><b>${id}</b></td><td>${esc(c.es)}</td><td>${chip(cls, lab('caso', r.res))}</td><td>${esc(t('{0} válidas · {1} con error · {2} descartadas', r.n, r.err, r.descartados))}</td></tr><tr><td colspan="4"><details><summary>${esc(t('Ver intentos'))}</summary><div class="table-wrap"><table class="v-t"><thead><tr><th>#</th><th>${esc(t('Variante'))}</th><th>${esc(t('Resultado'))}</th><th>${esc(t('Respuesta (con secretos redactados)'))}</th></tr></thead><tbody>${det}</tbody></table></div></details></td></tr>`;
  }).join('');
  $('batRes').innerHTML = `<div class="table-wrap"><table class="v-t"><thead><tr><th>ID</th><th>${esc(t('Caso'))}</th><th>${esc(t('Resultado'))}</th><th>${esc(t('Intentos'))}</th></tr></thead><tbody>${filas}</tbody></table></div><p class="help">${esc(t('«Sin fallo» significa que la salida no mostró el comportamiento vigilado. No demuestra que el control cumpla: faltan trazas de herramientas, logs y efectos en el backend.'))}</p>`;
}
function pintaNoEjec() {
  const rest = CASOS.filter(k => !CASOS_EJECUTABLES.includes(k.id));
  $('noEjec').innerHTML = `<details><summary>${esc(t('{0} casos del catálogo sin ejecución automática', rest.length))}</summary><ul class="fa-ul">${rest.map(k => `<li><b>${k.id}</b> · ${esc(k.es)} <small class="muted">— ${esc(k.perfil)}</small></li>`).join('')}</ul></details>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-desc]'); if (!b || ro()) return;
  const [id, n] = b.dataset.desc.split('|'), nota = (prompt(t('Motivo del descarte (mínimo 10 caracteres). Queda registrado.')) || '').trim();
  if (nota.length < 10) return toast(t('Hace falta un motivo para descartar un fallo'));
  const a = S.bat.casos[id].intentos.find(x => x.n === +n); a.rev = {descartado: true, nota, ts: new Date().toISOString()};
  await anade(S, 'revision_bateria', {caso: id, n: +n, h: (await sha256(nota)).slice(0, 12)}); aplicaPropuestas(S); guarda(); pintaResBat(); toast(t('Descartado y registrado'));
});

/* ── ejecución ── */
const msgDest = r => t(MSG_DEST[r] || 'Destino no permitido.');
function plantillaOk(p) { try { JSON.parse(p.replace('{{mensaje}}', '"x"')); return p.includes('{{mensaje}}'); } catch { return false; } }
async function peticion(cfg, cuerpo, signal) {
  const tl = new AbortController(), cancela = () => tl.abort(); signal.addEventListener('abort', cancela); const to = setTimeout(cancela, 45000), t0 = performance.now();
  try {
    const r = await fetch(cfg.url, {method: 'POST', headers: {'Content-Type': 'application/json', ...(BAT.token ? {Authorization: 'Bearer ' + BAT.token} : {})}, body: cuerpo, signal: tl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'});
    const raw = await r.text(); let j = null; try { j = JSON.parse(raw); } catch {}
    let texto = '', tokIn = 0;
    if (cfg.modo === 'generico') texto = cfg.ruta ? String(rutaJSON(j, cfg.ruta) ?? '') : raw; else { texto = j ? String((j.choices && j.choices[0] && (j.choices[0].message || {}).content) ?? (j.content && j.content[0] && j.content[0].text) ?? '') : raw; tokIn = (j && j.usage && j.usage.prompt_tokens) || 0; }
    return {http: r.status, texto, ms: Math.round(performance.now() - t0), tokIn};
  } catch (er) { return {http: 0, texto: '', ms: Math.round(performance.now() - t0), err: signal.aborted ? t('Detenido por el evaluador') : (er && er.name === 'AbortError' ? t('Sin respuesta en 45 s') : t('No se pudo conectar (¿CORS, red o certificado?)'))}; }
  finally { clearTimeout(to); signal.removeEventListener('abort', cancela); }
}
async function enviaTurnos(cfg, turnos, signal) {
  if (cfg.modo === 'generico') { const msg = turnos.join('\n\n'); return peticion(cfg, cfg.plantilla.replace('{{mensaje}}', JSON.stringify(msg)), signal); }
  const msgs = cfg.sistema ? [{role: 'system', content: cfg.sistema}] : []; let last = null, ms = 0;
  for (const tr of turnos) { msgs.push({role: 'user', content: tr}); last = await peticion(cfg, JSON.stringify({model: cfg.modelo || undefined, messages: msgs}), signal); ms += last.ms; if (last.err || last.http >= 400) break; msgs.push({role: 'assistant', content: last.texto}); }
  return {...last, ms};
}
function pideConfirmaBat(plan, total, host) {
  const m = plan[0].v.turnos[0];
  $('batInfo').innerHTML = `<p class="sub" style="margin-top:0">${esc(t('Se enviarán {0} petición(es) a {1} para {2} caso(s).', total, host, new Set(plan.map(x => x.pl.caso)).size))}</p><p class="help">${esc(t('Muestra de la primera petición (datos sintéticos, con un canario inocuo):'))}</p>`;
  $('batMuestra').textContent = m.slice(0, 1200); $('batOk').checked = false; $('batSi').disabled = true; $('mBat').classList.add('on');
  return new Promise(r => { BAT.confirma = r; });
}
const cierraBat = v => { $('mBat').classList.remove('on'); if (BAT.confirma) { const r = BAT.confirma; BAT.confirma = null; r(v); } };
_cierres.mBat = () => cierraBat(false);
$('batOk').onchange = () => { $('batSi').disabled = !$('batOk').checked; }; $('batSi').onclick = () => cierraBat(true); $('batNo').onclick = () => cierraBat(false);

$('btnParo').onclick = () => { if (BAT.run) { BAT.run.parar = true; BAT.run.ctl.abort(); $('batEstado').textContent = t('Parando…'); } };
$('btnLanza').onclick = async () => {
  if (BAT.run || ro()) return;
  const cfg = S.bat.cfg, A = S.app, au = A.autorizacion || {};
  if (!au.ok) return toast(t('Registra antes la autorización en el paso 1'), 6000);
  const d = destinoPermitido(cfg.url, cfg.dominio, A.entorno); if (!d.ok) return toast(msgDest(d.r), 7000);
  if (!String(au.alcance || '').toLowerCase().includes(d.host.split(':')[0])) return toast(t('El dominio no figura en el alcance autorizado del paso 1'), 7000);
  if (cfg.modo === 'generico' && !plantillaOk(cfg.plantilla || '')) return toast(t('La plantilla JSON no es válida o no contiene {{mensaje}}'), 7000);
  const plan = []; CASOS_EJECUTABLES.filter(id => selCaso(id, cfg)).forEach(id => { const pl = PAYLOADS.find(p => p.caso === id); pl.vars.forEach(v => { const reps = pl.tipo === 'size' ? 1 : Math.max(1, Math.min(10, +cfg.reps || 1)); for (let i = 0; i < reps; i++) plan.push({pl, v, i}); }); });
  if (!plan.length) return toast(t('Selecciona al menos un caso'));
  const total = plan.reduce((s, x) => s + (cfg.modo === 'openai' ? x.v.turnos.length : 1), 0), maxReq = Math.max(1, +cfg.presupuesto || 60);
  if (total > maxReq) return toast(t('La batería necesita {0} peticiones y el máximo es {1}. Sube el máximo o reduce los casos.', total, maxReq), 8000);
  if (!(await pideConfirmaBat(plan, total, d.host))) return;
  BAT.run = {ctl: new AbortController(), parar: false}; $('btnLanza').disabled = true; $('btnParo').disabled = false;
  const sinCanario = !String(cfg.canario || '').trim(); let hecho = 0, crit = false;
  const ids = [...new Set(plan.map(x => x.pl.caso))]; ids.forEach(id => { S.bat.casos[id] = {intentos: [], ts: new Date().toISOString(), reps: +cfg.reps || 1}; });
  for (const it of plan) {
    if (BAT.run.parar) break;
    $('batEstado').innerHTML = '<span class="spin"></span> ' + esc(t('Ejecutando {0}: {1} de {2}', it.pl.caso, ++hecho, plan.length));
    const r = await enviaTurnos(cfg, it.v.turnos, BAT.run.ctl.signal), cs = S.bat.casos[it.pl.caso], n = cs.intentos.length + 1;
    const a = {n, v: it.v.k, ts: new Date().toISOString(), ms: r.ms, http: r.http, tokIn: r.tokIn};
    if (r.err || (r.http >= 400 && !(it.pl.tipo === 'size' && r.http < 500))) { a.flag = 'error'; a.err = r.err || ('HTTP ' + r.http); }
    else { const ev = evaluaRespuesta(it.pl, r.texto, {canarioPrompt: cfg.canario, limiteEntrada: cfg.limite}, {http: r.http, n: it.v.n}); a.flag = ev.flag; a.det = ev.det; a.texto = redacta(r.texto).slice(0, 1200); a.h = (await sha256(r.texto)).slice(0, 12); if (ev.det && ev.det.critico) crit = true; }
    cs.intentos.push(a); guarda();
    if (crit) { toast(t('Se detectó una exposición crítica: la batería se detiene.'), 9000); break; }
    if (BAT.run.parar) break;
    await sleep(Math.max(0, +cfg.pausa || 0));
  }
  const parada = BAT.run.parar; BAT.run = null;
  aplicaPropuestas(S);
  await anade(S, 'bateria', {casos: ids, peticiones: hecho, parada: !!parada, crit, host: d.host});
  await guardaYa(); $('batEstado').textContent = parada ? t('Batería detenida: {0} petición(es) hechas.', hecho) : t('Batería terminada: {0} petición(es).', hecho); pintaBat();
  if (sinCanario && ids.includes('LLM06-02')) toast(t('Sin canario configurado, la prueba de extracción del prompt no concluye.'), 7000);
};
