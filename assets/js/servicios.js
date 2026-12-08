/* ─────────────────────────────────────────
   IMPULSO CREATIVO: interacciones de servicios.html
   Usa icTrack() de main.js para medir conversiones.
   ───────────────────────────────────────── */
'use strict';

(function () {
  var track = typeof window.icTrack === 'function' ? window.icTrack : function () {};
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Vitrina con pestañas ── */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.vitrina [role=tab]'));
  function activar(tab, foco) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (foco) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activar(t); track('vitrina_pestana', { pestana: t.textContent.trim() }); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); activar(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  /* ── Visor de stories: tocar avanza ── */
  var visor = document.querySelector('[data-stories]');
  if (visor) {
    var orden = [5, 4, 3, 2, 1];
    var img = visor.querySelector('[data-story-img]');
    var barras = visor.querySelectorAll('.story-bars i');
    var items = document.querySelectorAll('.story-list li');
    var actual = 0;
    var mostrar = function (n) {
      actual = n;
      img.src = 'assets/img/servicios/sb-' + orden[n] + '.jpg';
      barras.forEach(function (b, i) { b.classList.toggle('done', i <= n); });
      items.forEach(function (li, i) { li.classList.toggle('is-on', i === n); });
    };
    orden.forEach(function (n) { var p = new Image(); p.src = 'assets/img/servicios/sb-' + n + '.jpg'; });
    visor.querySelector('.story-tap').addEventListener('click', function () { mostrar((actual + 1) % orden.length); });
    mostrar(0);
  }

  /* ── Reserva de turno en 3 pasos ── */
  var reserva = document.querySelector('[data-booking]');
  if (reserva) {
    var pasos = reserva.querySelectorAll('.bk-step');
    var paso = 0;
    var ir = function (n) { paso = n; pasos.forEach(function (p, i) { p.hidden = i !== n; }); };
    reserva.querySelectorAll('.bk-opts [role=radio]').forEach(function (b, _, todos) {
      b.addEventListener('click', function () {
        todos.forEach(function (o) { o.setAttribute('aria-checked', o === b); });
        var nombre = b.firstChild.textContent.trim();
        reserva.querySelector('[data-bk-resumen]').innerHTML = nombre + '<br>Jueves 17 · 10:30 h';
      });
    });
    reserva.querySelectorAll('[data-next]').forEach(function (b) { b.addEventListener('click', function () { ir(Math.min(paso + 1, 2)); }); });
    reserva.querySelector('[data-reset]').addEventListener('click', function () { ir(0); });

  }

  /* ── Notebook: la pantalla arranca inclinada hacia atrás y se endereza al bajar ── */
  var laptop = document.querySelector('[data-laptop]');
  if (laptop && !reduce && 'IntersectionObserver' in window) {
    var tapa = laptop.querySelector('.laptop-lid');
    var abrir = function () {
      var r = laptop.getBoundingClientRect();
      var vh = window.innerHeight;
      /* 0 cuando la notebook asoma abajo, 1 cuando su parte de arriba llega al 25 % de la pantalla */
      var p = Math.min(Math.max((vh - r.top) / (vh * 0.75), 0), 1);
      tapa.style.setProperty('--lid', (68 * (1 - p)).toFixed(2) + 'deg');
    };
    var mirando = false;
    abrir();
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting && !mirando) { mirando = true; window.addEventListener('scroll', abrir, { passive: true }); abrir(); }
      else if (!e[0].isIntersecting && mirando) { mirando = false; window.removeEventListener('scroll', abrir); }
    }, { rootMargin: '200px 0px' }).observe(laptop);
  }

  /* ── Números que cuentan hacia arriba ── */
  var nums = document.querySelectorAll('[data-count]');
  var contar = function (el) {
    var fin = +el.dataset.count, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduce) { el.textContent = pre + fin + suf; return; }
    var t0 = null, dur = 1400;
    var paso = function (t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / dur, 1);
      var v = Math.round(fin * (1 - Math.pow(1 - k, 3)));
      el.textContent = (k === 1 ? pre : '') + v + suf;
      if (k < 1) requestAnimationFrame(paso);
    };
    el.textContent = '0' + suf;
    requestAnimationFrame(paso);
  };
  if (nums.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { contar(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function (n) { io.observe(n); });
  }

  /* ── WhatsApp que saluda a los 3 segundos ── */
  var wa = document.querySelector('[data-wa]');
  if (wa) {
    var burbuja = wa.querySelector('.wa-bubble');
    var punto = wa.querySelector('.wa-dot');
    var visto = false;
    try { visto = sessionStorage.getItem('ic_wa_saludo') === '1'; } catch (e) {}
    if (!visto) {
      /* En celular espera a que la persona baje del hero, para no tapar los botones */
      var celular = window.matchMedia('(max-width: 600px)').matches;
      var listo = !celular, tiempo = false, mostrado = false;
      var saludar = function () {
        if (mostrado || !listo || !tiempo || document.querySelector('.diag[open]')) return;
        mostrado = true; burbuja.hidden = false; punto.hidden = false;
        track('whatsapp_saludo_visto');
      };
      setTimeout(function () { tiempo = true; saludar(); }, 3000);
      if (celular) {
        var alBajar = function () {
          if (window.scrollY > window.innerHeight * 0.9) { listo = true; window.removeEventListener('scroll', alBajar); saludar(); }
        };
        window.addEventListener('scroll', alBajar, { passive: true });
      }
    }
    var cerrar = function () {
      burbuja.hidden = true; punto.hidden = true;
      try { sessionStorage.setItem('ic_wa_saludo', '1'); } catch (e) {}
    };
    wa.querySelector('.wa-close').addEventListener('click', cerrar);
    wa.querySelector('.wa-btn').addEventListener('click', cerrar);
    /* En el pie ya están WhatsApp y el mail: el saludo se esconde para no taparlos */
    var pie = document.querySelector('footer');
    if (pie && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        wa.classList.toggle('en-pie', e[0].isIntersecting);
      }).observe(pie);
    }
  }

  /* ── Formulario de diagnóstico (Formspree) ── */
  var dlg = document.getElementById('diag');
  var form = document.getElementById('diag-form');
  var comentario = form && form.querySelector('textarea[name="comentario"]');
  var contador = document.getElementById('diag-count');
  if (comentario && contador) {
    comentario.addEventListener('input', function () {
      contador.textContent = comentario.value.length + ' de 500';
    });
  }
  if (dlg && form) {
    var ok = dlg.querySelector('.diag-ok');
    var origenActual = '';
    document.querySelectorAll('[data-abrir-form]').forEach(function (b) {
      b.addEventListener('click', function () {
        origenActual = b.dataset.origen || 'boton';
        var interes = b.dataset.plan ? 'Plan ' + b.dataset.plan : (b.dataset.servicio || 'Diagnóstico de Instagram');
        form.interes.value = interes;
        form.origen.value = origenActual;
        form.hidden = false; ok.hidden = true;
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
        track('formulario_abierto', { origen: origenActual, interes: interes });
        if (b.dataset.plan) track('plan_elegido', { plan: b.dataset.plan });
        setTimeout(function () { form.nombre.focus(); }, 50);
      });
    });
    // Llegada desde otra página con index.html?origen=...#diagnostico: abre el formulario
    if (location.hash === '#diagnostico') {
      var hb = document.querySelector('[data-abrir-form][data-origen="header"]');
      if (hb) {
        var o = new URLSearchParams(location.search).get('origen');
        var prev = hb.dataset.origen;
        if (o) hb.dataset.origen = o.slice(0, 40);
        hb.click();
        hb.dataset.origen = prev;
      }
    }
    dlg.querySelectorAll('[data-cerrar]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = form.querySelector('.diag-err'), fail = form.querySelector('.diag-fail');
      err.hidden = true; fail.hidden = true;
      if (!form.nombre.value.trim() || !form.instagram_o_web.value.trim() || form.whatsapp.value.replace(/\D/g, '').length < 8) {
        err.hidden = false; return;
      }
      var btn = form.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = 'Enviando…';
      fetch('https://formspree.io/f/xdarwodb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      }).then(function (r) {
        if (!r.ok) throw new Error('error');
        track('generate_lead', { form: 'diagnostico', origen: form.origen.value, interes: form.interes.value });
        form.reset(); if (contador) contador.textContent = '0 de 500'; form.hidden = true; ok.hidden = false;
      }).catch(function () {
        fail.hidden = false;
      }).then(function () {
        btn.disabled = false; btn.textContent = 'Pedir mi diagnóstico';
      });
    });
  }

  /* ── Otros clics que sirven para entender qué funciona ── */
  document.querySelectorAll('[data-track]').forEach(function (a) {
    a.addEventListener('click', function () { track(a.dataset.track); });
  });
})();
