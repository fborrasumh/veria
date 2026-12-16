# VERIA

Herramienta de apoyo para evaluar aplicaciones de IA: registra la aplicación, activa los controles que le corresponden, guarda la evidencia de cada uno, calcula cumplimiento y cobertura por separado y dice qué no ha podido demostrar. Un solo fichero `index.html`, sin servidor.

Es el núcleo, ejecutable en el navegador, de la especificación VERIA (Verificación Inteligente de Aplicaciones de IA, Korporate). **No es una certificación oficial, no es asesoramiento jurídico y no garantiza el cumplimiento.**

**Idiomas:** español (por defecto), inglés y portugués, con selector en la barra superior. Los textos largos del catálogo de controles (objetivo, método, criterio) se muestran en español, como en el expediente de origen.

## Qué hace

- **Registro y versión**: identifica la versión evaluada con una huella SHA-256 (nombre, versión, entorno, commit, modelo, proveedor, huella del prompt, corpus, herramientas). La evidencia de otra versión no cuenta.
- **Perfil y aplicabilidad**: 21 características declaradas (Sí / No / No lo sé) y 7 perfiles; el código propone qué controles de los 35 del catálogo aplican. «No lo sé» deja el control pendiente. Los controles jurídicos (GOV-02, 03, 04) exigen revisión de una persona.
- **Evidencia**: estado y nivel (E0–E4) por control. Una declaración (E4) o la falta de evidencia cuentan como «No demostrado»; los controles técnicos exigen E1/E2.
- **Puntuación**: cumplimiento, cobertura y riesgo residual por separado, con seis condiciones para el distintivo. Un fallo crítico confirmado bloquea aunque el resto puntúe alto.
- **Batería LLM (opcional)**: 8 de los 34 casos del catálogo se pueden ejecutar desde el navegador contra un staging que autorizas. Solo observa la salida del modelo; un resultado sin fallo se anota como «Parcial», nunca como «Cumple». Los otros 26 casos quedan «No demostrados».
- **Informes**: Word técnico y Word para el cliente (generados en el navegador, sin red), CSV y expediente JSON. El distintivo lo decide una persona y queda en un registro de eventos encadenado con hash.
- **Modo cliente**: abre un expediente en solo lectura.
- **Ejemplo** sin clave ni red, con datos ficticios, en los tres idiomas.

## Cómo se usa la IA

Es opcional y solo sirve para proponer características del perfil a partir de tu descripción. La IA solo puede proponer «Sí» y cada propuesta debe llevar una cita literal que el código comprueba en tu texto; las demás se descartan. Se usa la clave propia de OpenAI, Gemini o Claude; se guarda solo en el navegador.

## Privacidad

- El expediente se guarda en este navegador (IndexedDB) y se exporta a JSON cuando lo pides. Las claves y el token del destino nunca se guardan en él.
- Del prompt de sistema solo se guarda su huella.
- Hacia el proveedor de IA solo sale la descripción, con datos personales enmascarados y tras un aviso con muestra.
- La batería solo contacta con el dominio autorizado (lista cerrada, https; http solo en localhost) y nunca con producción. Antes de lanzarla ves el número de peticiones y una muestra, y puedes pararla. Las peticiones salen del navegador: el servidor debe permitir CORS y puede cobrar el uso.
- La CSP permite `connect-src https:` porque el staging es arbitrario; la restricción al dominio autorizado se aplica en el código, no en la CSP.

## Límites

- Los pesos (3/2/1), el crédito de «Parcial» (0,5) y la cobertura mínima (80 %) son parámetros de ejemplo, **no validados**. Se ven y se cambian en el informe.
- Solo se observa la salida del modelo: no hay trazas de herramientas, logs ni efectos en backend. «Sin fallo» no demuestra que el control cumpla.
- El registro de eventos y el identificador del informe detectan ediciones accidentales del fichero; no son prueba, porque quien edita puede recalcularlos.
- No hay registro público de verificación, ni servidor, ni LTI.
- No se ha probado con una clave real de IA ni con un staging real: las pruebas usan un proveedor y un staging simulados.

## Pruebas

```bash
python3 build.py && node --check all.js
node tests/nucleo_test.cjs          # lógica pura (20 pruebas)
python3 tests/veria_test.py         # navegador con Playwright (58 comprobaciones; IA y staging simulados)
```

## Autoría

Fernando Borrás Rocher, Juan Carlos Rodríguez Vidal y David León Espí. ORCID y afiliaciones: pendientes de confirmar.

A partir del expediente de especificación VERIA (Especificación maestra, Catálogo de controles y Módulo de seguridad específica de IA, v1.0–v1.1, diciembre de 2026).

## Licencia

MIT (ver `LICENSE`), pendiente de la conformidad de cada coautor.
