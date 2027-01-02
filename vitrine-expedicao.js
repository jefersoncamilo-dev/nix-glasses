// Visual "expedição" da vitrine (só quando o servidor marca <body class="visual-expedicao">,
// ver loja.js). Monta por cima da vitrine de sempre as partes do desenho "NIX Glasses:
// vitrine e maleta": faixa de pronta-entrega, chamada com a foto de um modelo, "Como
// funciona a maleta", os cards de estilo (feminino, masculino, cada formato e polarizados:
// um toque abre a coleção já filtrada), o título da coleção com a busca, o card "Não achou
// seu modelo?", e os textos da página do produto e da maleta. Não muda pedido, maleta,
// filtros nem rastreamento: usa as mesmas funções da vitrine (aplicarFiltroGenero,
// aplicarFiltroFormato, a busca, abrirComoFunciona...), que ficam no escopo global.
(function () {
  'use strict';
  if (!document.body || !document.body.classList.contains('visual-expedicao')) return;

  var LOJA = window.LOJA || {};
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var ICONE = {
    busca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    raio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    ideia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5A5.5 5.5 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/></svg>',
    maleta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    conversa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  };
  var nomeLoja = LOJA.nome || 'Nix Glasses';
  var marca = String(LOJA.marca || 'NIX').toUpperCase();
  var capitalizar = function (s) { return String(s || '').toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); };
  var numeroWhats = function () {
    var a = $('topoWhatsapp');
    var m = a && /wa\.me\/(\d+)/.exec(a.getAttribute('href') || '');
    return (m && m[1]) || String(LOJA.whatsapp || '').replace(/\D/g, '');
  };
  var linkWhats = function (texto) {
    var n = numeroWhats();
    return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto) : '';
  };
  var irParaColecao = function () {
    var c = $('catalogo');
    if (c) c.scrollIntoView({ behavior: 'smooth' });
  };

  // ---------- Topo: marca, busca, conta e "Maleta (n)" ----------
  var header = document.querySelector('body > header');
  var linkMarca = header && header.querySelector('.topo-celular > a');
  if (linkMarca) {
    var nomeMarca = document.createElement('span');
    nomeMarca.className = 'nx-brand';
    nomeMarca.textContent = nomeLoja;
    linkMarca.appendChild(nomeMarca);
  }
  var direita = header && header.querySelector('.topo-celular > div:last-child');
  if (direita) {
    var buscar = document.createElement('button');
    buscar.type = 'button';
    buscar.id = 'nxBuscar';
    buscar.setAttribute('aria-label', 'Buscar');
    buscar.innerHTML = ICONE.busca;
    buscar.addEventListener('click', function () {
      irParaColecao();
      var campo = $('buscaVitrine');
      if (campo) setTimeout(function () { campo.focus({ preventScroll: true }); }, 350);
    });
    direita.insertBefore(buscar, direita.firstChild);
  }
  var btnMaleta = $('btnMaleta');
  var contador = $('maletaCount');
  if (btnMaleta && contador) {
    var rotulo = document.createElement('span');
    rotulo.className = 'nx-maleta-rotulo';
    btnMaleta.appendChild(rotulo);
    var atualizarRotulo = function () { rotulo.textContent = 'Maleta (' + (Number(contador.textContent) || 0) + ')'; };
    atualizarRotulo();
    new MutationObserver(atualizarRotulo).observe(contador, { childList: true, characterData: true, subtree: true });
  }

  // Faixa dourada de pronta-entrega
  var selo = $('seloProntaEntrega');
  if (header && selo) {
    var partes = String(selo.textContent || '').replace(/^[^\wÀ-ú]+/, '').split('|');
    var faixa = document.createElement('div');
    faixa.className = 'nx-strip';
    faixa.innerHTML = ICONE.raio + '<span><strong>' + esc((partes[0] || '').trim()) + '</strong>' + (partes[1] ? ' | ' + esc(partes[1].trim()) : '') + '</span>';
    header.insertAdjacentElement('afterend', faixa);
  }

  // ---------- Chamada (hero) ----------
  var heroAntigo = $('hero');
  var hero = document.createElement('section');
  hero.className = 'nx-hero';
  hero.setAttribute('aria-label', 'Início');
  hero.innerHTML =
    '<div class="nx-hero__foto" hidden></div>' +
    '<div class="nx-hero__body">' +
      '<h1>Descubra a expedição ' + esc(marca) + '</h1>' +
      '<p>' + esc(document.querySelector('#hero [data-loja="descricao"]') ? document.querySelector('#hero [data-loja="descricao"]').textContent.replace(/\s*Escolha os modelos e prove em casa\.?\s*$/i, '') : '') + '</p>' +
      '<div class="nx-hero__acoes"><a class="nx-btn" href="#catalogo" data-ver-colecao>Ver coleção</a></div>' +
      '<p>Escolha os modelos e prove em casa.</p>' +
    '</div>';
  if (heroAntigo) heroAntigo.parentNode.insertBefore(hero, heroAntigo);
  var acoes = hero.querySelector('.nx-hero__acoes');
  // Os botões de sempre (com os links e a lógica deles) mudam de lugar, não são copiados
  ['topoWhatsapp', 'topoInstagram', 'promocoesFiltro'].forEach(function (id) { var el = $(id); if (el) acoes.appendChild(el); });
  hero.querySelector('[data-ver-colecao]').addEventListener('click', function (e) {
    e.preventDefault();
    limparFiltros();
    irParaColecao();
  });

  // ---------- Como funciona + Explore por estilo ----------
  var inicio = document.createElement('div');
  inicio.className = 'nx-inicio';
  var comMaleta = !LOJA.modo_simples;
  inicio.innerHTML =
    (comMaleta ? '<button type="button" class="nx-info" data-como-funciona><span class="nx-info__icone">' + ICONE.ideia + '</span><span><h2>Como funciona a maleta</h2><p>Toque em “Adicionar à maleta” nos modelos que quer provar em casa.</p></span></button>' : '') +
    '<section class="nx-explorar" hidden style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="nx-titulo"><h2>Explore por estilo</h2><p>Toque num estilo para ver os modelos</p></div>' +
      '<div class="nx-chips" role="group" aria-label="Estilo"></div>' +
      '<div class="nx-estilos"></div>' +
    '</section>';
  hero.insertAdjacentElement('afterend', inicio);
  var info = inicio.querySelector('[data-como-funciona]');
  if (info) info.addEventListener('click', function () { if (typeof abrirComoFunciona === 'function') abrirComoFunciona(); });

  // ---------- Coleção: título e busca ----------
  var catalogo = $('catalogo');
  var caixa = catalogo && catalogo.firstElementChild;
  if (caixa) {
    var topo = document.createElement('div');
    topo.className = 'nx-colecao-topo';
    topo.innerHTML = '<div class="nx-titulo"><h2>Nossa coleção</h2><p>' + (comMaleta ? 'Adicione à maleta os modelos que quer provar em casa' : 'Escolha os modelos e mande o pedido pelo WhatsApp') + '</p></div>';
    var busca = document.querySelector('.busca-vitrine');
    if (busca) {
      var campoBusca = busca.querySelector('input');
      if (campoBusca) campoBusca.placeholder = 'Buscar modelo, cor ou material';
      topo.appendChild(busca);
    }
    caixa.insertBefore(topo, caixa.firstChild);
  }
  var titulo = $('tituloLista');
  var limpar = document.createElement('button');
  limpar.type = 'button';
  limpar.className = 'nx-limpar';
  limpar.hidden = true;
  limpar.textContent = 'Ver todos';
  limpar.addEventListener('click', function () { limparFiltros(); irParaColecao(); });
  if (titulo) titulo.appendChild(limpar);

  // ---------- Filtros pelos cards ----------
  var valor = function (id) { var el = $(id); return el ? el.value : ''; };
  function definirBusca(texto) {
    var campo = $('buscaVitrine');
    if (!campo || campo.value === texto) return;
    campo.value = texto;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function limparFiltros() {
    definirBusca('');
    if (valor('filtroGenero') && typeof aplicarFiltroGenero === 'function') aplicarFiltroGenero('');
    if (valor('filtroFormato') && typeof aplicarFiltroFormato === 'function') aplicarFiltroFormato('');
    var chip = $('chipPromocao');
    if (chip && !chip.classList.contains('hidden')) chip.click();
  }
  function aplicarEstilo(tipo, v) {
    limparFiltros();
    if (tipo === 'genero' && typeof aplicarFiltroGenero === 'function') aplicarFiltroGenero(v);
    else if (tipo === 'formato' && typeof aplicarFiltroFormato === 'function') aplicarFiltroFormato(v);
    else if (tipo === 'busca') definirBusca(v);
    irParaColecao();
  }

  // Foto de cada estilo: um modelo com foto, pronta entrega primeiro, sem repetir o mesmo
  var usados = {};
  function fotoDe(lista) {
    var comFoto = lista.filter(function (p) { return typeof fotosDoProduto === 'function' && fotosDoProduto(p).length; });
    comFoto.sort(function (a, b) { return (b.status === 'DISPONIVEL') - (a.status === 'DISPONIVEL'); });
    var p = comFoto.filter(function (x) { return !usados[x.id]; })[0] || comFoto[0];
    if (!p) return '';
    usados[p.id] = true;
    return fotosDoProduto(p)[0];
  }
  function contarModelos(lista) {
    var grupos = {};
    lista.forEach(function (p) { grupos[p.codigo_modelo || p.nome_curto || p.nome || p.id] = true; });
    return Object.keys(grupos).length;
  }

  function montarEstilos(lista) {
    var secao = inicio.querySelector('.nx-explorar');
    if (!secao || !lista.length) return;
    var estilos = [];
    var doGenero = function (g) { return lista.filter(function (p) { return p.genero === g || p.genero === 'UNISSEX'; }); };
    if (typeof temFiltroGenero !== 'function' || temFiltroGenero(lista)) {
      [['FEMININO', 'Estilo feminino'], ['MASCULINO', 'Estilo masculino']].forEach(function (g) {
        var itens = doGenero(g[0]);
        if (itens.length) estilos.push({ grupo: 'genero', tipo: 'genero', valor: g[0], nome: g[1], itens: itens });
      });
    }
    var formatos = {};
    lista.forEach(function (p) { if (p.formato) (formatos[p.formato] = formatos[p.formato] || []).push(p); });
    Object.keys(formatos).sort(function (a, b) { return formatos[b].length - formatos[a].length; }).forEach(function (f) {
      estilos.push({ grupo: 'formato', tipo: 'formato', valor: f, nome: capitalizar(f), itens: formatos[f] });
    });
    var normal = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
    var polarizados = lista.filter(function (p) { return /polarizad/.test(normal([p.tipo, p.material, p.nome].join(' '))); });
    if (polarizados.length) estilos.push({ grupo: 'polarizados', tipo: 'busca', valor: 'polarizado', nome: 'Linha polarizada', sub: 'Proteção UV400 e polarizados', itens: polarizados });
    if (estilos.length < 2) return;

    var grupos = [['todos', 'Todos']];
    if (estilos.some(function (e) { return e.grupo === 'genero'; })) grupos.push(['genero', 'Feminino e masculino']);
    if (estilos.some(function (e) { return e.grupo === 'formato'; })) grupos.push(['formato', 'Formatos']);
    if (polarizados.length) grupos.push(['polarizados', 'Polarizados']);
    var chips = secao.querySelector('.nx-chips');
    chips.innerHTML = grupos.map(function (g, i) { return '<button type="button" class="nx-chip" data-grupo="' + g[0] + '" aria-pressed="' + (i === 0) + '">' + esc(g[1]) + '</button>'; }).join('');
    var caixaEstilos = secao.querySelector('.nx-estilos');
    caixaEstilos.innerHTML = estilos.map(function (e, i) {
      var foto = fotoDe(e.itens);
      var n = contarModelos(e.itens);
      var sub = e.sub ? e.sub + ' · ' : '';
      return '<button type="button" class="nx-estilo" data-estilo="' + i + '" data-grupo="' + e.grupo + '" aria-label="' + esc(e.nome + ': ver ' + n + (n === 1 ? ' modelo' : ' modelos')) + '">' +
        (foto ? '<span class="nx-estilo__foto"><img src="' + esc(foto) + '" alt="" loading="lazy"></span>' : '') +
        '<strong>' + esc(e.nome) + '</strong><small>' + esc(sub + n + (n === 1 ? ' modelo' : ' modelos')) + '</small></button>';
    }).join('');
    caixaEstilos.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-estilo]');
      if (!b) return;
      var e = estilos[Number(b.dataset.estilo)];
      aplicarEstilo(e.tipo, e.valor);
    });
    chips.addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-grupo]');
      if (!c) return;
      chips.querySelectorAll('[data-grupo]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      caixaEstilos.querySelectorAll('[data-estilo]').forEach(function (b) { b.hidden = c.dataset.grupo !== 'todos' && b.dataset.grupo !== c.dataset.grupo; });
    });
    secao.hidden = false;
  }

  function montarChamada(lista) {
    var caixaFoto = hero.querySelector('.nx-hero__foto');
    var preferidos = lista.filter(function (p) { return /polarizad/i.test([p.tipo, p.material].join(' ')); });
    var foto = fotoDe(preferidos.length ? preferidos : lista);
    if (!foto || !caixaFoto) return;
    caixaFoto.innerHTML = '<img src="' + esc(foto) + '" alt="">';
    caixaFoto.hidden = false;
  }

  // ---------- Coleção: "Ver todos", título com o gênero e o card "Não achou?" ----------
  function filtroAtivo() {
    var chip = $('chipPromocao');
    return !!(valor('filtroGenero') || valor('filtroFormato') || String(valor('buscaVitrine')).trim() || (chip && !chip.classList.contains('hidden')));
  }
  function atualizarColecao() {
    var ativo = filtroAtivo();
    limpar.hidden = !ativo;
    var nome = $('tituloListaNome');
    var g = valor('filtroGenero');
    if (nome && g && !valor('filtroFormato') && !String(valor('buscaVitrine')).trim()) nome.textContent = g === 'FEMININO' ? 'Estilo feminino' : g === 'MASCULINO' ? 'Estilo masculino' : capitalizar(g);
    else if (nome && g && valor('filtroFormato')) nome.textContent = capitalizar(valor('filtroFormato')) + ' · ' + (g === 'FEMININO' ? 'Feminino' : 'Masculino');
    var grade = $('catalogoGrid');
    if (!grade) return;
    var card = grade.querySelector('.nx-nao-achou');
    var link = linkWhats('Olá! Não achei o modelo que procuro na vitrine da ' + nomeLoja + '. Vocês têm...');
    if (ativo || !link || !grade.children.length) { if (card) card.remove(); return; }
    if (card && card === grade.lastElementChild) return;
    if (!card) {
      card = document.createElement('div');
      card.className = 'nx-nao-achou';
      card.innerHTML = '<span class="nx-info__icone">' + ICONE.conversa + '</span><h3>Não achou seu modelo?</h3><p>Conte o que procura e veja o que há na loja.</p>' +
        '<a class="nx-btn nx-btn--whats" target="_blank" rel="noopener" href="' + esc(link) + '">WhatsApp</a>';
    }
    grade.appendChild(card);
  }

  // ---------- Produto: voltar, material · formato, "Perguntar no WhatsApp", "Prove antes" ----------
  function ajustarDetalhes() {
    var conteudo = $('detalhesConteudo');
    if (!conteudo || conteudo.querySelector('.nx-voltar') || !conteudo.firstElementChild) return;
    var produto = (typeof detalhes !== 'undefined' && detalhes && typeof produtos !== 'undefined') ? produtos.find(function (p) { return p.id === detalhes.id; }) : null;
    var colunaFoto = conteudo.querySelector('[data-foto-principal]');
    if (colunaFoto) {
      var voltar = document.createElement('button');
      voltar.type = 'button';
      voltar.className = 'nx-voltar';
      voltar.innerHTML = ICONE.voltar + 'Coleção';
      voltar.addEventListener('click', function () { if (typeof fecharDetalhes === 'function') fecharDetalhes(); });
      colunaFoto.parentNode.insertBefore(voltar, colunaFoto);
    }
    var h3 = conteudo.querySelector('h3');
    if (h3 && produto) {
      var meta = [produto.material, produto.tipo, produto.formato ? capitalizar(produto.formato) : ''].map(function (v) { return String(v || '').trim(); }).filter(function (v) { return /[A-Za-zÀ-ú0-9]/.test(v); });
      if (meta.length) {
        var p = document.createElement('p');
        p.className = 'nx-meta-produto';
        p.textContent = meta.filter(function (v, i) { return meta.indexOf(v) === i; }).join(' · ');
        h3.nextElementSibling ? h3.parentNode.insertBefore(p, h3.nextElementSibling.nextSibling) : h3.parentNode.appendChild(p);
      }
    }
    conteudo.querySelectorAll('[data-whatsapp-produto]').forEach(function (a) {
      var texto = Array.prototype.filter.call(a.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
      if (texto) texto.textContent = 'Perguntar no WhatsApp';
    });
    if (comMaleta) {
      var coluna = h3 && h3.parentNode;
      if (coluna) {
        var box = document.createElement('div');
        box.className = 'nx-info';
        box.innerHTML = '<span class="nx-info__icone">' + ICONE.maleta + '</span><div><h3>Prove antes de decidir</h3><p>Junte os modelos na maleta e prove em casa.</p></div>';
        coluna.appendChild(box);
      }
    }
  }

  var verMaleta = document.querySelector('#barraMaleta .barra-maleta-acao > span');
  if (verMaleta && comMaleta) verMaleta.textContent = 'Ver maleta';

  // ---------- Maleta: textos do desenho e "Adicionar mais modelos" ----------
  var tituloMaleta = $('maletaTitulo');
  if (tituloMaleta && comMaleta) tituloMaleta.textContent = 'Sua maleta';
  var finalizar = $('finalizarPedido');
  if (finalizar && comMaleta) {
    var t = Array.prototype.filter.call(finalizar.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
    if (t) t.textContent = ' Enviar maleta pelo WhatsApp';
  }
  var total = document.querySelector('#maletaFooter p.text-sm');
  if (total) total.textContent = comMaleta ? 'Valor dos modelos' : 'Total';
  var dadosEntrega = $('tituloDadosEntrega');
  document.querySelectorAll('#formaEntrega .opcao-entrega').forEach(function (op) {
    var input = op.querySelector('input');
    if (!input) return;
    var textoOp = input.value === 'RETIRADA' ? ['Retirar na loja', 'Pronta-entrega'] : ['Receber em casa', 'Combine a entrega pelo WhatsApp'];
    Array.prototype.slice.call(op.childNodes).forEach(function (n) { if (n.nodeType === 3) n.remove(); });
    var span = document.createElement('span');
    span.style.flex = '1';
    span.innerHTML = esc(textoOp[0]) + '<small>' + esc(textoOp[1]) + '</small>';
    op.appendChild(span);
  });
  function ajustarMaleta() {
    var itens = $('maletaItens');
    if (!itens || itens.classList.contains('hidden') || itens.querySelector('.nx-mais-modelos')) return;
    var mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'nx-btn nx-btn--quiet nx-btn--block nx-mais-modelos';
    mais.innerHTML = ICONE.mais + 'Adicionar mais modelos';
    mais.addEventListener('click', function () {
      if (typeof fecharModalMaleta === 'function') fecharModalMaleta();
      else { var f = $('fecharMaleta'); if (f) f.click(); }
      irParaColecao();
    });
    itens.appendChild(mais);
    if (dadosEntrega && comMaleta && $('formaEntrega') && !$('formaEntrega').classList.contains('hidden')) dadosEntrega.textContent = 'Como receber';
  }

  // ---------- Observa as partes que a vitrine redesenha ----------
  var grade = $('catalogoGrid');
  if (grade) new MutationObserver(atualizarColecao).observe(grade, { childList: true });
  var conteudoDetalhes = $('detalhesConteudo');
  if (conteudoDetalhes) new MutationObserver(ajustarDetalhes).observe(conteudoDetalhes, { childList: true });
  var itensMaleta = $('maletaItens');
  if (itensMaleta) new MutationObserver(ajustarMaleta).observe(itensMaleta, { childList: true, attributes: true, attributeFilter: ['class'] });

  // Os produtos chegam depois (fetch da vitrine): monta a chamada e os estilos quando houver
  var tentativas = 0;
  (function esperarProdutos() {
    var lista = typeof produtos !== 'undefined' && Array.isArray(produtos) ? produtos : [];
    if (lista.length) {
      montarChamada(lista);
      montarEstilos(lista);
      atualizarColecao();
      return;
    }
    if (++tentativas < 80) setTimeout(esperarProdutos, 250);
  })();
})();
