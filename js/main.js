(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Ano no rodapé
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();

  // Se a foto do topo não carregar, mostra o espaço reservado no lugar
  var heroImg = document.querySelector('.hero__img');
  if (heroImg) {
    var noImg = function () { heroImg.parentNode.classList.add('no-img'); };
    if (heroImg.complete && !heroImg.naturalWidth) noImg();
    heroImg.addEventListener('error', noImg);
  }

  // ---------- Animações de entrada ----------
  var motion = !reduce && 'IntersectionObserver' in window;

  // Títulos: quebra em palavras (mantendo o <em> roxo) para subirem uma a uma
  function splitWords(el) {
    var n = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var w = document.createElement('span'); w.className = 'w';
            var inner = document.createElement('span'); inner.textContent = part;
            inner.style.setProperty('--wd', (n++ * 70) + 'ms');
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) { walk(child); }
      });
    })(el);
  }
  if (motion) {
    document.querySelectorAll('.h2.reveal').forEach(function (h) {
      splitWords(h); h.setAttribute('data-anim', 'words');
    });
  }

  // Tipo de movimento por bloco + escalonamento dentro de cada grupo
  var groups = [
    ['.why', 'pop'],
    ['#visita .card', 'alt'],
    ['.incl li', 'zoom'],
    ['.step', 'up'],
    ['.quote', 'up'],
    ['.price', 'flip'],
    ['.reel', 'rise']
  ];
  groups.forEach(function (g) {
    document.querySelectorAll(g[0]).forEach(function (el, i) {
      var anim = g[1] === 'alt' ? (i % 2 ? 'right' : 'left') : g[1];
      el.setAttribute('data-anim', anim);
      el.style.setProperty('--d', (i * 110) + 'ms');
      if (anim === 'rise') el.style.setProperty('--rot', ['-4deg', '0deg', '4deg'][i % 3]);
    });
  });
  // Reels: o grupo todo já tem .reveal; cada vídeo entra separado
  document.querySelectorAll('.reel').forEach(function (r) { r.classList.add('reveal'); });
  var reelsBox = document.querySelector('.reels.reveal');
  if (reelsBox) reelsBox.classList.remove('reveal');

  var reveals = document.querySelectorAll('.reveal');
  if (!motion) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  // Seções "chegando": ao entrar na tela, a seção sobe de um tamanho um pouco menor,
  // com cantos arredondados, e se abre até ocupar a largura toda.
  if (motion) {
    var secs = Array.prototype.slice.call(document.querySelectorAll('main .sec, .final'));
    var ticking = false;
    var ease = function (t) { return 1 - Math.pow(1 - t, 3); };
    var update = function () {
      ticking = false;
      var vh = window.innerHeight;
      secs.forEach(function (s) {
        var top = s.getBoundingClientRect().top;
        var p = Math.min(Math.max((vh - top) / (vh * 0.6), 0), 1);
        if (p >= 1) {
          if (s._done) return;
          s.style.transform = ''; s.style.borderRadius = ''; s._done = true;
          return;
        }
        s._done = false;
        var e = ease(p);
        var r = Math.round(44 * (1 - e));
        s.style.transform = 'scale(' + (0.9 + 0.1 * e).toFixed(4) + ')';
        s.style.borderRadius = r + 'px ' + r + 'px 0 0';
      });
    };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  // Reels: rodam sozinhos (sem som, em loop) quando aparecem na tela.
  // Decisão do cliente: rodam SEMPRE, mesmo com "reduzir movimento" ligado no sistema
  // (são vídeos curtos, mudos e é a principal prova de autoridade da página).
  // Se o navegador bloquear o autoplay (ex.: iPhone em modo economia de bateria),
  // aparece "Toque para assistir" e o toque inicia o vídeo.
  var ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
  var ICON_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8Z"/></svg>';
  var videos = document.querySelectorAll('.reel video');
  var reelBtns = [];

  function tryPlay(v) {
    v.muted = v.muted; // garante o estado mudo antes do play
    var p = v.play();
    if (p && p.then) {
      p.then(function () { v.parentNode.classList.remove('is-blocked'); })
       .catch(function () { if (!v.parentNode.classList.contains('is-missing')) v.parentNode.classList.add('is-blocked'); });
    }
  }
  function setSound(btn, on) {
    var v = btn._video;
    v.muted = !on;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Desligar o som do vídeo' : 'Ligar o som do vídeo');
    btn.querySelector('.reel__ico').innerHTML = on ? ICON_ON : ICON_OFF;
  }

  videos.forEach(function (v) {
    v.muted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.addEventListener('error', function () { v.parentNode.classList.add('is-missing'); });
    v.addEventListener('loadeddata', function () { v.parentNode.classList.remove('is-missing'); });
    v.addEventListener('playing', function () { v.parentNode.classList.remove('is-blocked'); });

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'reel__btn';
    btn.innerHTML = '<span class="reel__play">' + ICON_PLAY + '<b>Toque para assistir</b></span><span class="reel__hint">Toque para ouvir</span><span class="reel__ico"></span>';
    btn._video = v;
    v.parentNode.appendChild(btn);
    reelBtns.push(btn);
    setSound(btn, false);

    btn.addEventListener('click', function () {
      // Autoplay bloqueado: o primeiro toque só dá o play (ainda mudo)
      if (v.parentNode.classList.contains('is-blocked') || v.paused) {
        if (v.preload === 'none') { v.preload = 'auto'; }
        tryPlay(v);
        if (v.parentNode.classList.contains('is-blocked')) return;
      }
      var turnOn = v.muted;
      var box = btn.closest('.reels');
      if (box) box.classList.add('has-sound');
      reelBtns.forEach(function (o) { if (o !== btn) setSound(o, false); });
      setSound(btn, turnOn);
      if (turnOn) { v.currentTime = 0; tryPlay(v); }
    });
  });

  // Depois do primeiro toque na página, o navegador costuma liberar: tenta de novo os bloqueados
  var retryBlocked = function () {
    document.querySelectorAll('.reel.is-blocked video').forEach(function (v) { tryPlay(v); });
  };
  document.addEventListener('touchend', retryBlocked, { passive: true });
  document.addEventListener('click', retryBlocked);

  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
          tryPlay(v);
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.2 });
    videos.forEach(function (v) { vio.observe(v); });
  } else {
    videos.forEach(function (v) { v.preload = 'auto'; tryPlay(v); });
  }

  // Conversão do Google Ads: todo clique para o WhatsApp dispara o evento "whatsapp"
  // com a posição do botão (header, hero, investimento, final, flutuante...).
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[data-wa]');
    if (!a) return;
    var origem = a.getAttribute('data-wa');
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'whatsapp', origem: origem });
    // Google Analytics 4 (G-YTXEBVXDKT, carregado pelo GTM): evento "clique_whatsapp"
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('event', 'clique_whatsapp', { origem: origem, botao: (a.textContent || '').trim().slice(0, 60) || 'flutuante' });
    // Meta Pixel: evento personalizado para conversão personalizada (campanha de vendas)
    if (typeof window.fbq === 'function') window.fbq('trackCustom', 'CliqueWhatsApp', { origem: origem });
    // A conversão do Google Ads é configurada no GTM (GTM-NHKDL5KV), acionada por este evento.
  });
})();
