# Reglas para trabajar en la web de Impulso Creativo

- Nunca trabajar en `main`: hacer cambios en una rama y abrir un pull request. Un merge a `main` publica en impulsocreativo.com.ar, así que va solo con el OK de Mati.
- Sitio estático: HTML, CSS y JS sin frameworks. Reusar `assets/css/tokens.css` y `assets/css/base.css`. Cada página nueva lleva su propia hoja.
- Toda página lleva GTM (GTM-TH7FBZMW) y `assets/js/main.js` (Clarity + `icTrack`). Cada botón de contacto lleva `data-origen`.
- Eventos de conversión: `generate_lead` (formulario enviado) y `whatsapp_click`. Formulario: Formspree `xdarwodb`.
- Honestidad: solo material y datos reales. Lo que no está publicado se rotula como "Propuesta". Nada de clientes, testimonios ni números inventados.
- Datos de CEPATAGONIA: +10 disertantes, 10 ejes temáticos, 10 y 11 de octubre de 2026 en San Martín de los Andes, Interés Municipal e Interés Turístico Provincial.
- Imágenes a 720 px de ancho, JPG calidad 80, con `alt`. Respetar `prefers-reduced-motion`.
- Antes de entregar, probar en 1440 px y 390 px: sin errores en consola y sin nada que se salga de la pantalla.
- Texto: vos, frases cortas, sin jerga, como máximo 4 puntos por lista, un solo botón principal por pantalla.
