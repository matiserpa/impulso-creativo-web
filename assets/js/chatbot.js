/* ─────────────────────────────────────────
   IMPULSO CREATIVO — Asistente del sitio (chat con IA)
   Habla con un Cloudflare Worker (plan gratis) que le pregunta a Google
   Gemini. Cuando alguien deja sus datos, el Worker los devuelve y esta
   página los manda a Formspree (xdarwodb), que avisa por mail.
   Usa el mismo formato que el chat de n8n (action, sessionId, chatInput),
   así que también sirve con un nodo "Chat Trigger" de n8n.

   Para activarlo: pegá en WEBHOOK_URL la dirección del Worker
   (https://asistente-impulso.<cuenta>.workers.dev). Si queda vacío, el chat
   no aparece en la web.
   ───────────────────────────────────────── */

'use strict';

(function () {
  var WEBHOOK_URL = 'https://asistente-impulso.serpa-matias.workers.dev';

  var WA_URL = 'https://wa.me/5491130450713?text=' + encodeURIComponent('¡Hola! Vengo del asistente de la web de Impulso Creativo.');
  var MAX_MENSAJES = 25;          // por conversación, para cuidar el límite gratis de Gemini
  var MAX_LARGO = 500;
  var CLAVE = 'ic-chat-v1';       // sessionStorage: la charla sigue al cambiar de página

  if (!WEBHOOK_URL || !window.fetch) return;

  var SALUDO = 'Hola, soy el asistente de Impulso Creativo. Soy un programa con IA, no una persona. Te cuento sobre nuestros servicios y, si querés, le paso tu consulta al equipo.';
  var SUGERENCIAS = ['¿Qué servicios tienen?', '¿Cómo trabajan?', 'Quiero que me contacten'];

  /* ── Estado ── */
  var estado = cargar() || { id: nuevoId(), mensajes: [], abierto: false, enviados: 0 };
  function nuevoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'ic-' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  function cargar() {
    try { return JSON.parse(sessionStorage.getItem(CLAVE)); } catch (e) { return null; }
  }
  function guardar() {
    try { sessionStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* modo privado */ }
  }
  function track(evento, params) {
    if (typeof window.icTrack === 'function') window.icTrack(evento, params || {});
  }

  /* ── Texto seguro: escapar y después convertir links y negritas ── */
  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function formatear(t) {
    var h = escapar(t);
    h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, function (m, txt, url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + txt + '</a>';
    });
    h = h.replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,;:!?])/g, function (m, pre, url) {
      var txt = /wa\.me|whatsapp/.test(url) ? 'Escribir por WhatsApp' : url.replace(/^https:\/\//, '');
      return pre + '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + txt + '</a>';
    });
    return h.replace(/\n/g, '<br>');
  }

  /* ── Interfaz ── */
  var raiz = document.createElement('div');
  raiz.className = 'icchat';
  raiz.innerHTML =
    '<button type="button" class="icchat-launcher" aria-expanded="false" aria-controls="icchat-panel" data-origen="chatbot">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6A.5.5 0 0 1 5 19.2V16h.5A1.5 1.5 0 0 1 4 14.5z"/></svg>' +
      '<span>¿Dudas? Preguntame</span>' +
    '</button>' +
    '<section class="icchat-panel" id="icchat-panel" role="dialog" aria-modal="false" aria-labelledby="icchat-t" hidden>' +
      '<header class="icchat-head">' +
        '<div><p class="icchat-t" id="icchat-t">Asistente de Impulso Creativo</p>' +
        '<p class="icchat-sub"><i aria-hidden="true"></i>Asistente con IA · te puede pasar con una persona</p></div>' +
        '<button type="button" class="icchat-close" aria-label="Cerrar el chat">×</button>' +
      '</header>' +
      '<div class="icchat-msgs" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '<div class="icchat-sug" role="group" aria-label="Preguntas sugeridas"></div>' +
      '<form class="icchat-form" novalidate>' +
        '<label class="icchat-sr" for="icchat-in">Tu mensaje</label>' +
        '<textarea id="icchat-in" rows="1" maxlength="' + MAX_LARGO + '" placeholder="Escribí tu pregunta" autocomplete="off"></textarea>' +
        '<button type="submit" class="icchat-send" aria-label="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg></button>' +
      '</form>' +
      '<p class="icchat-foot">No compartas datos de salud ni contraseñas. <a href="' + WA_URL + '" target="_blank" rel="noopener noreferrer" data-origen="chatbot">Hablar con una persona</a></p>' +
    '</section>';
  document.body.appendChild(raiz);

  var launcher = raiz.querySelector('.icchat-launcher');
  var panel = raiz.querySelector('.icchat-panel');
  var lista = raiz.querySelector('.icchat-msgs');
  var sug = raiz.querySelector('.icchat-sug');
  var form = raiz.querySelector('.icchat-form');
  var input = raiz.querySelector('#icchat-in');
  var enviar = raiz.querySelector('.icchat-send');
  var cerrarBtn = raiz.querySelector('.icchat-close');
  var ocupado = false;

  function burbuja(rol, texto) {
    var el = document.createElement('div');
    el.className = 'icchat-msg icchat-' + rol;
    el.innerHTML = formatear(texto);
    lista.appendChild(el);
    lista.scrollTop = lista.scrollHeight;
    return el;
  }
  function pintarTodo() {
    lista.innerHTML = '';
    burbuja('bot', SALUDO);
    estado.mensajes.forEach(function (m) { burbuja(m.rol, m.texto); });
    pintarSugerencias();
  }
  function pintarSugerencias() {
    sug.innerHTML = '';
    if (estado.mensajes.length) { sug.hidden = true; return; }
    sug.hidden = false;
    SUGERENCIAS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s;
      b.addEventListener('click', function () { mandar(s); });
      sug.appendChild(b);
    });
  }

  function abrir(restaurando) {
    estado.abierto = true; guardar();
    panel.hidden = false;
    raiz.classList.add('is-open');
    launcher.setAttribute('aria-expanded', 'true');
    if (!lista.childElementCount) pintarTodo();
    lista.scrollTop = lista.scrollHeight;
    if (!restaurando) input.focus();
  }
  function cerrar() {
    estado.abierto = false; guardar();
    panel.hidden = true;
    raiz.classList.remove('is-open');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }

  launcher.addEventListener('click', function () {
    if (panel.hidden) { abrir(); track('chat_abierto', { pagina: location.pathname }); }
    else cerrar();
  });
  cerrarBtn.addEventListener('click', cerrar);
  raiz.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) cerrar();
  });
  raiz.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me"]');
    if (a) track('whatsapp_click', { origen: 'chatbot', pagina: location.pathname });
  });

  input.addEventListener('input', function () {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : mandar(input.value); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); mandar(input.value); });

  /* Aviso por mail del interesado: sale del navegador, como el formulario */
  function avisarInteresado(d) {
    if (!d || !d.nombre) return;
    fetch('https://formspree.io/f/xdarwodb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: 'Nuevo interesado desde el chat de la web',
        origen: 'chatbot',
        pagina: location.pathname,
        nombre: d.nombre, whatsapp: d.whatsapp || '', email: d.email || '',
        rubro: d.rubro || '', interes: d.interes || '', resumen: d.resumen || ''
      })
    }).then(function (r) {
      if (r.ok) track('generate_lead', { form: 'chatbot', servicio: d.interes || '' });
    }).catch(function () { /* el bot ya ofreció el WhatsApp */ });
  }

  function mandar(texto) {
    texto = String(texto || '').trim().slice(0, MAX_LARGO);
    if (!texto || ocupado) return;

    if (estado.enviados >= MAX_MENSAJES) {
      burbuja('bot', 'Llegamos al límite de mensajes de esta charla. Para seguir, escribinos por WhatsApp: ' + WA_URL);
      return;
    }

    var historial = estado.mensajes.slice(-16);
    estado.mensajes.push({ rol: 'user', texto: texto });
    estado.enviados += 1;
    guardar();
    burbuja('user', texto);
    sug.hidden = true;
    input.value = '';
    input.style.height = '';
    track('chat_mensaje', { numero: estado.enviados });

    ocupado = true;
    enviar.disabled = true;
    var escribiendo = document.createElement('div');
    escribiendo.className = 'icchat-msg icchat-bot icchat-typing';
    escribiendo.setAttribute('aria-label', 'El asistente está escribiendo');
    escribiendo.innerHTML = '<span></span><span></span><span></span>';
    lista.appendChild(escribiendo);
    lista.scrollTop = lista.scrollHeight;

    var ctrl = window.AbortController ? new AbortController() : null;
    var corte = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);

    fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sendMessage',
        sessionId: estado.id,
        chatInput: texto,
        historial: historial,
        metadata: { pagina: location.pathname }
      }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var resp = data && (data.output || data.text || (Array.isArray(data) && data[0] && data[0].output));
        if (!resp) throw new Error('Respuesta vacía');
        estado.mensajes.push({ rol: 'bot', texto: resp });
        guardar();
        escribiendo.remove();
        burbuja('bot', resp);
        if (data.interesado) avisarInteresado(data.interesado);
      })
      .catch(function () {
        escribiendo.remove();
        burbuja('bot', 'Ahora no pude responder. Probá de nuevo en un rato o escribinos por WhatsApp: ' + WA_URL);
      })
      .then(function () {
        clearTimeout(corte);
        ocupado = false;
        enviar.disabled = false;
      });
  }

  // Al cambiar de página se mantiene abierto, salvo en celular (taparía la página nueva)
  if (estado.abierto && window.matchMedia('(min-width: 601px)').matches) abrir(true);
})();
