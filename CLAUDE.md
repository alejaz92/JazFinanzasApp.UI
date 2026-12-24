# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Comandos principales

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo (http://localhost:4200)
npm start

# Build de producción
npm run build

# Tests (Karma + Jasmine, abre Chrome)
npm test

# Build en modo watch
npm run watch
```

## Arquitectura — Angular 19, standalone components

Migrado de Angular 16 a 19 (ver `docs/plans/migracion-angular.md`) y luego de NgModules a standalone components con lazy loading por ruta (ver `docs/plans/migracion-standalone-components.md`). No hay `AppModule`/`SharedModule` — cada componente, pipe y directiva es standalone y declara sus propios `imports`. El bootstrap vive en `main.ts` (`bootstrapApplication(AppComponent, { providers: [...] })`), las rutas en `src/app/app.routes.ts`. Al crear un componente/pipe/directiva nuevo, el default de los schematics (`ng generate component/directive/pipe`) ya es `standalone: true` — no hace falta declararlo en ningún módulo.

### Routing y lazy loading

`app.routes.ts` define las rutas con `loadComponent: () => import('./...').then(m => m.XComponent)` — cada componente de ruta es su propio chunk, no hay carga eager. Al agregar una ruta nueva, seguir el mismo patrón `loadComponent` en vez de importar el componente al tope del archivo (eso volvería a meterlo en el bundle inicial).

### Estructura de `src/app/`

```
app/
├── core/
│   ├── components/   # navbar, footer, loading
│   └── interceptors/ # jwt.ts — adjunta Bearer token a los requests
├── features/         # Un directorio por dominio funcional
│   ├── auth/             # login, register, guards, models, services
│   ├── account/
│   ├── card/
│   ├── cardTransactions/
│   ├── transaction/
│   ├── transactionClass/
│   ├── cryptoTransaction/
│   ├── stockTransactions/
│   ├── funds/             # fondos (ex carteras)
│   ├── fundTransfer/      # movimientos entre fondos
│   ├── CurrencyExchange/
│   ├── exchange/
│   ├── asset/
│   ├── assetType/
│   ├── people/
│   ├── shared-expenses/   # gastos compartidos con personas, ver docs/plans/completados/gastos-compartidos.md
│   ├── recurring-expenses/ # fijos y suscripciones (fichas), ver docs/plans/completados/plan-gastos-recurrentes.md
│   ├── report/
│   └── user/
├── app.routes.ts     # rutas con loadComponent (lazy)
└── shared/
    ├── components/   # back-button, chart, confirm-modal, info-button, submit-button, tag-picker
    ├── directives/
    ├── pipes/        # commerceType, currencyFiatFormat, currencyFiatInputFormat, currencyInvestmentFormat, movementType
    └── services/
```

### Comunicación con la API

El interceptor `core/interceptors/jwt.ts` adjunta el header `Authorization: Bearer <token>` a los requests. La URL base se configura en `src/environments/environment.ts` (`apiUrl`) — cambiarla para apuntar a un backend local o de otro entorno.

### Pipes de formato (`shared/pipes/`)

Para mantener formato consistente, los montos y valores enumerados se formatean siempre a través de estos pipes en lugar de lógica ad-hoc en cada componente:

| Pipe | Uso |
|---|---|
| `currencyFiatFormat` | Formato de moneda fiat para mostrar montos |
| `currencyFiatInputFormat` | Formato de moneda fiat en inputs editables |
| `currencyInvestmentFormat` | Formato numérico para montos de inversión (acciones/crypto) |
| `commerceType` | Traduce el tipo de comercio/transacción a su label |
| `movementType` | Traduce el tipo de movimiento a su label |

Al mostrar un monto o un valor enumerado, preferir el pipe existente (o crear uno nuevo en `shared/pipes/` si la necesidad se repite) antes que formatear el valor manualmente en el componente o el template.

### Tablas: columna de acciones

En un listado, al detalle, la edición y el borrado de cada fila se entra desde una columna **"Acciones"**, la última, y no desde un link en el nombre. En pantallas grandes van botones `btn-icon` (`bg-secondary` + `bi-eye` "Ver detalle", `bg-primary` + `bi-pencil-square` "Editar", `bg-danger` + `bi-trash` "Eliminar"); en pantallas chicas, un menú desplegable con las mismas opciones. Referencia: `features/trips/trip-list`.

### Botón de submit (`shared/components/submit-button/`)

Todos los formularios usan `<app-submit-button>` en lugar de un `<button type="submit">` a mano: deshabilita el botón y muestra un spinner mientras la request está en curso (evita doble submit y da feedback visual). Inputs: `[loading]` (bindear al flag `isSubmitting`/`loading` del componente, seteado a `true` antes del `subscribe` y a `false` en `next`/`error`), `[disabled]` (condición extra, ej. validez del formulario), `label`/`loadingLabel` (textos) y `btnClass` (clases Bootstrap, default `btn btn-primary m-1`). Al crear un formulario nuevo, seguir este patrón en vez de un botón nativo con lógica de disabled/spinner ad-hoc.

### Reportes

Antes de agregar o modificar un reporte (`features/report/`), leer `docs/plans/guias/estructura-reportes.md`: dónde vive y cómo se agrega al menú, el molde General + Detalle, qué forma visual va con cada pregunta, la barra de filtros de la sección (`reports-shell` + `ReportContextService`, flags en `report.routes.ts`, `usesPeriod: false` siempre), las exclusiones de negocio que aplican a todos, y el checklist de cierre. Puntos que no se pueden pasar por alto: un solo gráfico (`<app-chart>` + `ChartThemeService`, sin colores sueltos), números con los pipes de `shared/pipes/`, estado vacío que explique qué falta, y un `<app-info-button>` en cada gráfico y tabla con texto verificado contra el cálculo.

### Asistente: montos en los textos

El asistente habla solo en dólares (decisión del 2026-12-07). Todo texto de una devolución o hallazgo se muestra con `<app-money-text>` (o `app-assistant-markdown`, que lo usa), que redondea montos y porcentajes; el texto guardado trae el monto completo (`USD n`, ver `CLAUDE.md` del backend). Las devoluciones anteriores traen el par `ARS n (USD m)` y se muestra solo el dólar. La lógica vive en `displayAmounts` (`features/assistant/utils/assistant.util.ts`).

### Tests

Karma + Jasmine. Los specs siguen el patrón `*.spec.ts` junto al archivo que prueban (ver `app-initializer.service.spec.ts` como referencia).

**Fondos (ex carteras):** en código son `Fund` / `funds` / `fundTransfer`; en pantalla, "fondo" y "Movimientos entre fondos". Los fondos comunes de inversión se escriben "FCI" para no confundirlos. El objetivo de un fondo se llama "Objetivo" en pantalla (no "Tope"): con `capBehavior` `KEEP_RECEIVING` es una meta ("sigue recibiendo, con menos prioridad") y con `STOP` un tope ("deja de recibir", se escribe "Tope" y "· tope"); los cuatro textos del estado salen de `capState` en `utils/fund-profile.util.ts`. En `app.routes.ts` y `report.routes.ts` quedan redirecciones desde las direcciones viejas (`portfolio…`).

## Deploy

Azure Static Web Apps vía GitHub Actions (`azure-static-web-apps-*.yml`, trigger en push/PR a la rama principal). Deploy manual si hace falta:

```bash
npm run build
npx --yes @azure/static-web-apps-cli deploy ./dist/jaz-finanzas-app.ui/browser --deployment-token "<token>" --env production
```

Nota: desde la migración al builder `application` (esbuild/Vite, ver `docs/plans/migracion-angular.md`), el output queda en una subcarpeta `browser/` dentro de `outputPath` (`dist/jaz-finanzas-app.ui/browser/`), no en la raíz como con el builder clásico — tenerlo en cuenta en cualquier script o configuración que referencie la carpeta de build.
