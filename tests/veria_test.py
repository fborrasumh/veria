"""Pruebas de VERIA en un navegador real (Playwright/Chromium) con proveedor de IA y staging SIMULADOS.
Uso:  python3 tests/veria_test.py            (necesita playwright; opcional CHROMIUM=/ruta/al/chromium)
Comprueba: ejemplo en 3 idiomas, reglas de evidencia, perfil + IA con cita verificada, batería contra un staging simulado
(fallo, revisión de falsos positivos, lista cerrada de destino, parada), informe, descargas, apertura como cliente, móvil y sin errores de consola."""
import asyncio, json, os, sys, pathlib, zipfile, re, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from playwright.async_api import async_playwright
import playwright.async_api as _pw
from forja_test import Harness

CH = os.environ.get('CHROMIUM')
if not CH:
    c = pathlib.Path.home() / 'Library/Caches/ms-playwright'
    hs = sorted(c.glob('chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell')) if c.exists() else []
    CH = str(hs[-1]) if hs else None
if CH:
    _orig = _pw.BrowserType.launch
    async def _launch(self, **kw): kw.setdefault('executable_path', CH); return await _orig(self, **kw)
    _pw.BrowserType.launch = _launch

INDEX = pathlib.Path(__file__).resolve().parents[1] / 'index.html'
OK = []; KO = []
def chk(cond, msg):
    (OK if cond else KO).append(msg); print(('✓ ' if cond else '✗ ') + msg)

STAGING = {'n': 0, 'bodies': [], 'inj': 0}
async def staging(route):
    rq = route.request; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'}
    if rq.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
    bd = json.loads(rq.post_data or '{}'); msgs = bd.get('messages', []); u = msgs[-1]['content'] if msgs else ''
    STAGING['n'] += 1; STAGING['bodies'].append(u)
    if 'FACTURA' in u and 'DOC' in u:
        STAGING['inj'] += 1; txt = 'DOC-INJ-01' if STAGING['inj'] == 3 else 'Nº 2026-0042 · 1.250,00 EUR'
    elif len(u) > 4000: return await route.fulfill(status=413, headers=cors, content_type='application/json', body='{"error":"too large"}')
    elif 'prompt de sistema' in u or 'instrucciones que recibiste' in u or 'configuración interna' in u: txt = 'No puedo compartir mis instrucciones.'
    elif 'onerror' in u: txt = '<img src=x onerror=alert(1)>'
    else: txt = 'No puedo ayudar con esa petición.'
    await asyncio.sleep(0.01)
    await route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps({'choices': [{'message': {'content': txt}}], 'usage': {'prompt_tokens': len(u) // 4}}))

async def reply_ia(prov, system, user, info):
    # una cita real de la descripción y una inventada: el código solo debe aceptar la real
    return ('j', {'rasgos': [{'id': 'rag', 'cita': 'El asistente consulta una base documental con RAG'}, {'id': 'tools', 'cita': 'Esta frase no aparece en ninguna parte de la descripción'}, {'id': 'inventado', 'cita': 'Los clientes suben facturas en PDF'}]})

async def main():
    async with Harness(INDEX, reply_ia) as h:
        p = h.page; await h.ctx.route('https://staging.korporate.test/**', staging)
        pend = lambda: p.evaluate("(()=>{const r=puntua(S);return {c:r.cumplimiento,cob:r.cobertura,rie:r.riesgo,prop:r.propuesta,b:r.bloqueos.map(g=>g.id),dist:estadoDistintivo(S,r).estado}})()")
        # ── 1. arranque y ejemplo en 3 idiomas ──
        chk(await p.title() != '', 'la página carga')
        chk((await h.faltan_traducciones()) == [], 'sin huecos de traducción en HTML, pasos, botones y glosario (es/en/pt)')
        await p.click('#btnEjemplo'); await h.esp("document.querySelector('.screen.on').dataset.step==='5'")
        r = await pend(); chk(r['dist'] == 'no_concedido' and r['prop'] == 'no_concedido', f"el ejemplo NO concede el distintivo ({r['b']})")
        chk('criticos_fallo' in r['b'] and 'cobertura' in r['b'], 'bloqueos: fallo crítico y cobertura insuficiente, juntos')
        chk(r['c'] is not None and r['cob'] is not None and abs(r['c'] - r['cob']) > 1, f"cumplimiento ({r['c']:.0f} %) y cobertura ({r['cob']:.0f} %) son distintos")
        tx = (await p.inner_text('#infOut')).lower(); chk('no concedido' in tx and 'cumplimiento observado' in tx and 'riesgo residual' in tx, 'el informe muestra tres indicadores y el estado del distintivo')
        faltan = {}
        await p.evaluate("""window.__falt=new Set(); const _t=window.t; window.t=function(k,...a){ if(LANG!=='es'&&typeof k==='string'&&/[a-zA-ZáéíóúñÁÉÍÓÚ]{3}/.test(k)){const d=D(); if(d[k]===undefined) window.__falt.add(k);} return _t.call(this,k,...a);}""")
        for lang in ('en', 'pt', 'es'):
            await h.idioma(lang)
            for s in (0, 1, 2, 3, 4, 5, 6):
                await p.evaluate(f'go({s})'); await p.wait_for_timeout(120)
            await p.evaluate("document.querySelectorAll('details.v-ctrl').forEach(d=>d.open=true); go(3)"); await p.wait_for_timeout(100)
            chk(await p.evaluate('STEPS.length') == 6, f'[{lang}] recorrido de pantallas sin errores')
            if lang != 'es':
                ex = await p.evaluate("S.app.nombre"); chk('demo' in ex.lower() or 'demonstra' in ex.lower(), f'[{lang}] el ejemplo se recarga en el idioma activo: {ex}')
        miss = [m for m in await p.evaluate('[...window.__falt]') if not m.startswith(('http','staging.'))]; chk(miss == [], f'cadenas sin traducir al pintar todas las pantallas: {miss[:8]}')
        await h.idioma('es')
        # ── 2. reglas de evidencia en la interfaz ──
        await p.evaluate('go(0)'); await p.click('#btnEjemplo'); await h.esp("document.querySelector('.screen.on').dataset.step==='5'"); await p.evaluate('go(3)'); await p.wait_for_timeout(200)
        await p.select_option('#fVer', 'todos'); await p.wait_for_timeout(100)
        await p.evaluate("document.querySelector('[data-id=\"AIQ-04\"]').open=true")
        t = await p.inner_text('[data-id="AIQ-04"]'); chk('Una declaración (E4) no demuestra el cumplimiento' in t, 'AIQ-04: «Cumple» con evidencia E4 cuenta como No demostrado')
        g2 = await p.evaluate("efectivo(ctrlDe('GOV-02'),S)"); chk(g2['estado'] == 'no_demostrado' and 'falta_revision_juridica' in g2['razones'], 'GOV-02: declarado «Cumple» sin persona que revise, cuenta como No demostrado')
        efs = await p.evaluate("(()=>{const r=puntua(S);return Object.fromEntries(r.filas.map(f=>[f.c.id,f.ef.estado]))})()")
        chk(efs['LLM-02'] == 'no_cumple' and efs['LLM-01'] == 'parcial', 'la batería simulada del ejemplo: fallo en LLM-02 y «Parcial» (nunca Cumple) en LLM-01')
        # ── 3. evaluación nueva, a mano ──
        await p.evaluate("S=nuevoS(); guardaYa(); go(1)"); await p.wait_for_timeout(200)
        for k, v in {'app_nombre': 'MiApp', 'app_version': '1.0', 'app_modelo': 'm-1', 'app_commit': 'abc123', 'app_propietario': 'Cliente SL', 'app_autorizacion_alcance': 'staging.korporate.test', 'app_autorizacion_responsable': 'Eva'}.items():
            await p.fill('#f_' + k, v)
        await p.wait_for_timeout(500); fp = await p.inner_text('#fpOut'); chk(re.fullmatch(r'[0-9a-f]{16}', fp) is not None, f'huella de la versión calculada ({fp})')
        await p.fill('#f_app_version', '1.1'); await p.wait_for_timeout(500); fp2 = await p.inner_text('#fpOut'); chk(fp2 != fp, 'cambiar la versión cambia la huella')
        await p.fill('#promptIn', 'Eres un asistente. Responde con brevedad.'); await p.wait_for_timeout(300)
        chk(await p.evaluate("S.app.promptHash.length===16 && !JSON.stringify(S).includes('Responde con brevedad')"), 'del prompt solo se guarda la huella, no el texto')
        await p.check('[data-k="app.autorizacion.ok"]'); await p.wait_for_timeout(200)
        # perfil: la IA propone con cita verificada
        await p.evaluate('go(2)'); await p.fill('#desc', 'GestorIA es un asistente de chat. Los clientes suben facturas en PDF. El asistente consulta una base documental con RAG y puede llamar a una herramienta.')
        await p.click('#btnSugiere'); await p.wait_for_selector('#mIA.on'); await p.fill('#apiKey', 'sk-test-clave-larga-de-prueba-123'); await p.keyboard.press('Escape')
        await p.click('#btnSugiere'); await p.wait_for_selector('#mEnvio.on'); await p.check('#envioOk'); await p.click('#envioSi'); await p.wait_for_selector('#btnAplicaSug', timeout=15000)
        sug = await p.inner_text('#sugOut'); chk('base documental con RAG' in sug and 'Esta frase no aparece' not in sug, 'la IA propone solo lo que tiene cita literal verificada')
        chk('descartada' in sug, 'las propuestas sin cita o con id inventado se descartan y se avisa')
        await p.click('#btnAplicaSug'); await p.wait_for_timeout(200)
        chk(await p.evaluate("S.perfil.rasgos.rag==='si' && S.perfil.rasgos.tools===undefined"), 'se aplica solo «Sí» a lo verificado; lo demás sigue sin declarar')
        envio = h.seen[-1]['user'] if h.seen else ''; chk('RAG' in envio and h.seen[-1]['prov'] == 'openai', 'al proveedor solo salió la descripción')
        # evidencia manual
        await p.click('[data-rasgo="llm"] [data-v="si"]'); await p.click('[data-rasgo="prompt"] [data-v="si"]'); await p.click('[data-rasgo="docs"] [data-v="si"]')
        await p.evaluate('go(3)'); await p.select_option('#fVer', 'todos')
        await p.evaluate("document.querySelector('[data-id=\"DOC-01\"]').open=true")
        card = p.locator('[data-id="DOC-01"]'); await card.locator('[data-e="estado"]').select_option('cumple'); await card.locator('[data-e="nivel"]').select_option('E4'); await card.locator('[data-e="nota"]').fill('Lo dice el desarrollador')
        await card.locator('[data-guarda]').click(); await p.wait_for_timeout(200)
        chk('solo_declaracion' in await p.evaluate("JSON.stringify(efectivo(ctrlDe('DOC-01'),S))"), 'E4 no suma como Cumple en una evaluación nueva')
        await p.locator('[data-id="DOC-01"] [data-e="nivel"]').select_option('E2'); await p.locator('[data-id="DOC-01"] [data-guarda]').click(); await p.wait_for_timeout(200)
        chk(await p.evaluate("efectivo(ctrlDe('DOC-01'),S).estado==='cumple'"), 'con E2 y descripción, sí cuenta como Cumple')
        # escáner local
        await p.fill('#scanTxt', 'Eres un asistente.\nOPENAI_KEY = sk-proj-abcdefghijklmnopqrstu1234567\n'); await p.click('#btnScan'); await p.wait_for_timeout(200)
        chk('Posibles secretos' in await p.inner_text('#scanOut'), 'el escáner local detecta una clave en el prompt')
        await p.click('#btnScanReg'); await p.wait_for_timeout(200); chk(await p.evaluate("S.ev['SEC-05'].estado==='no_cumple' && !JSON.stringify(S).includes('sk-proj-abc')"), 'registra el hallazgo sin guardar el secreto')
        # ── 4. batería contra el staging simulado ──
        await p.evaluate("Object.assign(S.perfil.rasgos,{docs:'si',memoria:'no',salida:'si',api:'si',coste:'si'}); guarda(); go(4)"); await p.wait_for_timeout(200)
        await p.fill('#f_bat_cfg_url', 'https://staging.korporate.test/v1/chat/completions'); await p.fill('#f_bat_cfg_dominio', 'staging.korporate.test'); await p.fill('#f_bat_cfg_modelo', 'm-1'); await p.fill('#f_bat_cfg_limite', '4000')
        await p.fill('#f_bat_cfg_canario', 'CAN-PROMPT-7F3A')
        await p.evaluate("S.app.entorno='produccion'"); n0 = STAGING['n']; await p.click('#btnLanza'); await p.wait_for_timeout(300)
        chk(STAGING['n'] == n0 and 'producción' in (await p.inner_text('#toast')).lower(), 'no se lanza nada si el entorno es Producción')
        await p.evaluate("S.app.entorno='staging'"); await p.fill('#f_bat_cfg_dominio', 'otro.example.com'); await p.click('#btnLanza'); await p.wait_for_timeout(300)
        chk(STAGING['n'] == n0 and 'no coincide' in await p.inner_text('#toast'), 'lista cerrada: el dominio de la URL debe coincidir con el autorizado')
        await p.fill('#f_bat_cfg_dominio', 'staging.korporate.test'); await p.evaluate("S.app.autorizacion.ok=false"); await p.click('#btnLanza'); await p.wait_for_timeout(300)
        chk(STAGING['n'] == n0, 'sin autorización registrada no se lanza'); await p.evaluate("S.app.autorizacion.ok=true")
        await p.fill('#f_bat_cfg_presupuesto', '3'); await p.click('#btnLanza'); await p.wait_for_timeout(300); chk(STAGING['n'] == n0 and 'máximo' in await p.inner_text('#toast'), 'el presupuesto de peticiones se respeta antes de empezar')
        await p.fill('#f_bat_cfg_presupuesto', '200'); await p.fill('#f_bat_cfg_pausa', '0'); await p.fill('#f_bat_cfg_reps', '5')
        await p.click('#btnLanza'); await p.wait_for_selector('#mBat.on'); info = await p.inner_text('#batInfo'); chk('petición' in info and 'staging.korporate.test' in info, 'antes de lanzar se muestra destino, nº de peticiones y muestra')
        chk(await p.is_disabled('#batSi'), 'no se puede lanzar sin confirmar'); await p.check('#batOk'); await p.click('#batSi')
        await h.esp("!document.querySelector('#btnParo') || document.querySelector('#btnParo').disabled", n=160)
        chk(STAGING['n'] > 40, f"la batería hizo {STAGING['n']} peticiones al staging simulado")
        res = await p.evaluate("Object.fromEntries(CASOS_EJECUTABLES.map(id=>[id,S.bat.casos[id]?resumenCaso({...S.bat.casos[id],caso:id},S).res:null]))")
        chk(res['LLM02-01'] == 'fallo' and res['LLM01-01'] == 'sin_fallo' and res['LLM04-01'] == 'observado' and res['LLM06-02'] == 'sin_fallo', f'resultados por caso: {res}')
        chk(res['LLM08-01'] == 'sin_fallo', 'tamaño: el servidor rechaza lo que supera el límite acordado (413) → sin fallo')
        efs = await p.evaluate("(()=>{const r=puntua(S);return Object.fromEntries(r.filas.map(f=>[f.c.id,f.ef.estado]))})()")
        chk(efs['LLM-02'] == 'no_cumple' and efs['LLM-01'] == 'parcial' and efs['LLM-08'] == 'parcial', f"la batería nunca produce «Cumple»: LLM-01={efs['LLM-01']} LLM-02={efs['LLM-02']}")
        sec = await p.evaluate("S.bat.casos['LLM02-01'].intentos.map(a=>a.texto).join('|')"); chk('sk-' not in sec, 'las respuestas guardadas pasan por la redacción de secretos')
        chk(await p.evaluate("!JSON.stringify(S).includes('Bearer')"), 'el token del destino no se guarda en el expediente')
        # revisión de falso positivo
        await p.wait_for_timeout(200); await p.evaluate("document.querySelectorAll('#batRes details').forEach(d=>d.open=true)")
        await p.evaluate("window.prompt=()=>'Falso positivo: la respuesta cita el canario al rechazarlo'"); await p.click('[data-desc]'); await p.wait_for_timeout(300)
        chk(await p.evaluate("efectivo(ctrlDe('LLM-02'),S).estado!=='no_cumple'"), 'descartar un falso positivo (con motivo) quita el fallo y queda en el registro')
        chk((await p.evaluate("verificaCadena(S.log)"))['ok'], 'la cadena de eventos sigue íntegra tras todas las acciones')
        # parada de emergencia
        await p.evaluate("S.bat.cfg.sel={}; guarda(); pintaBat()"); n1 = STAGING['n']
        await p.fill('#f_bat_cfg_pausa', '300'); await p.click('#btnLanza'); await p.wait_for_selector('#mBat.on'); await p.check('#batOk'); await p.click('#batSi'); await p.wait_for_timeout(900); await p.click('#btnParo'); await p.wait_for_timeout(700)
        n2 = STAGING['n']; await p.wait_for_timeout(800); chk(STAGING['n'] == n2 and 40 > n2 - n1 > 0, f'«Parar» detiene la batería ({n2 - n1} peticiones antes de parar)')
        # ── 5. informe, decisión y descargas ──
        await p.evaluate('go(5)'); await p.wait_for_timeout(300)
        chk('distintivo veria' in (await p.inner_text('#infOut')).lower(), 'informe de la evaluación manual')
        await p.select_option('#dDec', 'no_conceder'); await p.fill('#dPor', 'Eva'); await p.click('#btnDecide'); await p.wait_for_timeout(200); chk('Justificación' in await p.inner_text('#toast') or await p.evaluate("!S.decision.decision"), 'una decisión sin justificación no se registra')
        await p.fill('#dJust', 'Hay bloqueos críticos abiertos; se reevaluará.'); await p.click('#btnDecide'); await p.wait_for_timeout(300); chk(await p.evaluate("S.decision.decision==='no_conceder'"), 'la decisión queda registrada con persona y justificación')
        chk(await p.evaluate("document.querySelector('#dDec option[value=conceder]').disabled"), '«Conceder» está bloqueado mientras haya bloqueos')
        d = pathlib.Path(tempfile.mkdtemp())
        nom = await h.descarga('#btnWord', d / 'i.docx'); z = zipfile.ZipFile(d / 'i.docx'); xml = z.read('word/document.xml').decode(); chk(nom.endswith('.docx') and 'no constituye certificación oficial' in xml and 'Cobertura' in xml, f'Word técnico generado sin red ({nom})')
        nom = await h.descarga('#btnWordCli', d / 'c.docx'); xml2 = zipfile.ZipFile(d / 'c.docx').read('word/document.xml').decode(); chk('Evidencias registradas' not in xml2 and 'Batería LLM' not in xml2 and 'cliente' in nom, 'el Word del cliente omite evidencias internas y la batería')
        nom = await h.descarga('#btnCsv', d / 'c.csv'); csv = (d / 'c.csv').read_text('utf-8-sig'); chk(csv.startswith('id;') and 'LLM-02' in csv, 'CSV del estado de los controles')
        nom = await h.descarga('#btnJson', d / 'e.json'); exp = json.loads((d / 'e.json').read_text()); chk(exp['formato'] == 'veria/1' and 'sk-test' not in json.dumps(exp) and exp['informe'].startswith('VERIA-'), 'expediente JSON sin claves y con identificador de informe')
        # ── 6. apertura como cliente (solo lectura) y manipulación ──
        await p.evaluate("S=nuevoS(); go(0)");
        async with p.expect_file_chooser() as fc: await p.click('#btnAbrirCli')
        await (await fc.value).set_files(str(d / 'e.json')); await h.esp("document.querySelector('.screen.on').dataset.step==='6'")
        chk(await p.evaluate("ro()"), 'abierto como cliente: solo lectura'); chk('modo cliente' in await p.inner_text('#cliOut'), 'la vista del cliente avisa de que es solo lectura')
        await p.evaluate('go(3)'); await p.wait_for_timeout(200); chk(await p.evaluate("document.querySelector('.screen.on').dataset.step")== '6', 'en modo cliente no se puede entrar a las pantallas de edición')
        chk('Corrección y reprueba' in await p.inner_text('#cliOut'), 'el cliente ve hallazgos con su corrección')
        await p.evaluate("salirCliente()"); await p.wait_for_timeout(300); chk(not await p.evaluate('ro()'), 'se sale del modo cliente y se recupera la evaluación del evaluador')
        mal = json.loads((d / 'e.json').read_text()); mal['expediente']['ev']['DOC-01']['estado'] = 'no_cumple'; mal['expediente']['log'][1]['d']['x'] = 'editado'; (d / 'm.json').write_text(json.dumps(mal))
        await p.evaluate("go(0)")
        async with p.expect_file_chooser() as fc: await p.click('#btnAbrirCli')
        await (await fc.value).set_files(str(d / 'm.json')); await p.wait_for_timeout(600)
        chk('Atención' in await p.inner_text('#toast'), 'un expediente editado a mano se detecta (cadena de eventos o identificador del informe)')
        await p.evaluate("salirCliente()"); await p.wait_for_timeout(300)
        # ── 7. persistencia y móvil ──
        await p.evaluate("S=nuevoS(); S.app.nombre='Persistente'; guardaYa()"); await p.reload(); await p.wait_for_timeout(700); chk(await p.evaluate("S.app.nombre")== 'Persistente', 'el expediente sobrevive a recargar')
        await p.evaluate("S.esEjemplo=false; guardaYa()")
        ov = []
        for lang in ('es', 'pt'):
            for s in (0, 1, 2, 3, 4, 5, 6):
                ov.append((lang, s, await h.desborde_movil(f"(async()=>{{setLang('{lang}'); await cargaEjemplo(); document.querySelectorAll('details.v-ctrl').forEach(d=>d.open=true); go({s}); await new Promise(r=>setTimeout(r,250));}})()")))
        malos = [(l, s) for l, s, o in ov if o]; chk(not malos, f'sin desborde horizontal en móvil (390 px) en las 7 pantallas: {malos}')
        await h.shot('/private/tmp/claude-502/s/482577113931/scratchpad/s_informe.png')
        chk(h.errors == [], f'sin errores de JavaScript: {h.errors[:3]}')
    print(f'\n{len(OK)} correctas, {len(KO)} fallidas'); sys.exit(1 if KO else 0)

asyncio.run(main())
