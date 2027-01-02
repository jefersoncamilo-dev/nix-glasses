// Configurações > Imagens do site: o lojista escolhe a foto da chamada (topo) e a de cada
// card de "Explore por estilo" do visual expedição. Para cada lugar: foto de um produto ou
// enviada do computador/celular, modo (óculos recortado no círculo ou foto cheia), zoom e
// posição, com a prévia igual à vitrine (usa a folha da vitrine e o imagens-site.js).
// Sem foto escolhida, a vitrine usa a automática. Salvo em loja_imagens_vitrine
// (PUT /api/admin/loja/imagens-vitrine; a foto enviada vai em POST .../imagens-vitrine/foto).
(function () {
  'use strict';
  var PADRAO = { url: '', modo: 'recorte', zoom: 100, x: 0, y: 0 };
  var URL_IMAGEM = /^\/imagens\/[0-9a-f]{32}$/;
  var estado = { loja: {}, lugares: null, imagens: {}, salvas: '{}', produtos: [] };

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  function garantirFolha() {
    if ($('folhaVitrineExpedicao')) return;
    var l = document.createElement('link');
    l.id = 'folhaVitrineExpedicao';
    l.rel = 'stylesheet';
    l.href = '/vitrine-expedicao.css';
    document.head.appendChild(l);
  }
  function fotosDe(p) {
    var fotos = Array.isArray(p.fotos) ? p.fotos.filter(function (f) { return typeof f === 'string' && f; }) : [];
    return fotos.length ? fotos : (p.imagem_url ? [p.imagem_url] : []);
  }
  function cfg(chave) { return Object.assign({}, PADRAO, estado.imagens[chave] || {}); }
  // Só vai para o servidor o que foge do padrão
  function paraSalvar() {
    var saida = {};
    Object.keys(estado.imagens).forEach(function (k) {
      var c = cfg(k);
      if (c.url || c.modo !== 'recorte' || c.zoom !== 100 || c.x || c.y) saida[k] = c;
    });
    return saida;
  }
  function alterado() { return JSON.stringify(paraSalvar()) !== estado.salvas; }
  // Lugares sem modo/zoom: a logo do topo e o fundo dos cards (só enviar ou voltar à padrão)
  var ESPECIAIS = [
    { chave: 'logo', nome: 'Logo do topo', dica: 'Use um PNG sem fundo, de preferência claro. Sem logo enviada, fica a padrão da loja (ou o nome escrito).' },
    { chave: 'fundo:estilos', nome: 'Fundo dos cards de estilo', dica: 'A foto fica desfocada e escurecida atrás de todos os cards, cada um num pedaço dela. Sem foto enviada, fica a selva padrão.' }
  ];
  function especial(chave) { return ESPECIAIS.filter(function (e) { return e.chave === chave; })[0]; }
  function todosLugares() { return estado.lugares ? [estado.lugares.hero].concat(estado.lugares.estilos) : []; }
  function lugar(chave) { return especial(chave) || todosLugares().filter(function (l) { return l.chave === chave; })[0]; }

  async function abrir() {
    var caixa = $('imagensSiteLista');
    if (!caixa || !window.NxImagens) return;
    garantirFolha();
    caixa.innerHTML = '<p class="text-sm text-gray-500">Carregando...</p>';
    try {
      var respostas = await Promise.all([fetchAdmin('/api/admin/loja'), fetch('/api/produtos')]);
      if (!respostas[0].ok || !respostas[1].ok) throw new Error('Não deu para carregar as imagens do site');
      estado.loja = await respostas[0].json();
      estado.produtos = await respostas[1].json();
      estado.imagens = JSON.parse(JSON.stringify(estado.loja.imagens_vitrine || {}));
      estado.salvas = JSON.stringify(paraSalvar());
      estado.lugares = NxImagens.lugares(Array.isArray(estado.produtos) ? estado.produtos : []);
      desenhar();
    } catch (err) {
      caixa.innerHTML = '<p class="text-sm text-red-600">' + esc(err.message) + '</p>';
    }
  }

  function desenhar() {
    var aviso = $('imagensSiteAviso');
    if (aviso) aviso.classList.toggle('hidden', estado.loja.visual === 'expedicao');
    var caixa = $('imagensSiteLista');
    var lugares = todosLugares();
    if (lugares.length < 2) {
      caixa.innerHTML = '<p class="text-sm text-gray-500">Cadastre produtos com foto para aparecerem os cards de estilo.</p>';
      return;
    }
    var primeiro = estado.lugares.estilos[0];
    var blocos = ESPECIAIS.map(function (e) {
      var previa = e.chave === 'logo'
        ? '<div style="background:#141412;height:72px;display:flex;align-items:center;padding:0 16px" data-previa-logo><img alt="" style="height:36px;width:auto;display:block"><span style="font-family:Marcellus,serif;color:#c9a35f;font-size:22px;letter-spacing:.04em;text-transform:uppercase" hidden></span></div>'
        : '<div class="nx-estilo nx-estilo--tom1" style="cursor:default"><span class="nx-estilo__foto" hidden></span><span class="nx-estilo__texto"><strong>' + esc(primeiro ? primeiro.nome : 'Estilo') + '</strong><small>Prévia do fundo</small></span></div>';
      return '<div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-col md:flex-row gap-4" data-lugar="' + esc(e.chave) + '">' +
        '<div class="visual-expedicao visual-expedicao-previa shrink-0 self-start rounded-lg overflow-hidden" style="width:100%;max-width:340px" data-previa>' + previa + '</div>' +
        '<div class="flex-1 min-w-0 space-y-3">' +
          '<div class="flex flex-wrap items-center gap-2"><h5 class="text-sm font-semibold text-gray-900">' + esc(e.nome) + '</h5><span class="text-xs px-2 py-0.5 rounded-full" data-selo></span></div>' +
          '<p class="text-xs text-gray-500">' + esc(e.dica) + '</p>' +
          '<div class="flex flex-wrap gap-2">' +
            '<label class="bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer">Enviar imagem<input type="file" accept="image/jpeg,image/png,image/webp" class="hidden" data-acao="enviar"></label>' +
            '<button type="button" data-acao="automatica" class="text-sm text-gray-600 hover:text-gray-900 underline px-1">Voltar para a padrão</button>' +
          '</div></div></div>';
    }).join('');
    caixa.innerHTML = blocos + lugares.map(function (l, i) {
      var hero = l.chave === 'hero';
      var previa = hero
        ? '<section class="nx-hero" style="min-height:360px"><div class="nx-hero__foto" hidden></div><div class="nx-hero__body"><h1>Descubra a expedição ' + esc(String(estado.loja.marca || 'NIX').toUpperCase()) + '</h1><p>' + esc(String(estado.loja.descricao || '').replace(/\s*Escolha os modelos e prove em casa\.?\s*$/i, '')) + '</p></div></section>'
        : '<div class="nx-estilo nx-estilo--tom' + ((i - 1) % 4) + '" style="cursor:default"><span class="nx-estilo__foto" hidden></span><span class="nx-estilo__texto"><strong>' + esc(l.nome) + '</strong><small>' + esc((l.sub ? l.sub + ' · ' : '') + l.modelos + (l.modelos === 1 ? ' modelo' : ' modelos')) + '</small></span></div>';
      return '<div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-col md:flex-row gap-4" data-lugar="' + esc(l.chave) + '">' +
        '<div class="visual-expedicao visual-expedicao-previa shrink-0 self-start rounded-lg overflow-hidden" style="width:100%;max-width:340px" data-previa>' + previa + '</div>' +
        '<div class="flex-1 min-w-0 space-y-3">' +
          '<div class="flex flex-wrap items-center gap-2"><h5 class="text-sm font-semibold text-gray-900">' + esc(l.nome) + '</h5><span class="text-xs px-2 py-0.5 rounded-full" data-selo></span></div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" data-acao="escolher" class="bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-1.5 rounded-lg text-sm font-medium">Escolher foto de produto</button>' +
            '<label class="bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer">Enviar foto<input type="file" accept="image/jpeg,image/png,image/webp" class="hidden" data-acao="enviar"></label>' +
            '<button type="button" data-acao="automatica" class="text-sm text-gray-600 hover:text-gray-900 underline px-1">Voltar para a automática</button>' +
          '</div>' +
          '<div class="inline-flex flex-wrap rounded-lg bg-gray-100 p-1" role="group" aria-label="Como a foto aparece">' +
            '<button type="button" data-modo="recorte" class="px-3 py-1 rounded-md text-sm font-medium">Óculos recortado</button>' +
            '<button type="button" data-modo="solta" class="px-3 py-1 rounded-md text-sm font-medium">Imagem sem fundo (PNG)</button>' +
            '<button type="button" data-modo="cheia" class="px-3 py-1 rounded-md text-sm font-medium">Foto cheia</button>' +
          '</div>' +
          '<p class="text-xs text-gray-500" data-dica-modo></p>' +
          controle('zoom', 'Zoom', 50, 300, 5, '%') +
          controle('x', 'Esquerda / direita', -50, 50, 1, '') +
          controle('y', 'Cima / baixo', -50, 50, 1, '') +
          '<button type="button" data-acao="centralizar" class="text-sm text-gray-600 hover:text-gray-900 underline">Zoom e posição do começo</button>' +
        '</div></div>';
    }).join('');
    ESPECIAIS.concat(lugares).forEach(function (l) { atualizarLugar(l.chave); });
    atualizarBotoes();
  }
  function controle(campo, rotulo, min, max, passo, sufixo) {
    return '<label class="flex items-center gap-3 text-sm text-gray-700"><span class="w-36 shrink-0">' + rotulo + '</span>' +
      '<input type="range" min="' + min + '" max="' + max + '" step="' + passo + '" data-campo="' + campo + '" class="flex-1 accent-orange-500">' +
      '<span class="w-12 text-right tabular-nums" data-valor="' + campo + '" data-sufixo="' + sufixo + '"></span></label>';
  }

  function caixaDoLugar(chave) {
    var caixas = document.querySelectorAll('#imagensSiteLista [data-lugar]');
    for (var i = 0; i < caixas.length; i++) if (caixas[i].dataset.lugar === chave) return caixas[i];
    return null;
  }
  function atualizarLugar(chave) {
    var caixa = caixaDoLugar(chave);
    var l = lugar(chave);
    if (!caixa || !l) return;
    var c = cfg(chave);
    if (especial(chave)) return atualizarEspecial(caixa, chave, c);
    var card = caixa.querySelector(chave === 'hero' ? '.nx-hero' : '.nx-estilo');
    var foto = caixa.querySelector(chave === 'hero' ? '.nx-hero__foto' : '.nx-estilo__foto');
    NxImagens.aplicar(card, foto, l.foto, c);
    var selo = caixa.querySelector('[data-selo]');
    selo.textContent = c.url ? 'Foto escolhida' : 'Foto automática';
    selo.className = 'text-xs px-2 py-0.5 rounded-full ' + (c.url ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-600');
    caixa.querySelector('[data-acao="automatica"]').classList.toggle('hidden', !c.url);
    caixa.querySelectorAll('[data-modo]').forEach(function (b) {
      var ativo = b.dataset.modo === c.modo;
      b.classList.toggle('bg-white', ativo);
      b.classList.toggle('shadow', ativo);
      b.classList.toggle('text-gray-900', ativo);
      b.classList.toggle('text-gray-600', !ativo);
      b.setAttribute('aria-pressed', String(ativo));
    });
    caixa.querySelector('[data-dica-modo]').textContent = c.modo === 'cheia'
      ? 'A foto ocupa o espaço todo, com uma sombra atrás do texto. Boa para foto com pessoa ou ambiente.'
      : c.modo === 'solta'
        ? 'A imagem entra do jeito que veio, sem tirar fundo. Boa para um PNG já recortado (personagem, arte).'
        : 'O fundo branco da foto some e o óculos fica inteiro. Boa para foto de produto.';
    ['zoom', 'x', 'y'].forEach(function (campo) {
      var r = caixa.querySelector('[data-campo="' + campo + '"]');
      r.value = c[campo];
      var v = caixa.querySelector('[data-valor="' + campo + '"]');
      v.textContent = c[campo] + v.dataset.sufixo;
    });
  }
  function atualizarEspecial(caixa, chave, c) {
    var selo = caixa.querySelector('[data-selo]');
    selo.textContent = c.url ? 'Imagem enviada' : 'Padrão';
    selo.className = 'text-xs px-2 py-0.5 rounded-full ' + (c.url ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-600');
    caixa.querySelector('[data-acao="automatica"]').classList.toggle('hidden', !c.url);
    if (chave === 'logo') {
      var img = caixa.querySelector('[data-previa-logo] img');
      var nome = caixa.querySelector('[data-previa-logo] span');
      var url = c.url || estado.loja.logo_topo || '';
      img.hidden = !url;
      nome.hidden = !!url;
      nome.textContent = estado.loja.nome || '';
      if (url) img.src = url;
      return;
    }
    var previa = caixa.querySelector('[data-previa]');
    NxImagens.fundo($('imagensSiteLista'), c);
    var primeiro = estado.lugares.estilos[0];
    var card = previa.querySelector('.nx-estilo');
    NxImagens.aplicar(card, card.querySelector('.nx-estilo__foto'), primeiro ? primeiro.foto : '', cfg(primeiro ? primeiro.chave : ''));
  }

  function mudar(chave, campos) {
    estado.imagens[chave] = Object.assign(cfg(chave), campos);
    atualizarLugar(chave);
    atualizarBotoes();
  }
  function atualizarBotoes() {
    var mudou = alterado();
    var salvar = $('btnSalvarImagensSite');
    if (salvar) salvar.disabled = !mudou;
    var desfazer = $('btnDesfazerImagensSite');
    if (desfazer) desfazer.classList.toggle('hidden', !mudou);
  }

  // ---------- Escolher foto de um produto ----------
  function abrirEscolha(chave) {
    var l = lugar(chave);
    if (!l) return;
    var modal = $('modalEscolherImagemSite');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalEscolherImagemSite';
      modal.className = 'fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4';
      modal.innerHTML = '<div class="bg-white w-full sm:max-w-3xl max-h-[90vh] rounded-t-xl sm:rounded-xl flex flex-col">' +
        '<div class="flex items-center justify-between gap-3 p-4 border-b border-gray-200"><h4 class="text-base font-semibold text-gray-900" data-titulo></h4>' +
        '<button type="button" data-fechar class="text-gray-500 hover:text-gray-900 text-2xl leading-none" aria-label="Fechar">&times;</button></div>' +
        '<div class="px-4 pt-3"><label class="inline-flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" data-todos class="accent-orange-500"> Mostrar fotos de todos os produtos</label></div>' +
        '<div class="p-4 overflow-y-auto min-h-0 flex-1"><div class="grid grid-cols-3 sm:grid-cols-5 gap-2" data-fotos></div></div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal || ev.target.closest('[data-fechar]')) modal.classList.add('hidden');
        var b = ev.target.closest('[data-url]');
        if (b) {
          mudar(modal.dataset.chave, { url: b.dataset.url });
          modal.classList.add('hidden');
        }
      });
      modal.querySelector('[data-todos]').addEventListener('change', function () { preencherEscolha(modal); });
    }
    modal.dataset.chave = chave;
    modal.querySelector('[data-titulo]').textContent = 'Escolher foto: ' + l.nome;
    modal.querySelector('[data-todos]').checked = false;
    preencherEscolha(modal);
    modal.classList.remove('hidden');
  }
  function preencherEscolha(modal) {
    var l = lugar(modal.dataset.chave);
    var todos = modal.querySelector('[data-todos]').checked;
    var lista = todos ? estado.produtos : l.itens;
    var vistos = {};
    var atual = cfg(l.chave).url;
    var html = [];
    lista.forEach(function (p) {
      fotosDe(p).forEach(function (url) {
        if (!URL_IMAGEM.test(url) || vistos[url]) return;
        vistos[url] = true;
        html.push('<button type="button" data-url="' + esc(url) + '" title="' + esc(p.nome || '') + '" class="h-24 sm:h-28 w-full rounded-lg border-2 ' + (url === atual ? 'border-orange-500' : 'border-gray-200 hover:border-orange-300') + ' bg-gray-50 overflow-hidden"><img src="' + esc(url) + '" alt="' + esc(p.nome || '') + '" loading="lazy" class="w-full h-full object-contain"></button>');
      });
    });
    modal.querySelector('[data-fotos]').innerHTML = html.join('') || '<p class="col-span-full text-sm text-gray-500">Nenhuma foto de produto aqui.</p>';
  }

  async function enviar(chave, arquivo) {
    var fd = new FormData();
    fd.append('chave', chave);
    fd.append('foto1', arquivo);
    try {
      var res = await fetchAdmin('/api/admin/loja/imagens-vitrine/foto', { method: 'POST', body: fd });
      var dados = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(dados.error || 'Erro ao enviar a imagem');
      // A foto enviada já fica salva no lugar; o resto que ainda não foi salvo continua
      var salvas = JSON.parse(estado.salvas);
      salvas[chave] = dados.imagens[chave];
      estado.salvas = JSON.stringify(salvas);
      mudar(chave, { url: dados.url });
      mostrarToast('Foto enviada. Ajuste o zoom e a posição, se precisar.');
    } catch (err) {
      mostrarToast(err.message, 'error');
    }
  }

  async function salvar() {
    try {
      var res = await fetchAdmin('/api/admin/loja/imagens-vitrine', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagens: paraSalvar() })
      });
      var dados = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(dados.error || 'Erro ao salvar as imagens do site');
      estado.imagens = JSON.parse(JSON.stringify(dados.imagens || {}));
      estado.salvas = JSON.stringify(paraSalvar());
      atualizarBotoes();
      mostrarToast('Imagens do site salvas!');
    } catch (err) {
      mostrarToast(err.message, 'error');
    }
  }

  document.addEventListener('click', function (ev) {
    if (ev.target.closest('#btnSalvarImagensSite')) return salvar();
    if (ev.target.closest('#btnDesfazerImagensSite')) {
      estado.imagens = JSON.parse(estado.salvas);
      return desenhar();
    }
    var caixa = ev.target.closest('#imagensSiteLista [data-lugar]');
    if (!caixa) return;
    var chave = caixa.dataset.lugar;
    var modo = ev.target.closest('[data-modo]');
    if (modo) return mudar(chave, { modo: modo.dataset.modo });
    var acao = ev.target.closest('[data-acao]');
    if (!acao) return;
    if (acao.dataset.acao === 'escolher') abrirEscolha(chave);
    else if (acao.dataset.acao === 'automatica') mudar(chave, { url: '' });
    else if (acao.dataset.acao === 'centralizar') mudar(chave, { zoom: 100, x: 0, y: 0 });
  });
  document.addEventListener('input', function (ev) {
    var r = ev.target.closest('#imagensSiteLista [data-campo]');
    if (!r) return;
    var o = {};
    o[r.dataset.campo] = Number(r.value);
    mudar(r.closest('[data-lugar]').dataset.lugar, o);
  });
  document.addEventListener('change', function (ev) {
    var f = ev.target.closest('#imagensSiteLista [data-acao="enviar"]');
    if (!f || !f.files || !f.files[0]) return;
    enviar(f.closest('[data-lugar]').dataset.lugar, f.files[0]);
    f.value = '';
  });

  window.abrirImagensSite = abrir;
})();
