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

  // Na seção de valores o botão "Reservar minha data" fica grudado na tela (celular):
  // esconde o botão flutuante nesse trecho para não ficar um em cima do outro.
  var secPrecos = document.getElementById('investimento');
  if (secPrecos && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      document.documentElement.classList.toggle('em-precos', e[0].isIntersecting);
    }, { rootMargin: '0px 0px -40% 0px' }).observe(secPrecos);
  }

  // Botões de contato (data-wa): abrem o WhatsApp direto ou o formulário, conforme USAR_FORMULARIO.
  // O evento de LEAD QUALIFICADO só dispara no botão "Enviar para a Yasmim".
  var WA = '5511971934141';
  // CHAVE DO POP-UP: false = botões abrem o WhatsApp direto (o evento de lead dispara no clique).
  //                  true  = botões abrem o formulário (o evento dispara no "Enviar para a Yasmim").
  var USAR_FORMULARIO = false;
  var dlg = document.getElementById('form-agendar');
  var form = document.getElementById('form-agendar-form');
  var origemAtual = 'site';
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function br(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

  if (dlg && form && typeof dlg.showModal === 'function') {
    var f = form.elements;
    var erro = form.querySelector('.form__erro');

    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[data-wa]');
      if (!a) return;
      ev.preventDefault();
      // Botões fixos (menu e flutuante): antes do preço levam até o preço; dali para baixo abrem o formulário.
      var precos = document.getElementById('investimento');
      if (a.hasAttribute('data-auto') && precos && precos.getBoundingClientRect().top > window.innerHeight * 0.4) {
        precos.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      origemAtual = a.getAttribute('data-wa');
      if (!USAR_FORMULARIO) {
        // ===== LEAD (modo sem formulário): o clique no botão do WhatsApp é a conversão =====
        window.dataLayer.push({ event: 'lead_qualificado', origem: origemAtual });
        window.gtag('event', 'lead_qualificado', { origem: origemAtual });                                        // Google Analytics 4
        if (typeof window.fbq === 'function') window.fbq('trackCustom', 'LeadQualificado', { origem: origemAtual }); // Meta Pixel
        var url = /wa\.me/.test(a.href) ? a.href : 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Olá, Yasmim! Vim pelo site e quero agendar visitas.');
        var w = window.open(url, '_blank');
        if (w) { try { w.opener = null; } catch (e) {} } else setTimeout(function () { window.location.href = url; }, 300);
        return;
      }
      f.inicio.min = hojeISO();
      f.fim.min = f.inicio.value || hojeISO();
      erro.hidden = true;
      dlg.showModal();
      document.documentElement.style.overflow = 'hidden';
      // Funil: quantas pessoas abrem o formulário (não é conversão)
      window.gtag('event', 'abriu_formulario', { origem: origemAtual });                                        // Google Analytics 4
      if (typeof window.fbq === 'function') window.fbq('trackCustom', 'AbriuFormulario', { origem: origemAtual }); // Meta Pixel
    });

    dlg.addEventListener('close', function () { document.documentElement.style.overflow = ''; });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); }); // clique fora
    form.querySelector('[data-fechar]').addEventListener('click', function () { dlg.close(); });

    f.inicio.addEventListener('change', function () {
      f.fim.min = f.inicio.value || hojeISO();
      if (f.fim.value && f.fim.value < f.inicio.value) f.fim.value = f.inicio.value;
    });
    // "Outra cidade": abre o campo para a pessoa escrever qual
    var campoOutra = form.querySelector('.campo--outra');
    f.cidade.addEventListener('change', function () {
      var outra = f.cidade.value === 'Outra';
      campoOutra.hidden = !outra;
      if (outra) f.cidade_outra.focus(); else { f.cidade_outra.value = ''; campoOutra.classList.remove('is-erro'); }
    });
    var cidadeFinal = function () { return f.cidade.value === 'Outra' ? f.cidade_outra.value.trim() : f.cidade.value; };
    var gatos = f.gatos;
    form.querySelector('[data-menos]').addEventListener('click', function () { gatos.value = Math.max(1, (parseInt(gatos.value, 10) || 1) - 1); });
    form.querySelector('[data-mais]').addEventListener('click', function () { gatos.value = Math.min(30, (parseInt(gatos.value, 10) || 0) + 1); });
    var limpaErro = function (ev) {
      var c = ev.target.closest && ev.target.closest('.campo'); if (c) c.classList.remove('is-erro');
      if (!form.querySelector('.campo.is-erro')) erro.hidden = true;
    };
    form.addEventListener('input', limpaErro);
    form.addEventListener('change', limpaErro);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var faltando = [];
      [['inicio', 'a data de início (De)'], ['fim', 'a data final (Até)'], ['cidade', 'a cidade'], ['cidade_outra', 'qual é a cidade'], ['bairro', 'o bairro'], ['gatos', 'quantos gatos']].forEach(function (c) {
        if (c[0] === 'cidade_outra' && f.cidade.value !== 'Outra') return;
        var el = f[c[0]];
        var vazio = !String(el.value).trim() || (c[0] === 'gatos' && !(parseInt(el.value, 10) >= 1));
        el.closest('.campo').classList.toggle('is-erro', vazio);
        if (vazio) faltando.push(c[1]);
      });
      if (!faltando.length && f.fim.value < f.inicio.value) {
        f.fim.closest('.campo').classList.add('is-erro');
        erro.textContent = 'A data do "Até" precisa ser igual ou depois da data do "De".';
        erro.hidden = false; return;
      }
      if (faltando.length) {
        erro.textContent = 'Falta preencher: ' + faltando.join(', ') + '.';
        erro.hidden = false; return;
      }
      erro.hidden = true;

      var nGatos = parseInt(gatos.value, 10);
      var dias = Math.round((new Date(f.fim.value) - new Date(f.inicio.value)) / 864e5) + 1;
      var periodo = f.inicio.value === f.fim.value ? br(f.inicio.value) : br(f.inicio.value) + ' a ' + br(f.fim.value);
      var msg = 'Olá, Yasmim! Vim pelo site e quero agendar visitas. 🐾\n\n' +
        '📅 Datas: ' + periodo + ' (' + dias + (dias > 1 ? ' dias' : ' dia') + ')\n' +
        '📍 Local: ' + f.bairro.value.trim() + ', ' + cidadeFinal() + '\n' +
        '🐱 Gatos: ' + nGatos + '\n\n' +
        'Já vi os valores no site. Tem disponibilidade?';

      // ===== LEAD QUALIFICADO (único lugar do site que dispara) =====
      var dados = { origem: origemAtual, cidade: cidadeFinal(), cidade_atendida: f.cidade.value !== 'Outra', gatos: nGatos, dias: dias };
      window.dataLayer.push({ event: 'lead_qualificado', origem: dados.origem, cidade: dados.cidade, cidade_atendida: dados.cidade_atendida, gatos: nGatos, dias: dias });
      window.gtag('event', 'lead_qualificado', dados);                                       // Google Analytics 4
      if (typeof window.fbq === 'function') window.fbq('trackCustom', 'LeadQualificado', dados); // Meta Pixel

      var url = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
      var w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch (e) {} }
      if (!w) setTimeout(function () { window.location.href = url; }, 300); // se o navegador bloquear a nova aba
      dlg.close();
    });
  }
})();
