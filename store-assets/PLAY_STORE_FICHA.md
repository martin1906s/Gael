# Kit listo para copiar y pegar en Google Play Console — Gael

- **Nombre de la app:** `Gael`
- **Package ID (Application ID):** `com.martinsimbana.gael`
- **Proyecto EAS:** https://expo.dev/accounts/martin1906s/projects/gael
- **Idioma predeterminado:** Español (Latinoamérica) o Español (España)
- **Categoría:** Mapas y navegación (o Productividad / Herramientas)
- **Gratuita / De pago:** Gratuita

---

## 1. Textos de la ficha de Play Store

### Descripción breve (máx. 80 caracteres — 69 caracteres)
```text
Tu destino te despierta. Alarmas por ubicación con precisión y calma.
```

### Descripción completa
```text
Tu destino te despierta.

Gael es una alarma por ubicación diseñada con precisión silenciosa para quienes viajan en transporte público, tren, auto o avión y quieren desconectar del camino sin miedo a pasarse su parada.

Marca un punto en el mapa, ajusta el radio de llegada y descansa. Gael vigila tu trayecto en segundo plano y hace sonar una alarma clara en el instante exacto en que entras (o sales) de la zona elegida.

DISEÑADA CON CALMA Y PRECISIÓN
• Mapa panorámico y limpio: cartografía desaturada sin ruido visual y vista satélite híbrida para ubicar paradas, esquinas o edificios con exactitud.
• Radio intuitivo: ajusta la zona desde 50 metros hasta 5 kilómetros con respuesta háptica en tiempo real.
• Al llegar o al salir: úsala tanto para despertar antes de tu destino como para recordar algo al salir de un lugar.
• Alarma real de llegada: sonido continuo, vibración, opción de anunciar el destino con voz y función de posponer.
• Historial claro: consulta tus últimas llegadas organizadas por día.

PRIVADA POR DISEÑO
• Sin cuentas ni registros.
• Tu ubicación se procesa exclusivamente dentro de tu teléfono y jamás se envía ni almacena en servidores externos.
```

---

## 2. Activos gráficos generados (listos para subir)

- **Icono de la app (512 × 512 px PNG):** `store-assets/play-store-icon-512.png`
- **Gráfico de funciones (1024 × 500 px PNG):** `store-assets/play-store-feature-1024x500.png`
- **Política de privacidad HTML (lista para alojar en GitHub Pages / Netlify / Vercel):** `docs/privacy-policy.html`

---

## 3. Respuestas para declaraciones obligatorias de Google Play

### A. Permiso de ubicación en segundo plano (`ACCESS_BACKGROUND_LOCATION`)
Google Play pide explicar por qué la app necesita ubicación en segundo plano y un video corto (30 s) mostrando el flujo en la app:
- **Justificación lista para pegar:**
  > La función principal de Gael es despertar o alertar al usuario mediante una alarma sonora cuando llega físicamente a un destino geográfico marcado en el mapa (por ejemplo, mientras duerme o viaja en transporte público con el teléfono bloqueado en el bolsillo). Sin acceso a la ubicación en segundo plano (`ACCESS_BACKGROUND_LOCATION`), la alarma no puede dispararse cuando la pantalla está apagada o la app no está en primer plano. La ubicación se evalúa únicamente en el dispositivo y no se transmite a ningún servidor.

### B. Permiso de notificación a pantalla completa (`USE_FULL_SCREEN_INTENT`)
Google Play permite automáticamente este permiso para apps cuya función central sea **Alarma / Temporizador**:
- Selecciona categoría de función central: **Reloj despertador / Alarma (`Alarm / Timer`)**.
- **Justificación:**
  > Gael es una aplicación de alarma despertador activada por llegada a un destino; utiliza `USE_FULL_SCREEN_INTENT` exclusivamente para mostrar la pantalla de alarma con el control «Desliza para detener» y «Posponer» cuando suena la alarma con el dispositivo bloqueado.

### C. Seguridad de los datos (*Data Safety*)
- **¿Tu app recopila o comparte alguno de los tipos de datos de usuario requeridos?** → **No** (toda la evaluación de geocercas y el almacenamiento de alarmas con AsyncStorage ocurre localmente en el teléfono; no sale del dispositivo a servidores propios ni a SDKs de analítica o publicidad).
