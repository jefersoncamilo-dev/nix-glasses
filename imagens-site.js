// Imagens do site do visual "expedição" (a foto da chamada e as dos cards de "Explore por
// estilo"). Usado igual pela vitrine (vitrine-expedicao.js) e pelo painel (Configurações >
// Imagens do site, para a prévia ficar igual à vitrine):
//   NxImagens.lugares(produtos, fotosDe): os lugares com foto (chave, nome, filtro, itens)
//     e a foto automática de cada um.
//   NxImagens.aplicar(card, caixa, fotoAutomatica, config): põe a foto no lugar, com o modo
//     (recorte no círculo ou cheia), o zoom e a posição salvos em loja_imagens_vitrine.
//   NxImagens.recortar(url): tira o fundo branco da foto (vira transparente) e corta a sobra
//     em volta do óculos, para ele aparecer grande e inteiro sobre qualquer fundo (a foto
//     original não muda).
//   NxImagens.fundo(elemento, config): põe a foto de fundo dos cards (ou a selva padrão).
(function (global) {
  'use strict';

  // Nos cards de gênero vale só quem é daquele gênero (unissex só se não houver), com os
  // formatos que mais lembram o estilo primeiro; depois pronta-entrega primeiro.
  var PREFERIDOS = {
    FEMININO: ['GATINHO', 'REDONDO', 'GEOMETRICO', 'QUADRADO'],
    MASCULINO: ['QUADRADO', 'ESPORTIVO', 'AVIADOR']
  };
  function normal(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function chaveFormato(f) { return normal(f).toUpperCase().trim(); }
  function capitalizar(s) { return String(s || '').toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); }
  function fotosPadrao(p) {
    var fotos = Array.isArray(p.fotos) ? p.fotos.filter(function (f) { return typeof f === 'string' && f; }) : [];
    return fotos.length ? fotos : (p.imagem_url ? [p.imagem_url] : []);
  }
  function chaveModelo(p) { return p.grade || p.codigo_modelo || p.nome_curto || p.id; }
  function contarModelos(lista) {
    var grupos = {};
    lista.forEach(function (p) { grupos[p.codigo_modelo || p.nome_curto || p.nome || p.id] = true; });
    return Object.keys(grupos).length;
  }

  function lugares(lista, fotosDe) {
    fotosDe = fotosDe || fotosPadrao;
    lista = (lista || []).filter(function (p) { return p && p.status !== 'ARQUIVADO'; });
    var usados = {};
    function fotoDe(itens, genero) {
      var comFoto = itens.filter(function (p) { return fotosDe(p).length; });
      if (genero) {
        var soDele = comFoto.filter(function (p) { return p.genero === genero; });
        if (soDele.length) comFoto = soDele;
      }
      var pref = PREFERIDOS[genero] || [];
      var nota = function (p) {
        var i = pref.indexOf(chaveFormato(p.formato));
        return (i < 0 ? pref.length : i) * 2 + (p.disponibilidade === 'PRONTA_ENTREGA' ? 0 : 1);
      };
      comFoto = comFoto.map(function (p, i) { return { p: p, i: i }; })
        .sort(function (a, b) { return nota(a.p) - nota(b.p) || a.i - b.i; })
        .map(function (x) { return x.p; });
      var p = comFoto.filter(function (x) { return !usados[chaveModelo(x)]; })[0] || comFoto[0];
      if (!p) return '';
      usados[chaveModelo(p)] = true;
      return fotosDe(p)[0];
    }

    var estilos = [];
    var temGenero = lista.some(function (p) { return p.genero === 'MASCULINO' || p.genero === 'FEMININO'; });
    if (temGenero) {
      [['FEMININO', 'Estilo feminino'], ['MASCULINO', 'Estilo masculino']].forEach(function (g) {
        var itens = lista.filter(function (p) { return p.genero === g[0] || p.genero === 'UNISSEX'; });
        if (itens.length) estilos.push({ chave: 'genero:' + g[0], grupo: 'genero', tipo: 'genero', valor: g[0], nome: g[1], itens: itens });
      });
    }
    var formatos = {};
    lista.forEach(function (p) { if (p.formato) (formatos[p.formato] = formatos[p.formato] || []).push(p); });
    Object.keys(formatos).sort(function (a, b) { return formatos[b].length - formatos[a].length; }).forEach(function (f) {
      estilos.push({ chave: 'formato:' + f, grupo: 'formato', tipo: 'formato', valor: f, nome: capitalizar(f), itens: formatos[f] });
    });
    var polarizados = lista.filter(function (p) { return /polarizad/.test(normal([p.tipo, p.material, p.nome].join(' ')).toLowerCase()); });
    if (polarizados.length) estilos.push({ chave: 'busca:polarizado', grupo: 'polarizados', tipo: 'busca', valor: 'polarizado', nome: 'Linha polarizada', sub: 'Proteção UV400 e polarizados', itens: polarizados });
    estilos.forEach(function (e) {
      e.modelos = contarModelos(e.itens);
      e.foto = fotoDe(e.itens, e.tipo === 'genero' ? e.valor : '');
    });
    // Chamada: um polarizado de preferência (outro modelo, se der)
    var preferidos = polarizados.length ? polarizados : lista;
    var hero = { chave: 'hero', nome: 'Foto da chamada (topo)', itens: lista, foto: fotoDe(preferidos) };
    return { hero: hero, estilos: estilos, polarizados: polarizados.length > 0 };
  }

  // ---------- Recorte do fundo branco ----------
  var cache = {};
  function cortar(im) {
    var W = im.naturalWidth, H = im.naturalHeight;
    if (!W || !H) return '';
    var k = Math.min(1, 400 / Math.max(W, H));
    var w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.drawImage(im, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data;
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (d[i + 3] > 24 && Math.min(d[i], d[i + 1], d[i + 2]) < 226) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return '';
    var m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
    x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    var sx = x0 / k, sy = y0 / k, sw = (x1 - x0 + 1) / k, sh = (y1 - y0 + 1) / k;
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 0.9 * w * h) { sx = 0; sy = 0; sw = W; sh = H; }
    var esc = Math.min(1, 700 / Math.max(sw, sh));
    var o = document.createElement('canvas');
    o.width = Math.max(1, Math.round(sw * esc)); o.height = Math.max(1, Math.round(sh * esc));
    var og = o.getContext('2d');
    og.drawImage(im, sx, sy, sw, sh, 0, 0, o.width, o.height);
    // O fundo branco (o claro ligado à borda da foto) vira transparente; o cinza claro dele
    // vira uma sombra suave. O branco de dentro do óculos (reflexo na lente) fica.
    var dados = og.getImageData(0, 0, o.width, o.height);
    var px = dados.data, L = o.width, A = o.height, n = L * A;
    var fundoMask = new Uint8Array(n), fila = new Int32Array(n), ini = 0, fim = 0;
    var claroDe = function (q) { var j = q * 4; return px[j + 3] < 24 ? 255 : Math.min(px[j], px[j + 1], px[j + 2]); };
    var entrar = function (q) { if (!fundoMask[q] && claroDe(q) >= 200) { fundoMask[q] = 1; fila[fim++] = q; } };
    for (var bx = 0; bx < L; bx++) { entrar(bx); entrar((A - 1) * L + bx); }
    for (var by = 0; by < A; by++) { entrar(by * L); entrar(by * L + L - 1); }
    while (ini < fim) {
      var q = fila[ini++], qx = q % L;
      if (qx > 0) entrar(q - 1);
      if (qx < L - 1) entrar(q + 1);
      if (q >= L) entrar(q - L);
      if (q < n - L) entrar(q + L);
    }
    // Buracos fechados de fundo (entre a haste e a frente, por exemplo): regiões claras que
    // não tocam a borda mas têm branco puro de fundo e tamanho razoável
    var visto = new Uint8Array(n), regiao = new Int32Array(n);
    for (var sq = 0; sq < n; sq++) {
      if (fundoMask[sq] || visto[sq] || claroDe(sq) < 250) continue;
      var t = 0, ri = 0;
      regiao[t++] = sq; visto[sq] = 1;
      while (ri < t) {
        var r = regiao[ri++], rx = r % L;
        var viz = [rx > 0 ? r - 1 : -1, rx < L - 1 ? r + 1 : -1, r >= L ? r - L : -1, r < n - L ? r + L : -1];
        for (var v = 0; v < 4; v++) {
          var w2 = viz[v];
          if (w2 >= 0 && !visto[w2] && !fundoMask[w2] && claroDe(w2) >= 200) { visto[w2] = 1; regiao[t++] = w2; }
        }
      }
      if (t > n * 0.0015) for (var rr = 0; rr < t; rr++) fundoMask[regiao[rr]] = 1;
    }
    for (var q2 = 0; q2 < n; q2++) {
      var j = q2 * 4, claro = claroDe(q2);
      if (fundoMask[q2]) {
        px[j + 3] = Math.round(Math.max(0, Math.min(1, (255 - claro) / 55)) * 0.45 * 255);
        px[j] = px[j + 1] = px[j + 2] = 0;
      } else if (claro > 150) {
        var qx2 = q2 % L;
        var borda = (qx2 > 0 && fundoMask[q2 - 1]) || (qx2 < L - 1 && fundoMask[q2 + 1]) || (q2 >= L && fundoMask[q2 - L]) || (q2 < n - L && fundoMask[q2 + L]);
        if (borda) px[j + 3] = Math.round(px[j + 3] * Math.max(0.25, (255 - claro) / 105));
      }
    }
    og.putImageData(dados, 0, 0);
    return o.toDataURL('image/png');
  }
  function recortar(url) {
    if (!url) return Promise.resolve('');
    if (!cache[url]) {
      cache[url] = new Promise(function (ok) {
        var im = new Image();
        im.onload = function () {
          var src = '';
          try { src = cortar(im); } catch (e) { src = ''; }
          ok(src || url);
        };
        im.onerror = function () { ok(url); };
        im.src = url;
      });
    }
    return cache[url];
  }

  // ---------- Pôr a foto no lugar ----------
  function aplicar(card, caixa, auto, cfg) {
    cfg = cfg || {};
    var url = cfg.url || auto || '';
    var cheia = cfg.modo === 'cheia' && !!url;
    var solta = cfg.modo === 'solta' && !!url;
    card.classList.toggle('nx-foto-cheia', cheia);
    card.classList.toggle('nx-foto-solta', solta);
    var token = {};
    caixa._nxToken = token;
    if (!url) { caixa.hidden = true; caixa.innerHTML = ''; return; }
    var img = caixa.querySelector('img');
    if (!img) {
      img = document.createElement('img');
      img.alt = '';
      caixa.appendChild(img);
    }
    // Recorte: o óculos anda dentro do espaço dele. Cheia: a foto continua cobrindo tudo,
    // então a posição escolhe o pedaço da foto que aparece (e o zoom não fica abaixo de 100%).
    var zoom = (cfg.zoom || 100) / 100;
    var x = cfg.x || 0, y = cfg.y || 0;
    if (cheia) {
      var ponto = (50 - x) + '% ' + (50 - y) + '%';
      img.style.objectPosition = ponto;
      img.style.transformOrigin = ponto;
      img.style.setProperty('--nx-zoom', String(Math.max(1, zoom)));
      img.style.setProperty('--nx-x', '0%');
      img.style.setProperty('--nx-y', '0%');
    } else {
      img.style.objectPosition = '';
      img.style.transformOrigin = '';
      img.style.setProperty('--nx-zoom', String(zoom));
      img.style.setProperty('--nx-x', x + '%');
      img.style.setProperty('--nx-y', y + '%');
    }
    img.onerror = function () {
      if (caixa._nxToken !== token) return;
      if (cfg.url && auto && cfg.url !== auto) aplicar(card, caixa, auto, {});
      else caixa.hidden = true;
    };
    (cheia || solta ? Promise.resolve(url) : recortar(url)).then(function (src) {
      if (caixa._nxToken !== token) return;
      img.src = src;
      caixa.hidden = false;
    });
  }

  // Fundo dos cards de estilo: a foto escolhida no painel ou a selva padrão (no CSS)
  function fundo(el, cfg) {
    var url = cfg && cfg.url;
    if (url && /^\/imagens\/[0-9a-f]{32}$/.test(url)) el.style.setProperty('--nx-fundo-estilos', 'url("' + url + '")');
    else el.style.removeProperty('--nx-fundo-estilos');
  }

  global.NxImagens = { lugares: lugares, aplicar: aplicar, recortar: recortar, fundo: fundo, capitalizar: capitalizar };
})(window);
