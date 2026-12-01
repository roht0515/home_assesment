# Plan de implementación — QA Take-Home Assessment (Exclusive Resorts · Inquiry Form)

> **Documento maestro.** Cualquier IA o persona que continúe este trabajo **debe** leer este archivo completo y luego `docs/PROGRESS.md` antes de tocar código. Las reglas de la §0 no son opcionales.

---

## 0. Reglas para quien continúe (handoff protocol)

0. **Ubicación del plan**: la primera tarea de F0 es copiar este documento a `home_assesment/docs/IMPLEMENTATION_PLAN.md` (y crear `docs/PROGRESS.md` desde el Anexo A) para que viva en el repo.
1. **Fuente de verdad**: este plan (`docs/IMPLEMENTATION_PLAN.md`) + el tracker `docs/PROGRESS.md`. Si algo del plan resulta incorrecto al ejecutarlo, **corrige el plan** (sección §13 "Registro de decisiones") en vez de desviarte en silencio.
2. **Al empezar una sesión**: revisar `git status`/`git log` locales (no hay push intermedio, el estado vive en el repo local `d:\repo\home_assesment`), leer `PROGRESS.md`, retomar la primera tarea `[ ]` o `[~]` (en curso).
3. **Al terminar cada tarea**: marcarla `[x]` en `PROGRESS.md`, añadir una línea en su "Log de sesión" y hacer **commit local** (Conventional Commits, ver §11). **Sin push** (ver regla 10).
4. **Entorno objetivo = STAGING**: `https://public-site.stage.exclusiveresorts.com`. Producción **nunca** se toca desde tests automáticos; solo existe como variable de entorno alternativa en Postman (placeholder).
5. **Envíos reales (leads)**: presupuesto máximo **6 envíos reales en total** en todo el ejercicio (manual + Postman). Registrar cada uno en `docs/exploratory-session-notes.md` (hora, datos, resultado). Playwright **jamás** envía leads reales (stub obligatorio + guardia fail-closed, ver §6.4).
6. **Datos de prueba**: nombre `QA Candidate – <CANDIDATE_NAME>`; email `qa.candidate+<tag>@<CANDIDATE_DOMAIN>`. Los placeholders `<CANDIDATE_NAME>`/`<CANDIDATE_DOMAIN>` se piden al usuario si no están definidos en `.env`.
7. **Idioma**: este plan está en español; **todos los entregables** (README, test plan, bug report, código, comentarios) van en **inglés** (la empresa evaluadora trabaja en inglés).
8. **No pelear con la infraestructura**: si aparece CAPTCHA, WAF, rate-limit o bot-detection → documentar y seguir (lo pide el enunciado §5). No intentar evadirlos.
9. **Time-box**: 4–6 h de esfuerzo total. Calidad > cantidad (“12 sharp test cases > 50 shallow”).
10. **GitHub — publicación de cambios (OBLIGATORIO)**:
    - Cuenta a usar: **`roht0515`**. Remoto: `https://github.com/roht0515/home_assesment.git` (rama `main`).
    - Durante todo el trabajo solo se hacen **commits locales**. **Prohibido** `git push` (ni `--force`, ni ramas nuevas, ni tags, ni PRs vía `gh`) de forma automática.
    - El push se hace **una sola vez, al concluir todo el trabajo** (DoD §12 completo), y **solo después de preguntar al usuario y recibir su aprobación explícita** en el chat. Antes de preguntar, mostrar: `git status`, `git log --oneline origin/main..HEAD` y un resumen de lo que se va a subir.
    - Antes del push verificar que la identidad/credencial activa corresponde a `roht0515` (`git config user.name`, `git config user.email`, `gh auth status` si está instalado). Si no coincide o falla la autenticación, **detenerse y avisar al usuario**; no modificar credenciales globales por cuenta propia.
    - Si el usuario rechaza o pide cambios, aplicar los cambios con nuevos commits locales y volver a preguntar.

---

## 1. Resumen del enunciado (document.pdf)

| Ítem | Detalle |
|---|---|
| Rol | QA Engineer (Mid–Senior). Ventana 2 días hábiles, ~4–6 h |
| SUT | `https://public-site.stage.exclusiveresorts.com/inquire/` — formulario de solicitud de membresía (top del funnel, leads → CRM) |
| Entrega | Repo Git público + walkthrough de 15 min |
| Evaluación | Test design 25 % · Exploratory 20 % · Playwright 25 % · Postman/API 15 % · Comunicación 15 % |

### 5 artefactos obligatorios
| # | Artefacto | Requisitos clave |
|---|---|---|
| 3.1 | **Exploratory testing + bug report** | 45–60 min usando el form con DevTools (Network/Console). Formato por bug: `ID · Title · Severity · Steps · Expected · Actual`. Mínimo 1 hallazgo. |
| 3.2 | **Test plan + test cases** | Scope / out-of-scope (con porqué), risk areas → priorización, tabla de ~12–15 casos cubriendo: Smoke, Field validation, Compliance (consent), Security (XSS mínimo), UX/A11y (teclado, 375 px, labels), Edge (double-submit, input largo, formatos internacionales). |
| 3.3 | **Playwright UI automation** | ≥5 casos automatizados (TS), contra la página real. POM; locators user-facing (`getByLabel`/`getByRole`); `page.route()` para stubear el POST y **asertar el payload**; tags `@smoke @regression @negative`; config con retries, paralelismo, HTML reporter, ≥2 navegadores (Chromium + WebKit); workflow CI commiteado. |
| 3.4 | **Postman API automation** | Capturar el request real; colección con baseline 200 + negativos/edge; `pm.test` sobre status, tiempo y shape JSON; environment con placeholders (cambiar staging↔prod con 1 variable); `collection.json`, `environment.json`; comando Newman en README. Escenarios sugeridos API-01..08. Si hay protecciones (CSRF/bot) → documentar intento y alternativa. |
| 3.5 | **README + walkthrough** | Setup (npm, browsers, Newman), cómo correr smoke vs regresión, cómo está cableado CI, limitaciones + “qué haría con un día más”. Walkthrough: demo en vivo, **romper un selector a propósito**, contar el bug más interesante. |

Herramientas extra permitidas: Lighthouse, axe, k6. IA permitida (hay que poder explicar cada línea).

---

## 2. Reconocimiento técnico ya realizado (análisis estático, sin envíos)

> Obtenido con un único GET a la página y lectura de los bundles JS públicos (`/_nuxt/*.js`). **Todo lo marcado "hipótesis" debe verificarse en el navegador antes de reportarlo como bug.**

### 2.1 Stack
- **Nuxt 3 (Vue 3) + FormKit** (`.formkit-form`), teléfono con **vue-tel-input** + libphonenumber, CMS Prismic, CloudFront delante, GTM, Sentry (DSN vacío), Braze, Facebook CAPI, Hotjar (`data-hj-allow`), Qualified.
- Form principal: `<form id="pardot-short-form">`. En el mismo DOM existe un segundo form `#pardot-membership-form` (paso 2 / perfil de membresía con “Skip for now”).

### 2.2 Endpoint de envío (clave para §6 y §7)
- **`POST {baseUrl}/submit-form/`** (ruta server de Nuxt; `baseUrl` = `https://public-site.stage.exclusiveresorts.com`).
- Headers enviados por el front: `Content-Type: application/x-www-form-urlencoded` **pero el body es JSON**:
  ```json
  { "values": "Email=...&Phone=...&FirstName=...&LastName=...&ZIP=...&termsAgreement=true&FBID=&GCLID=&msclkid=&C_SFDCLastCampaignID=&C_Page_URL=...&smsOptIn=...&preferredTime=...&preferredDays=...&preferredContactType=Phone&Braze_Campaign_ID=&Referrer_URL=...",
    "form": "Short Form" }
  ```
- Éxito esperado por el front: `status === 200` (constante `SUCCESS`) y respuesta JSON `{ "data": { "id": <pardotId> } }`. Luego navega (replace) a **`/submission-success/?success`**. Fallo → `/form-submit-fail/?error` o `setErrors(...)`.
- Otras llamadas de red relevantes durante el submit:
  - `POST https://public.awsprod.exclusiveresorts.com/fb-events` (Facebook Conversions API, **endpoint de PRODUCCIÓN** llamado desde staging, con los `fieldValues` = PII) — solo si se aceptaron cookies. **Hipótesis de bug importante.**
  - Validación asíncrona de email `hunterEmailValidation` (debounce 200 ms) — confirmar en Network a qué endpoint llama.
  - Tracking Braze / dataLayer.
- Segundo endpoint: `POST /submit-membership-application/` (paso 2). Fuera de scope salvo mención.

### 2.3 Reglas de validación reales (client-side, FormKit)
| Campo (name) | UI | Reglas |
|---|---|---|
| `FirstName` | label `Name*`, placeholder `First` | required+trim, length 0–50, regex que **prohíbe** `± ! @ £ $ % ^ & * _ + § ¡ € # ¢ ¶ • ª º « \ / < > ? : ; \| = , ≠ { } [ ]`, `error-behavior: blur submit` |
| `LastName` | **sin label** (label vacío), placeholder `Last` | igual que FirstName |
| `Email` | label `Email*` | `required:trim\|email\|length:1,256\|(200)hunterEmailValidation` |
| `ZIP` | label `Postal Code*` | required+trim, length 1–15, regex `^[A-Za-z0-9 \-]{1,15}$`, `error-behavior: submit` |
| `Phone` (input `name="telephone"`) | título `Phone*` es un `<div>` (no `<label>`), input `id` vacío, placeholder `Enter a phone number` | vue-tel-input `maxLen 25`, `validCharactersOnly`, `onlyCountries` restringido, regex `^(US )*[0-9 +\-()]{5,25}$` + libphonenumber `isValid()` (US primero) |
| `preferredContactType` | `fieldset/legend` “Preferred Contact Method*”, radios Phone/Text/Email | required — msg “Please select your preferred contact method” |
| `preferredTime` / `preferredDays` | **custom select** (`div.custom-select tabindex=0`, sin `role`) | opcionales. **Solo visibles cuando contact method = `Phone`** (`v-show`) |
| `termsAgreement` | checkbox con `<label>` anidado dentro de otro `<label>` | required (lista `jc` de requeridos en submit) |
| `smsOptIn` | checkbox | opcional, `off-value: null` |
| `MessagingPreferences` (`#hp-field`) | **honeypot** (tabindex -1, autocomplete off) | si se rellena → banner “Oops! Something went wrong on our end. Form Error 220” |
| Submit | `button[type=submit]` “Submit” → “Sending...” | `disabled` mientras `initLoading`, `loading` o `isSuccessful` (protección double-submit) |

### 2.4 Hipótesis de hallazgos (a verificar en exploratorio, §5)
| # | Hipótesis | Área | Sev. tentativa |
|---|---|---|---|
| H1 | Staging envía PII del lead al endpoint **de producción** `public.awsprod…/fb-events` (contaminación de datos prod / privacidad) | Privacy/Env | High |
| H2 | Campo **Last name sin label accesible**; título “Phone*” no asociado al input (`id` vacío) → lectores de pantalla anuncian campos sin nombre | A11y (WCAG 1.3.1/4.1.2) | Medium |
| H3 | Dropdowns custom (`div` sin `role="listbox"`/`combobox`, sin manejo de teclado) → no operables por teclado; `label for="preferredTime"` apunta a un contenedor no focusable | A11y (2.1.1) | Medium |
| H4 | En iPhone/iPad se fuerza `maximum-scale=1` en el viewport (bloquea pinch-zoom) — además usa `;` como separador | A11y (1.4.4) | Medium |
| H5 | IDs duplicados en el DOM (`input_2`, `input_3`… usados en ambos forms) → asociaciones label/for ambiguas, HTML inválido | A11y/HTML | Low |
| H6 | Postal code acepta valores sin sentido (`-`, `a`, `---`, `00000`) — validación solo de charset/longitud | Validation/Data quality | Low–Medium |
| H7 | Name acepta solo dígitos (`12345`), emoji, comillas y paréntesis; Last name vacío tras trim? (verificar) | Validation | Low |
| H8 | `Content-Type: application/x-www-form-urlencoded` con body JSON (contrato inconsistente) | API | Low |
| H9 | CSP débil: `script-src * 'unsafe-inline' 'unsafe-eval'` → no mitiga XSS | Security | Low (info) |
| H10 | Validación server-side de consentimiento/email/required: ¿el backend rechaza un POST directo sin `termsAgreement`? (API-04) | Compliance | **High si falla** |
| H11 | Email permite 256 chars (RFC 5321 = 254) | Validation | Low |
| H12 | `console.log`/`console.info` con datos en producción (FB-EVENTS, phoneLibValidation) | Hygiene | Low |
| H13 | Back-button tras submit / refresh en `/submission-success/` / doble click / red lenta (Slow 3G) | Edge | TBD |
| H14 | Discrepancia spec vs implementación: spec dice “Name” único y dropdowns siempre visibles; la UI usa First+Last y oculta dropdowns salvo contact=Phone | Spec | Info (pregunta para el hiring manager) |

---

## 3. Estructura final del repositorio (`d:\repo\home_assesment`, remoto `github.com/roht0515/home_assesment`)

```text
home_assesment/
├── README.md                         # 3.5 – entrada principal (inglés)
├── package.json / package-lock.json
├── tsconfig.json                     # strict
├── playwright.config.ts              # 3.3
├── eslint.config.mjs  .prettierrc  .editorconfig  .nvmrc (22)
├── .env.example                      # BASE_URL, CANDIDATE_NAME, CANDIDATE_DOMAIN, ALLOW_LIVE_SUBMIT=false
├── .gitignore                        # node_modules, playwright-report, test-results, .env, newman/
├── .github/
│   └── workflows/
│       └── playwright.yml            # CI: lint+typecheck, smoke (PR), regression (schedule/dispatch), newman (dispatch)
├── docs/
│   ├── IMPLEMENTATION_PLAN.md        # este documento
│   ├── PROGRESS.md                   # tracker de tareas + log de sesiones
│   ├── test-plan.md                  # 3.2
│   ├── bug-report.md                 # 3.1
│   ├── exploratory-session-notes.md  # charter, notas crudas, registro de envíos reales
│   ├── api-findings.md               # 3.4 – lo observado vs esperado en API, protecciones
│   ├── walkthrough-script.md         # guion de 15 min
│   └── evidence/                     # screenshots/gifs/HAR sanitizado (sin PII real)
├── playwright/
│   ├── pages/
│   │   ├── InquiryPage.ts            # POM principal
│   │   └── components/
│   │       ├── ConsentBanner.ts      # banner/dialog de cookies
│   │       ├── PhoneInput.ts         # vue-tel-input
│   │       └── CustomSelect.ts       # dropdowns custom
│   ├── fixtures/
│   │   ├── inquiry.fixtures.ts       # test.extend: inquiryPage, submitStub, networkGuard
│   │   └── test-data.ts              # builders de leads válidos/ inválidos, payloads XSS
│   ├── utils/
│   │   ├── network.ts                # stubs + bloqueo terceros + guardia fail-closed
│   │   └── payload.ts                # parseSubmitPayload()
│   └── tests/
│       ├── inquiry-form.spec.ts      # smoke + happy path + payload
│       ├── inquiry-validation.spec.ts# negativos de campos
│       ├── inquiry-compliance-security.spec.ts
│       └── inquiry-ux-a11y.spec.ts   # teclado, 375px, axe
└── postman/
    ├── collection.json               # 3.4
    ├── environment.json              # STAGING (default), placeholders
    └── environment.production.json   # placeholder, NO usar sin permiso
```

> La sugerencia del PDF (`/playwright/pages/InquiryPage.ts`, `/playwright/tests/inquiry-form.spec.ts`, `/playwright/fixtures/inquiry.fixtures.ts`, `playwright.config.ts`, `.github/workflows/playwright.yml`, `README.md`) se respeta literalmente; lo demás son añadidos.

---

## 4. Fases y orden de ejecución (con time-box)

| Fase | Contenido | Tiempo | Depende de |
|---|---|---|---|
| F0 | Scaffolding del repo, tooling, docs vacíos, PROGRESS.md | 20 min | — |
| F1 | Exploratory testing (navegador real + DevTools) → notas + captura del request | 60 min | F0 |
| F2 | Bug report (`docs/bug-report.md`) | 30 min | F1 |
| F3 | Test plan + tabla de casos (`docs/test-plan.md`) | 40 min | F1 |
| F4 | Playwright: framework (config, POM, fixtures, utils) | 50 min | F1 (selectores/endpoint confirmados) |
| F5 | Playwright: specs (≥5, objetivo 10–12) + estabilización en Chromium/WebKit | 60 min | F4 |
| F6 | Postman collection + environments + Newman + `api-findings.md` | 50 min | F1 |
| F7 | CI workflow | 15 min | F5, F6 |
| F8 | README + walkthrough script + revisión final → **preguntar al usuario** → push (cuenta `roht0515`) solo con aprobación | 30 min | todo |

Total ≈ 5.9 h. Si falta tiempo: recortar F5 a 6–8 tests y F6 a API-01..06 + 08.

---

## 5. F1 — Exploratory testing (detalle)

**Herramienta**: navegador real con DevTools (Chrome + Safari/WebKit si hay; o el subagente browser). Activar *Preserve log* en Network y Console.

### 5.1 Charter (copiar en `exploratory-session-notes.md`)
> *Explore the /inquire/ form on staging with DevTools open, to discover validation gaps, compliance/privacy risks, accessibility barriers and submit-flow robustness issues.*

### 5.2 Checklist de sesión (marcar y anotar evidencia)
1. **Carga**: errores de consola, requests fallidos, CLS, banner de cookies (anotar cómo se acepta/rechaza y qué clave guarda en `localStorage`/cookie → necesario para el fixture §6.3).
2. **Required**: submit vacío → mensajes; ¿botón deshabilitado? ¿foco al primer error? ¿banner “There was a problem…”?
3. **Name**: 1 char, 50, 51, 500 chars, solo espacios, dígitos, emoji `😀`, unicode `Zoë Ñúñez`, `O'Brien`, `Jean-Luc`, `<script>alert(1)</script>`, `"><img src=x onerror=alert(1)>`, pegar texto.
4. **Last name**: igual; verificar con lector de pantalla/Accessibility tree que no tiene nombre (H2).
5. **Email**: `foo@`, `foo.com`, `a@b`, `a@b.c`, mayúsculas, espacios alrededor, 255/256/257 chars, `+tag`, dominios desechables (¿lo bloquea hunter?) → **identificar endpoint de hunterEmailValidation** en Network.
6. **Postal code**: `80202`, `80202-1234`, `SW1A 1AA`, `K1A 0B1`, `100-0001`, `-`, `a`, `0`, 16 chars, emoji (H6).
7. **Phone**: escribir letras, **pegar** `abcd` y `+1 (303) 555-0100 ext 2`, `+44 20 7946 0958`, `+52…`, 26 chars, cambiar bandera/país, número válido de país no listado (`onlyCountries`).
8. **Contact method**: radios mutuamente excluyentes, flechas del teclado dentro del grupo; elegir Text/Email → ¿desaparecen los dropdowns? ¿se envían valores previos ocultos de preferredTime/Days? (bug potencial de datos “stale”).
9. **Dropdowns**: opciones exactas (Morning/Afternoon/Evening/I'm Flexible; Monday-Friday/Saturday-Sunday/I'm Flexible); operables con teclado (Tab/Enter/Space/flechas/Esc) (H3).
10. **Consent**: submit sin consentimiento; click en el texto del label marca el checkbox; link Privacy Policy abre nueva pestaña.
11. **SMS opt-in**: opcional; ¿aparece en payload como `smsOptIn=true` o vacío?
12. **Honeypot**: con DevTools rellenar `#hp-field` → “Form Error 220”.
13. **Submit real (máx. 2–3 aquí)**: capturar el request de `/submit-form/` completo (*Copy as cURL (bash)* y *Copy as fetch*) → guardar **sanitizado** en `docs/evidence/submit-form-request.txt` (quitar cookies/tokens). Anotar status, response body, headers de respuesta (¿CSRF? ¿cookies?), redirect a `/submission-success/?success`, llamada a `fb-events` (H1).
14. **Double click** en Submit (usar throttling *Slow 3G* para ampliar la ventana) → ¿1 o 2 POST? (cuenta como envío real; hacerlo una sola vez).
15. **Back button** tras éxito: ¿el form se repuebla? ¿se puede reenviar? **Refresh** en la página de éxito.
16. **Red lenta / offline**: Slow 3G y Offline al enviar → feedback de “Sending...”, mensaje de error, ¿se pierde lo escrito?
17. **Mobile 375×667** (DevTools device mode, iPhone SE): overflow horizontal, tamaño de targets (≥24 px), teclado numérico en tel (`type=tel`), zoom.
18. **Teclado completo**: orden de Tab, foco visible, Enter para enviar, que el honeypot no reciba foco.
19. **Lector de pantalla/Accessibility tree** (Chrome → Accessibility pane) + **axe DevTools/Lighthouse** (guardar score en evidencia).
20. **Seguridad ligera**: headers (CSP H9), ¿se refleja el nombre en la página de éxito? (XSS reflejado), respuesta del servidor ante errores (stack traces).

### 5.3 Salidas de F1
- `docs/exploratory-session-notes.md` con: charter, duración, entorno (browser/OS), notas cronológicas, **tabla de envíos reales**, request capturado, endpoint hunter, mecanismo del cookie banner, lista de selectores/labels confirmados.
- Actualizar §2 de este plan si algo difiere (y §13).

---

## 6. F4/F5 — Playwright (diseño detallado)

### 6.1 Dependencias
```bash
npm init -y
npm i -D @playwright/test@latest typescript @types/node dotenv @axe-core/playwright \
        eslint typescript-eslint eslint-plugin-playwright prettier newman newman-reporter-htmlextra
npx playwright install --with-deps chromium webkit
```

### 6.2 `playwright.config.ts` (requisitos)
- `testDir: './playwright/tests'`, `fullyParallel: true`, `forbidOnly: !!process.env.CI`.
- `retries: process.env.CI ? 2 : 0`; `workers: process.env.CI ? 2 : undefined`.
- `timeout: 45_000`, `expect.timeout: 10_000` (sitio de marketing pesado).
- `reporter`: `[['list'], ['html', { open: 'never' }], ...(CI ? [['junit', { outputFile: 'test-results/junit.xml' }], ['github']] : [])]`.
- `use`: `baseURL: process.env.BASE_URL ?? 'https://public-site.stage.exclusiveresorts.com'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, `locale: 'en-US'`, `timezoneId: 'America/Denver'`.
- `projects`: `chromium` (Desktop Chrome), `webkit` (Desktop Safari), `mobile-chromium` (Desktop Chrome con `viewport: {width:375,height:667}`, `isMobile: true`, `hasTouch: true`) — el proyecto mobile solo corre tests con `@mobile` (`grep: /@mobile/`) y los desktop los excluyen (`grepInvert: /@mobile/`).
- Cargar `dotenv` al inicio.

### 6.3 Page Object `InquiryPage.ts`
Principios: locators **user-facing**; único CSS permitido = raíz del form `#pardot-short-form` (el `<form>` no tiene nombre accesible y hay 2 forms con botón “Submit”) y el honeypot `#hp-field` (por diseño es invisible a usuarios). Cada excepción lleva comentario justificándola (y se menciona en README como hallazgo a11y).

```ts
export class InquiryPage {
  readonly form: Locator;            // page.locator('#pardot-short-form')
  readonly firstName: Locator;       // form.getByLabel('Name*')  | fallback getByPlaceholder('First')
  readonly lastName: Locator;        // form.getByPlaceholder('Last')  -> no label (BUG a11y)
  readonly email: Locator;           // form.getByLabel('Email*')
  readonly postalCode: Locator;      // form.getByLabel('Postal Code*')
  readonly phone: PhoneInput;        // component: getByPlaceholder('Enter a phone number')
  readonly contactMethod: Locator;   // form.getByRole('group', { name: /Preferred Contact Method/ })
  readonly preferredTime: CustomSelect;
  readonly preferredDays: CustomSelect;
  readonly consent: Locator;         // form.getByRole('checkbox', { name: /expressly consent/i })
  readonly smsOptIn: Locator;        // form.getByRole('checkbox', { name: /sms updates/i })
  readonly submit: Locator;          // form.getByRole('button', { name: /^(Submit|Sending\.\.\.)$/ })
  readonly errorBanner: Locator;     // form.getByText('There was a problem with your submission')
  readonly honeypot: Locator;        // form.locator('#hp-field')

  goto(): Promise<void>;                              // page.goto('/inquire/') + consentBanner.dismiss() + waitForFormReady()
  waitForFormReady(): Promise<void>;                  // submit enabled (initLoading=false)
  selectContactMethod(m: 'Phone'|'Text'|'Email'): Promise<void>;
  fill(lead: Partial<Lead>): Promise<void>;           // rellena solo lo provisto
  submitForm(): Promise<void>;
  fieldError(field: Locator): Locator;                // mensaje de error asociado (contenedor .formkit-outer)
  expectSubmissionSucceeded(): Promise<void>;         // URL /submission-success/ (verificar en F1)
}
```
- `ConsentBanner.dismiss()`: si es visible, pulsar el botón de **rechazar/solo necesarias** (preferible: evita la llamada `fb-events`). Si F1 identifica la clave de almacenamiento, usar `context.addInitScript` para fijarla y evitar el banner (más estable).
- `PhoneInput`: `fill(number)`, `pressSequentially` para probar tecleo, `paste(text)` vía `evaluate` + evento `paste` o `page.keyboard.insertText`, `error()` → `p.error`.
- `CustomSelect`: abrir haciendo click en el texto “Select” dentro del bloque cuyo label es X; `choose(option)`; `options()` → array de textos.

### 6.4 Red: stub + guardia fail-closed (`utils/network.ts`)
1. **`blockThirdParties(page)`**: `page.route` con abort para `googletagmanager`, `google-analytics`, `doubleclick`, `facebook`, `hotjar`, `qualified`, `braze`, `adsrvr`, `pinterest`, `sitescout`, `**/fb-events` → estabilidad + no contaminar analítica.
2. **`stubSubmit(page, opts)`**: `page.route('**/submit-form/', …)` → captura `request.postData()`, `route.fulfill({ status: opts.status ?? 200, contentType: 'application/json', body: JSON.stringify({ data: { id: 999999 } }) })`, opción `delayMs` (para double-submit/loading) y contador de llamadas. Devuelve `{ requests: CapturedSubmit[], count() }`.
3. **Guardia fail-closed** (fixture `auto: true`): rutas `**/submit-form/` y `**/submit-membership-application/` registradas **primero** con `route.abort()` + `throw`/marca de fallo si ningún stub las ha sobrescrito. Así un test mal escrito **no puede** crear un lead real. Solo se desactiva con `ALLOW_LIVE_SUBMIT=true` (nunca en CI).
   - Nota Playwright: los handlers se evalúan en orden inverso de registro → el stub registrado en el test gana sobre la guardia del fixture.
4. Bloquear también el endpoint de **hunterEmailValidation** (o stubearlo devolviendo “válido”) una vez identificado en F1, para determinismo.

### 6.5 `utils/payload.ts`
```ts
export function parseSubmitPayload(raw: string | null) {
  const body = JSON.parse(raw ?? '{}') as { values: string; form: string };
  return { form: body.form, fields: Object.fromEntries(new URLSearchParams(body.values)) };
}
```
Aserciones típicas: `form === 'Short Form'`, `fields.FirstName`, `fields.Email`, `fields.termsAgreement === 'true'`, `fields.preferredContactType`, `fields.MessagingPreferences` vacío/ausente, `fields.C_Page_URL` contiene `/inquire/`.

### 6.6 Fixtures (`fixtures/inquiry.fixtures.ts`)
```ts
type Fixtures = { inquiryPage: InquiryPage; submitStub: SubmitStub; networkGuard: void };
export const test = base.extend<Fixtures>({
  networkGuard: [async ({ page }, use) => { await blockThirdParties(page); await guardLiveSubmits(page); await use(); }, { auto: true }],
  submitStub: async ({ page }, use) => use(await stubSubmit(page)),
  inquiryPage: async ({ page }, use) => { const p = new InquiryPage(page); await p.goto(); await use(p); },
});
export { expect } from '@playwright/test';
```
`test-data.ts`: `buildValidLead(overrides?)` (nombre `QA Candidate`, apellido `<CANDIDATE_NAME>` sin caracteres prohibidos — **ojo**: el guion “–” del enunciado puede no estar permitido; verificar), email `qa.candidate+pw-${Date.now()}@<domain>`, ZIP `80202`, phone `+1 303 555 0100` (verificar que libphonenumber lo acepta; si no, usar un número válido real-format como `+1 720 555 0123`… validar en F1), `xssPayloads`, `invalidEmails`, `postalCodes`.

### 6.7 Casos a automatizar (objetivo 12; mínimo exigido 5 → los 6 primeros son obligatorios)
| Test ID | TC | Spec | Tags | Notas de implementación |
|---|---|---|---|---|
| PW-01 | TC-01 | inquiry-form | `@smoke` | Todos los campos requeridos visibles + submit habilitado |
| PW-02 | TC-02 | inquiry-form | `@smoke @regression` | Happy path con stub → aserta **payload completo** + navegación a éxito |
| PW-03 | TC-03 | inquiry-validation | `@regression @negative` | Submit vacío → 0 requests, errores “This field is required.” por campo, banner |
| PW-04 | TC-04 | inquiry-validation | `@regression @negative` | Data-driven `foo@`, `foo.com`, `a b@c.com` → error email, 0 requests |
| PW-05 | TC-05 | inquiry-validation | `@regression @negative` | Teclear/pegar letras en Phone → valor sin letras o error; 0 requests |
| PW-06 | TC-06 | inquiry-compliance-security | `@smoke @regression @negative` | Todo válido salvo consent → 0 requests + error visible (compliance) |
| PW-07 | TC-07 | inquiry-compliance-security | `@regression @negative` | XSS en Name: (a) client bloquea `<`/`>`; (b) `page.on('dialog')` nunca dispara; (c) payload permitido con comillas no rompe DOM |
| PW-08 | TC-16 | inquiry-compliance-security | `@regression @negative` | Honeypot relleno → “Form Error 220” y 0 requests (anti-bot) |
| PW-09 | TC-10/11 | inquiry-form | `@regression` | Radios mutuamente excluyentes; dropdowns visibles solo con Phone y con las opciones exactas documentadas |
| PW-10 | TC-12 | inquiry-form | `@regression` | Sin SMS opt-in → envía y payload `smsOptIn` vacío/ausente |
| PW-11 | TC-15 | inquiry-form | `@regression` | Stub con `delayMs: 2000` + `dblclick()` → `submitStub.count() === 1`, botón “Sending...” deshabilitado |
| PW-12 | TC-13/14 | inquiry-ux-a11y | `@regression @a11y` + `@mobile` | Navegación por teclado (Tab order hasta Submit, honeypot nunca enfocado); a 375 px sin scroll horizontal (`scrollWidth <= clientWidth`); axe scan del form (`AxeBuilder.include('#pardot-short-form')`) — violaciones conocidas se listan con `test.info().annotations` y se documentan, no se ocultan |

Reglas de código:
- Nada de `waitForTimeout`; usar web-first assertions (`toBeVisible`, `toHaveURL`, `expect.poll` para contadores).
- Cada test es independiente (stub nuevo por test), sin estado compartido; `test.describe.configure({ mode: 'parallel' })`.
- Tags con la API nativa: `test('...', { tag: ['@smoke'] }, async (...) => {})`.
- Si un test refleja un **bug conocido** que falla: `test.fail()` con anotación `{ type: 'issue', description: 'BUG-0X' }` → la suite queda verde y el bug queda documentado.

### 6.8 Scripts `package.json`
```json
{
  "test": "playwright test",
  "test:smoke": "playwright test --grep @smoke",
  "test:regression": "playwright test --grep @regression",
  "test:negative": "playwright test --grep @negative",
  "test:a11y": "playwright test --grep @a11y",
  "test:chromium": "playwright test --project=chromium",
  "test:headed": "playwright test --headed --project=chromium",
  "report": "playwright show-report",
  "api:test": "newman run postman/collection.json -e postman/environment.json -r cli,htmlextra --reporter-htmlextra-export newman/report.html",
  "lint": "eslint . && prettier --check .",
  "typecheck": "tsc --noEmit"
}
```

### 6.9 Criterio de “hecho” F5
`npm run lint && npm run typecheck && npm test` verde en chromium + webkit (+ mobile) **3 ejecuciones seguidas** sin flakes (`--repeat-each=3` en smoke). Capturar screenshot del HTML report para README.

---

## 7. F6 — Postman / Newman (diseño detallado)

### 7.1 Environment (`postman/environment.json` — STAGING)
| Variable | Valor |
|---|---|
| `baseUrl` | `https://public-site.stage.exclusiveresorts.com` ← **la única que se cambia para prod** |
| `submitPath` | `/submit-form/` |
| `formName` | `Short Form` |
| `candidateName` | `<CANDIDATE_NAME>` |
| `emailUser` / `emailDomain` | `qa.candidate` / `<CANDIDATE_DOMAIN>` |
| `maxResponseMs` | `2000` |
| `allowLiveLead` | `false` (si `false`, API-01 se salta con `pm.execution.skipRequest()`) |

`environment.production.json`: idéntico con `baseUrl = https://exclusiveresorts.com` y `allowLiveLead=false`; README: *do not run against production without written approval*.

### 7.2 Diseño de la colección
- **Pre-request a nivel colección**: función `buildValues(overrides, omit)` que arma el string url-encoded con `encodeURIComponent` (el sandbox de Postman no garantiza `URLSearchParams`), genera email único `{{emailUser}}+api-{{$timestamp}}@{{emailDomain}}` y guarda `pm.variables.set('body', JSON.stringify({ values, form }))`. Cada request usa body raw `{{body}}` y header `Content-Type: application/x-www-form-urlencoded` (replicando el front; si el server lo admite, añadir variante con `application/json` como hallazgo H8).
- **Tests a nivel colección**: `pm.test('response time < maxResponseMs')`, `pm.test('no server internals leaked')` (body no contiene `stack`, `SQL`, `Exception`, `at /`, `syntax error`).
- Carpetas y requests:

| ID | Request | Asserts (`pm.test`) |
|---|---|---|
| API-01 | POST todos los campos válidos (baseline capturado en F1) | 200; JSON; `data.id` existe y es number/string numérica; tiempo < 2000 ms. **Gateado por `allowLiveLead`** |
| API-02 | POST sin `Email` (y variante sin `FirstName`) | 4xx; body menciona campo (field-level error) |
| API-03 | POST `Email=foo@` | 4xx validation error |
| API-04 | POST sin `termsAgreement` / `termsAgreement=false` | 4xx — **server-side enforcement** (compliance) |
| API-05 | POST `FirstName=Robert'); DROP TABLE leads;--` | no 5xx; sin errores de BD filtrados; (si 200 → anotar que el sanitizado no es verificable desde fuera y queda como riesgo) |
| API-06 | GET `{{baseUrl}}{{submitPath}}` | 405 (y header `Allow: POST` idealmente) |
| API-07 | Performance: 10 llamadas, p95 < 2000 ms | Test script con `pm.sendRequest` ×10 sobre una variante **que no crea lead** (p. ej. honeypot relleno o sin consent — elegir la que el server rechace/descarte), calcular p95 y asertar. Documentar el trade-off (mide la ruta de rechazo, no la de alta). |
| API-08 | Contract/shape | `pm.response.to.have.jsonSchema(schema)` con `{ data: { id } }` requerido, tipos correctos; aplicado al baseline y a un error (`{ statusCode, message }` o lo que observe F1) |
| API-09 (extra) | Honeypot `MessagingPreferences=bot` | No debe crear lead (2xx silencioso o 4xx) — documentar |
| API-10 (extra) | Payload sobredimensionado (Name 5 000 chars) | 4xx / 413, nunca 5xx |

- Si el server exige CSRF/origin/cookie o CloudFront/WAF bloquea → **no forzar**. Registrar en `docs/api-findings.md`: qué se intentó (headers `Origin`/`Referer`, cookie de sesión de la página), qué se observó (status, body), y qué se haría (pedir endpoint de staging con allow-list/API key de QA, o usar `APIRequestContext` de Playwright reutilizando el `storageState` de la página). Los tests negativos siguen siendo válidos aunque el baseline no dé 200.

### 7.3 Comando (README)
```bash
npx newman run postman/collection.json -e postman/environment.json
# con reporte HTML:
npm run api:test
# solo negativos (sin crear leads):
npx newman run postman/collection.json -e postman/environment.json --folder "Negative" --folder "Contract"
```

### 7.4 Cómo construir la colección
Preferible **escribir el JSON a mano** (schema v2.1.0 `https://schema.getpostman.com/json/collection/v2.1.0/collection.json`) con scripts limpios, luego importarlo en Postman para verificar que abre sin errores y re-exportarlo. Validar con `npx newman run … --folder Negative` (sin leads).

---

## 8. F3 — Test plan (`docs/test-plan.md`, inglés)

Secciones obligatorias:
1. **Objective & SUT** (URL staging, build/ETag observado, fecha).
2. **Scope**: los 11 controles del short form, validación client-side, contrato del endpoint `/submit-form/`, compliance de consentimiento, XSS/honeypot, teclado, 375 px, Chromium/WebKit.
   **Out of scope (y porqué)**: paso 2 `pending membership form` (no listado en el enunciado); CRM/Pardot/Salesforce downstream (sin acceso → solo se verifica el contrato); load testing real (riesgo de inundar prod/CRM; solo p95 ligero); pentest profundo (no autorizado); emails de confirmación (sin buzón); navegadores legacy/Firefox (time-box; fácil de añadir como proyecto).
3. **Risk areas** (matriz probabilidad × impacto) → priorización P0/P1/P2: (1) pérdida de leads/submit roto (impacto comercial directo), (2) consentimiento no forzado en servidor (legal: CAN-SPAM/TCPA para SMS, GDPR para internacionales), (3) privacidad/PII a terceros y fuga staging→prod, (4) datos basura en CRM (validación débil ZIP/teléfono), (5) leads duplicados, (6) accesibilidad (riesgo ADA para sitios US), (7) XSS en campos libres.
4. **Approach**: exploratorio → casos → automatización por pirámide (API para reglas, UI para flujos), stubs de red, datos sintéticos.
5. **Environments & data**, **Entry/Exit criteria**, **Defect severity definitions** (Critical/High/Medium/Low con ejemplos).
6. **Test-case table** (columnas: `ID | Title | Category | Priority | Preconditions | Steps | Expected | Automated? (PW-xx/API-xx/Manual)`):

| ID | Title | Category | Prio |
|---|---|---|---|
| TC-01 | Page loads with all required fields visible and Submit enabled | Smoke/UI | P0 |
| TC-02 | Valid lead submits; correct payload sent; success page shown | Smoke/E2E | P0 |
| TC-03 | Empty submit is blocked with per-field required errors | Negative | P0 |
| TC-04 | Malformed emails rejected (`foo@`, `foo.com`, `a b@c.com`) | Validation | P1 |
| TC-05 | Phone rejects letters (typed and pasted) | Validation | P1 |
| TC-06 | Consent unchecked blocks submit (client) | Compliance | P0 |
| TC-07 | XSS payload in Name never executes / is rejected | Security | P0 |
| TC-08 | International phone with `+` accepted (UK, MX) | Boundary | P2 |
| TC-09 | Postal code: US 5/9-digit, UK, CA accepted; garbage rejected | Boundary | P2 |
| TC-10 | Contact-method radios selectable & mutually exclusive | UI | P1 |
| TC-11 | Optional dropdowns appear for Phone and expose only documented options | UI | P2 |
| TC-12 | SMS opt-in is optional | Functional/Compliance | P1 |
| TC-13 | Full keyboard operation; logical tab order; labels announced | Accessibility | P1 |
| TC-14 | Usable at 375 px without horizontal scroll | Responsive | P2 |
| TC-15 | Double-click Submit sends a single request | Concurrency | P1 |
| TC-16 | Honeypot filled → submission blocked (anti-spam) | Security | P2 |
| TC-17 | Server rejects POST without consent (API-04) | Compliance | P0 |
| TC-18 | Max-length boundaries: Name 50/51, Email 254/257, ZIP 15/16 | Edge | P2 |

7. **Traceability**: TC ↔ PW ↔ API ↔ BUG.

---

## 9. F2 — Bug report (`docs/bug-report.md`, inglés)

- Encabezado: entorno (URL, fecha, browser+versión, OS, viewport), resumen ejecutivo (top 3 hallazgos), definición de severidades.
- Tabla resumen `ID | Title | Severity | Area | Status (Confirmed/Suspected)`, luego **un bloque por bug** con el formato exigido: **ID · Title · Severity · Steps · Expected · Actual** + *Evidence* (screenshot en `docs/evidence/`) + *Notes/Impact* + *Suggested fix* (opcional).
- Solo bugs **reproducidos**; las hipótesis no confirmadas van en una sección “Observations / needs clarification”.
- Ordenar por severidad; elegir 1 como “most interesting find” para el walkthrough (candidatos: H1 staging→prod PII, H10 consent no forzado en server, H3 dropdowns inoperables por teclado).

---

## 10. F7 — CI (`.github/workflows/playwright.yml`)

```yaml
name: QA – Inquiry form
on:
  pull_request:
  push: { branches: [main] }
  schedule: [{ cron: '0 6 * * 1-5' }]       # regresión nocturna L–V
  workflow_dispatch:
    inputs:
      suite: { type: choice, options: [smoke, regression, all], default: smoke }
      run_api: { type: boolean, default: false }
concurrency: { group: qa-${{ github.ref }}, cancel-in-progress: true }
env:
  BASE_URL: ${{ vars.BASE_URL || 'https://public-site.stage.exclusiveresorts.com' }}
  ALLOW_LIVE_SUBMIT: 'false'
jobs:
  static:        # npm ci → lint → typecheck
  e2e:           # needs static; matrix project: [chromium, webkit, mobile-chromium]
                 # grep: smoke en PR/push; regression en schedule; input en dispatch
                 # npx playwright install --with-deps ${{ browser }}
                 # upload-artifact playwright-report + test-results (if: always()), retention 14d
  api:           # solo workflow_dispatch && inputs.run_api; newman --folder Negative --folder Contract
                 # upload newman/report.html
```
- Node desde `.nvmrc`, cache npm (`actions/setup-node` con `cache: npm`). Timeout de job 20 min. No hay secretos (no se necesitan); datos del candidato vía `vars`.
- El enunciado dice que no hace falta que corra, pero debe ser válido: verificar sintaxis con `npx action-validator` o revisión manual.

---

## 11. F0 / F8 — Convenciones, README y walkthrough

### 11.1 Convenciones
- Commits: `chore: scaffold project`, `docs: add exploratory notes`, `test(e2e): add happy path with payload assertions`, `test(api): add postman collection`, `ci: add playwright workflow`, `docs: readme`.
- Rama: trabajar en `main` local (repo `roht0515/home_assesment`). Commits locales frecuentes; **un único push final, previa aprobación explícita del usuario** (§0 regla 10). No crear ramas remotas ni PRs automáticamente.
- Identidad Git del repo: configurar a nivel **local** del repo (`git config user.name "roht0515"` y el email que indique el usuario si no está ya configurado; preguntar si falta). No tocar la config global.
- TypeScript `strict`, ESLint (`eslint-plugin-playwright` recomendado: prohíbe `waitForTimeout`, `page.pause`, focused tests), Prettier.
- Ningún secreto ni PII real en el repo; HAR/cURL sanitizados.

### 11.2 README (inglés) — índice
1. Overview + mapa de entregables (links a docs/, playwright/, postman/).
2. Prerequisites (Node 22, npm, Git; Postman opcional).
3. Setup: `npm ci`, `npx playwright install --with-deps chromium webkit`, `cp .env.example .env`.
4. Running: smoke / regression / negative / a11y / un navegador / headed / report.
5. Safety: stubs, guardia fail-closed, `ALLOW_LIVE_SUBMIT`, bloqueo de terceros.
6. API: Newman commands, cambiar staging↔prod (`baseUrl`), `allowLiveLead`.
7. CI: triggers, matriz, artefactos, cómo lanzarlo manualmente.
8. Project structure + design decisions (POM, locators, por qué 2 excepciones CSS).
9. Findings highlights (link a bug-report).
10. Known limitations & “with another day” (Firefox/Edge, visual regression, k6 smoke, contract tests con Pact/Zod, Lighthouse CI, test data cleanup en CRM, mocks de hunter, más casos i18n).

### 11.3 Walkthrough (`docs/walkthrough-script.md`, 15 min)
| Min | Bloque |
|---|---|
| 0–2 | Contexto y enfoque basado en riesgo |
| 2–5 | Bug más interesante (con evidencia) + 2 más |
| 5–9 | Demo: `npm run test:smoke` en vivo, HTML report, trace viewer; mostrar payload asertado y guardia de red |
| 9–11 | **Fallo intencional**: cambiar en `InquiryPage.ts` `getByLabel('Email*')` → `getByLabel('E-mail*')`, correr PW-02, enseñar error + trace, revertir |
| 11–13 | Newman en vivo (folder Negative) + `api-findings.md` |
| 13–15 | CI, limitaciones, próximos pasos, preguntas |

---

## 12. Definition of Done global (checklist final)
- [ ] 5 artefactos presentes y enlazados desde README.
- [ ] Bug report con ≥1 bug confirmado en el formato exacto.
- [ ] Test plan con scope/out-of-scope, riesgos y 12–18 casos de las 6 categorías requeridas.
- [ ] ≥5 tests Playwright (objetivo 12) verdes en Chromium + WebKit; POM; user-facing locators; stub + aserción de payload; tags; config con retries/paralelismo/HTML/2+ browsers.
- [ ] Workflow CI commiteado y sintácticamente válido.
- [ ] `collection.json` + `environment.json` (placeholders, sin secretos) + comando Newman funcionando al menos para negativos.
- [ ] README completo; walkthrough script.
- [ ] Sin PII real ni secretos; ≤6 envíos reales registrados.
- [ ] Repo local limpio (`git status` sin cambios), abre con `npm ci && npm test`.
- [ ] **Preguntado al usuario** si se suben los cambios (mostrando `git log --oneline origin/main..HEAD` + resumen) y recibida aprobación explícita.
- [ ] Solo entonces: identidad verificada `roht0515` → `git push origin main` → confirmar en `https://github.com/roht0515/home_assesment` y verificar que el repo es público.

---

## 13. Registro de decisiones y desviaciones (append-only)
| Fecha | Quién | Decisión / desviación | Motivo |
|---|---|---|---|
| 2026-11-30 | Plan inicial | Staging como único entorno de ejecución; prod solo placeholder en Postman | Petición del usuario + no contaminar CRM |
| 2026-11-30 | Plan inicial | Entregables en inglés, plan en español | Evaluadores angloparlantes |
| 2026-11-30 | Plan inicial | Raíz del form por `#pardot-short-form` (excepción CSS justificada) | `<form>` sin nombre accesible y 2 botones “Submit” en DOM |
| 2026-11-30 | Usuario | Publicar en GitHub con la cuenta `roht0515`; solo commits locales durante el trabajo; push únicamente al concluir y **tras preguntar y obtener aprobación del usuario** (nunca automático) | Instrucción explícita del usuario |
| 2026-11-30 | F0 | Identidad git **local**: `user.name=roht0515`, `user.email=roht0515@users.noreply.github.com` (**temporal**). La global (`mianhtsys`) no se toca. El usuario dará el email real al final → antes del push actualizar `git config --local user.email` y reescribir autor de los commits locales (`git rebase -r --root --exec "git commit --amend --no-edit --reset-author"`) | Usuario: "te lo diré al final" |
| 2026-11-30 | F1 | El WAF de CloudFront bloquea (403) Chromium headless (UA `HeadlessChrome`) y Newman (`PostmanRuntime`). **No se falsea el UA.** Chromium queda en config como opt-in (`RUN_CHROMIUM=true`, UA real); WebKit (desktop + 375 px) es el motor por defecto. Documentado como BLOCKER-01 | Decisión del usuario + no evadir bot-detection |
| 2026-11-30 | F1 | **Cero envíos reales** (decisión del usuario). Baseline API-01 no verificado; API-01/04/05 gated por `allowLiveLead=false` (puerta de dos llaves: URL `{{liveLeadUrl}}` = `http://gated.invalid/` por defecto + `allowLiveLead=true`; Newman resuelve la URL antes del pre-request, así que la URL es la barrera dura) | Decisión del usuario |
| 2026-11-30 | F4 | Éxito = el form corto se reemplaza por el paso 2 (`#pardot-membership-form`, “We appreciate your interest.”) en la misma URL; `form` = `SHORT_FORM`. Tests fijan geolocalización (`ip2c.org` → US) y `/validate-email/` → `{valid:true}`; `goto()` espera la geolocalización (BUG-01) | Hallazgos de exploración |

---

## Anexo A — Plantilla de `docs/PROGRESS.md`
```md
# Progress tracker
Legend: [ ] todo · [~] in progress · [x] done · [!] blocked (explain)

## F0 Scaffolding
- [ ] package.json, tsconfig, eslint/prettier, .env.example, .gitignore, .nvmrc
- [ ] docs skeleton + this tracker
## F1 Exploratory
- [ ] Session executed (checklist §5.2) — notes in docs/exploratory-session-notes.md
- [ ] Submit request captured & sanitized (docs/evidence/submit-form-request.txt)
- [ ] Cookie banner mechanism + hunter endpoint identified
## F2 Bug report
- [ ] docs/bug-report.md
## F3 Test plan
- [ ] docs/test-plan.md
## F4 Playwright framework
- [ ] playwright.config.ts
- [ ] pages/InquiryPage.ts + components
- [ ] utils/network.ts (stub + guard + 3rd-party block), utils/payload.ts
- [ ] fixtures/inquiry.fixtures.ts, fixtures/test-data.ts
## F5 Playwright specs
- [ ] PW-01 … PW-06 (mandatory)
- [ ] PW-07 … PW-12 (target)
- [ ] 3 consecutive green runs chromium+webkit
## F6 API
- [ ] postman/collection.json, environment.json, environment.production.json
- [ ] Newman run (Negative+Contract) OK; docs/api-findings.md
## F7 CI
- [ ] .github/workflows/playwright.yml
## F8 Wrap-up
- [ ] README.md, docs/walkthrough-script.md, final DoD check
- [ ] ASK USER for push approval (show git log origin/main..HEAD + summary) — DO NOT push automatically
- [ ] After explicit approval: verify identity roht0515 → git push origin main

## Live submissions log (max 6)
| # | Date/time | Channel (manual/Postman) | Email tag | Result |
|---|---|---|---|---|

## Session log
| Date | Agent | Done | Next |
|---|---|---|---|
```

## Anexo B — Referencias de reconocimiento
- HTML de la página y bundles analizados: `brain/<conv>/scratch/inquire.html`, `scratch/js/` (fuera del repo; no commitear).
- Bundle del short form: `/_nuxt/CLRhec0E.js` (`PardotFormShort`); handler de envío: `/_nuxt/tjT0W3vM.js` (`shortSubmitHandler`, constantes `ic`). Los hashes cambian con cada deploy.
