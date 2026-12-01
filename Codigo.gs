const props = PropertiesService.getScriptProperties();
const TOKEN = props.getProperty('TELEGRAM_TOKEN');
const SHEET_ID = props.getProperty('SHEET_ID');

const CATEGORIAS = {
  'Comida': ['almuerzo', 'cena', 'desayuno', 'merienda', 'super', 'súper', 'comida',
             'pizza', 'hamburguesa', 'chivito', 'empanada', 'milanesa', 'pancho',
             'helado', 'cafe', 'café', 'bizcochos', 'panaderia', 'panadería',
             'pedidosya', 'rappi', 'delivery', 'kiosco', 'almacen', 'almacén',
             'feria', 'carniceria', 'carnicería', 'tienda inglesa', 'devoto',
             'disco', 'ta-ta', 'tata', 'refresco', 'agua', 'yerba'],
  'Transporte': ['omnibus', 'ómnibus', 'bondi', 'boleto', 'stm', 'uber', 'cabify',
                 'taxi', 'nafta', 'combustible', 'peaje', 'estacionamiento',
                 'parking', 'copsa', 'cutcsa', 'bici', 'monopatin', 'monopatín'],
  'Facultad': ['fotocopias', 'impresiones', 'libro', 'libros', 'facultad', 'ucu',
               'cuaderno', 'lapicera', 'apunte', 'apuntes', 'matricula',
               'matrícula', 'curso'],
  'Ocio': ['salida', 'juego', 'cine', 'bar', 'boliche', 'entrada', 'recital',
           'concierto', 'cerveza', 'birra', 'fernet', 'previa', 'netflix',
           'spotify', 'steam', 'robux', 'playstation', 'xbox', 'regalo', 'partido']
};

// Telegram llama a esta función cada vez que alguien le escribe al bot
function doPost(e) {
  const update = JSON.parse(e.postData.contents);
  const msg = update.message;
  if (!msg || !msg.text) return;

  const chatId = msg.chat.id;
  props.setProperty('CHAT_ID', String(chatId)); // recuerda a quién mandarle el resumen

  if (msg.text === '/resumen') {
    enviar(chatId, armarResumen(0));
    return;
  }
  if (msg.text === '/borrar') {
    enviar(chatId, borrarUltimo());
    return;
  }  
  const partes = msg.text.trim().split(' ');
  const monto = parseFloat(partes[0]);

  if (isNaN(monto)) {
    enviar(chatId, '❌ Escribí el monto primero. Ej: 500 almuerzo');
    return;
  }

  const descripcion = partes.slice(1).join(' ');
  const categoria = detectarCategoria(descripcion);

  const hoja = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
  hoja.appendRow([new Date(), monto, categoria, descripcion]);

  enviar(chatId, '✅ $' + monto + ' en ' + categoria);
}

function detectarCategoria(texto) {
  const t = texto.toLowerCase();
  for (const cat in CATEGORIAS) {
    if (CATEGORIAS[cat].some(p => t.includes(p))) return cat;
  }
  return categorizarConIA(texto);
}

function enviar(chatId, texto) {
  UrlFetchApp.fetch('https://api.telegram.org/bot' + TOKEN + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chatId, text: texto })
  });
}

function configurarWebhook() {
  const url = 'TU_URL_EXEC'; // poné acá la URL de tu Web App
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + TOKEN + '/setWebhook?url=' + url);
  Logger.log(r.getContentText());
}

// Arma el texto del resumen de un mes. offset 0 = este mes, -1 = el mes pasado
function armarResumen(offset) {
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth() + offset, 1);
  const fin = new Date(hoy.getFullYear(), hoy.getMonth() + offset + 1, 1);

  const hoja = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
  const filas = hoja.getDataRange().getValues().slice(1); // sin encabezados

  const totales = {};
  let total = 0;
  filas.forEach(f => {
    const fecha = new Date(f[0]);
    if (fecha >= inicio && fecha < fin) {
      totales[f[2]] = (totales[f[2]] || 0) + f[1];
      total += f[1];
    }
  });

  const mes = Utilities.formatDate(inicio, 'America/Montevideo', 'MM/yyyy');
  let texto = '📊 Resumen ' + mes + '\n\n';
  for (const cat in totales) texto += '• ' + cat + ': $' + totales[cat] + '\n';
  texto += '\nTotal: $' + total;
  return total === 0 ? '📊 No hay gastos en ' + mes : texto;
}

// La ejecuta el trigger el día 1: resume el mes que terminó
function resumenMensual() {
  const chatId = props.getProperty('CHAT_ID');
  if (chatId) enviar(chatId, armarResumen(-1));
}

// Ejecutala UNA vez a mano para crear el trigger
function crearTrigger() {
  ScriptApp.newTrigger('resumenMensual').timeBased().onMonthDay(1).atHour(9).create();
}

const MODELO = 'gemini-flash-lite-latest';

function categorizarConIA(texto) {
  const key = props.getProperty('GEMINI_KEY');
  if (!key || !texto) return 'Otros';

  const validas = Object.keys(CATEGORIAS).concat('Otros');
  const prompt = 'Clasificá este gasto en UNA de estas categorías: ' + validas.join(', ') +
                 '. Respondé solo con el nombre de la categoría. Gasto: "' + texto + '"';
  try {
    const r = UrlFetchApp.fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + MODELO + ':generateContent?key=' + key, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const respuesta = JSON.parse(r.getContentText()).candidates[0].content.parts[0].text;
    return validas.find(c => respuesta.toLowerCase().includes(c.toLowerCase())) || 'Otros';
  } catch (err) {
    Logger.log(err);
    return 'Otros'; // si la IA falla, el bot sigue andando igual
  }
}

function probarIA() {
  Logger.log(categorizarConIA('corte de pelo'));
  Logger.log(categorizarConIA('entradas para el estadio'));
}

function listarModelos() {
  const key = props.getProperty('GEMINI_KEY');
  const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + key);
  JSON.parse(r.getContentText()).models
    .filter(m => m.supportedGenerationMethods.includes('generateContent'))
    .forEach(m => Logger.log(m.name));
}

// Borra la última fila de la planilla (si no es el encabezado)
function borrarUltimo() {
  const hoja = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
  const ultima = hoja.getLastRow();
  if (ultima < 2) return '🤷 No hay gastos para borrar';

  const fila = hoja.getRange(ultima, 1, 1, 4).getValues()[0];
  hoja.deleteRow(ultima);
  return '🗑️ Borrado: $' + fila[1] + ' en ' + fila[2] + ' (' + fila[3] + ')';
}
