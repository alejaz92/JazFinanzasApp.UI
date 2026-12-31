# JazFinanzasApp.Frontend

SPA Angular de JazFinanzasApp — finanzas personales e inversiones. Permite registrar ingresos y gastos, gestionar tarjetas de crédito y fijos y suscripciones, hacer seguimiento de inversiones en acciones y criptomonedas, administrar fondos, gastos compartidos y consultar reportes y balances.

---

## Características

- **Autenticación** — Login con JWT, cambio de contraseña y recuperación.
- **Cuentas** — Alta, edición y eliminación de cuentas bancarias/billeteras, con tipos de activos asociados.
- **Tarjetas** — Gestión de tarjetas de crédito y sus cuotas. Al pagar el resumen, si una cuota se paga por otro monto hay que decir qué fue (descuento, parte de otras personas, total mal cargado), y una compra destildada dice si viene en el próximo resumen (si viene, sus cuotas se corren un mes). La pantalla "Compras que no cierran" (`/cardTransactions/mismatches`, con aviso en Inicio) reúne las diferencias que queden sin explicar. Un gasto cargado con el medio de pago equivocado se corrige con "Pasar a una cuenta" (en la lista de tarjeta) o "Pasar a una tarjeta" (en Movimientos), sin perder el reparto ni lo ya devuelto.
- **Fijos y suscripciones** — Sección propia (`/recurring-expenses`) con una ficha por cada cosa que se repite cada mes, de tarjeta o de cuenta: lo que cuesta, su historia mes a mes, los meses sin cargo o atrasados, la baja y el registro del pago de un fijo de cuenta. Al pagar el resumen, cada suscripción que no vino pide decir qué pasó ("Vino dos veces" para un cobro doble). En Inicio avisa un fijo de cuenta sin pagar, una suba de precio y un cobro pendiente. El reporte "Fijos y suscripciones" (en Egresos) muestra cuánto del gasto es fijo, la canasta contra hace 12 meses, el inventario y las subas.
- **Transacciones** — Registro de ingresos y egresos con categorías personalizables, devoluciones y edición.
- **Inversiones** — Acciones, criptomonedas, bonos y FCI, con seguimiento de posición y precio promedio. Los bonos tienen cronograma de pagos, registro de cobros de capital e interés (con aviso en Inicio de los pendientes), el cobrado se suma al resultado en Bolsa, Fondos y Aportes vs rendimiento, y hay un reporte de próximos cobros.
- **Fondos de ahorro** — Cada fondo (`/funds`) tiene su plazo, prioridad y objetivo, y junta efectivo apartado en dólares e inversiones. Cuando quieras repartir, la app muestra la cuenta de lo que hay libre menos lo que ya tiene destino (`/management/fund/allocation`) y propone cuánto va a cada fondo (Claude o las reglas de cada uno); Inicio avisa cuándo conviene, la plata se saca de un fondo con "Sacar" (un movimiento entre fondos hacia el día a día, y cada fondo muestra lo sacado), y se pueden pedir recomendaciones de inversión.
- **Cambio de moneda** — Operaciones de compra/venta de divisas fiat y transferencias entre fondos.
- **Gastos compartidos** — Registro y reembolso de gastos compartidos entre personas, a cuenta o con tarjeta (con cuotas).
- **Reportes y balance** — Dashboard con gráficos de distribución (Chart.js / ECharts), últimas transacciones, cuotas pendientes y resumen financiero global.
- **Asistente** — Devoluciones con IA (cierre de mes y mitad de mes), **preparadas de madrugada** por un servicio aparte. Una tarjeta en Inicio muestra el titular y los tres puntos, con los hallazgos plegados detrás de "Hallazgos (n)" (con sus botones de útil, no útil y descartar); si falta una devolución dice por qué ("se prepara esta madrugada", "espera a que el mes esté completo", "falló anoche") y ofrece "Generar ahora"; mientras se prepara se actualiza sola. La pantalla `/assistant` tiene el historial, las cifras a revisar, "armada sin…" (lo que faltaba en los datos), calificación y regenerar. Las alertas por reglas siguen en la bandeja de pendientes.
- **Panorama e Inicio** — El termómetro, el "Resultado del mes" y el "Gasto del mes" cuentan el gasto con tarjeta a razón de una cuota por mes y descuentan lo que reintegran otros (gasto propio), igual que el asistente y los reportes de Ingresos y Egresos, que lo muestran por defecto (con un interruptor para ver lo que salió de las cuentas, un panel de detalle por categoría, día y etiqueta, y el bloque "Cómo se llega al gasto con tarjeta" en el Resumen del mes). Las tarjetas de Inicio y Panorama llevan a ese Resumen. Solo aparece para los usuarios que lo tienen habilitado.
- **PWA** — Instalable como Progressive Web App con soporte offline básico.

Arquitectura del frontend (NgModules, estructura de `src/app/`, pipes compartidos) documentada en [CLAUDE.md](./CLAUDE.md).

---

## Stack tecnológico

| Tecnología | Versión |
|---|---|
| Angular | 16.2 |
| TypeScript | 5.1 |
| Chart.js | 4.4 |
| ECharts (ngx-echarts) | 5.6 |
| Angular Service Worker (PWA) | 16.2 |
| ngx-pagination | 6.0 |
| ngx-spinner | 17.0 |

---

## Requisitos previos

- [Node.js 18+](https://nodejs.org/) y npm
- [Angular CLI 16](https://angular.io/cli): `npm install -g @angular/cli@16`

---

## Configuración y ejecución

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar la URL del backend** en `src/environments/environment.ts`:
   ```typescript
   export const environment = {
     production: false,
     apiUrl: 'https://localhost:7203/api'
   };
   ```

3. **Ejecutar el servidor de desarrollo:**
   ```bash
   ng serve
   ```
   La app estará disponible en `http://localhost:4200`.

---

## Tests

```bash
ng test
```

---

## Despliegue

El proyecto incluye `swa-cli.config.json` para Azure Static Web Apps:

```bash
ng build
swa deploy ./dist/jaz-finanzas-app.ui --env production
```

O bien conectar el repositorio directamente a un recurso de Azure Static Web Apps para CI/CD automático desde la rama principal (ver `.github/workflows/`).
