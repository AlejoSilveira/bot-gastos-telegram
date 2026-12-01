# Bot de Gastos para Telegram

Bot de Telegram que registra mis gastos en Google Sheets. Le escribo "500 almuerzo" y lo anota con fecha, monto y categoría.

## Funcionalidades
- Registro de gastos con un mensaje: `monto descripción`
- Categorización automática por palabras clave (Comida, Transporte, Facultad, Ocio, Otros)
- Si no reconoce la palabra, usa IA (Gemini) para categorizar
- `/resumen`: total del mes por categoría
- `/borrar`: elimina el último gasto
- Resumen automático el día 1 de cada mes

## Tecnologías
- Google Apps Script (JavaScript)
- Telegram Bot API (webhook)
- Google Sheets
- Gemini API

## Cómo funciona
1. Telegram envía cada mensaje al script, publicado como Web App (`doPost`).
2. El script separa monto y descripción, detecta la categoría y agrega una fila a la planilla.
3. Un trigger de tiempo ejecuta `resumenMensual` el día 1.

## Configuración
1. Crear un bot con @BotFather y una planilla con columnas `Fecha | Monto | Categoría | Descripción`.
2. Pegar `Codigo.gs` en Apps Script (Extensiones → Apps Script).
3. En Propiedades del script agregar: `TELEGRAM_TOKEN`, `SHEET_ID`, `GEMINI_KEY`.
4. Implementar como Aplicación web (acceso: cualquier usuario), poner la URL en `configurarWebhook` y ejecutarla.
5. Ejecutar `crearTrigger` una vez.
