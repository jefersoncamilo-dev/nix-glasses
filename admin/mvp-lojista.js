// Recursos do lançamento do temcatalogo para lojas físicas, no painel da loja:
//   1. Gerador de Post e Story: abre um modal com a arte do Story/Status (1080x1920) e do
//      Feed (1080x1080) desenhadas no <canvas> (gerador-arte.js), botões para baixar as PNG
//      e a legenda pronta com o link do produto, para copiar e colar.
//   2. Modo simples (lojas que não são de óculos): esconde as abas da Nix (Encomendas,
//      Pedidos do fornecedor, Acessórios e Acerto de Maleta) e troca "maleta"/"prove em casa"
//      por "pedido"/"vitrine" nos textos. Em todas as lojas, o cadastro de produto novo abre
//      no "express" (Foto, Nome, Preço e Tamanhos no topo, o resto em "Mais opções").
//   3. Passo final do WhatsApp Business: o script da mensagem de saudação com o endereço
//      da loja, em Configurações > Geral.
// Na loja de óculos (Nix), as abas e os textos de maleta continuam (modo simples só nos outros nichos).
// Este arquivo roda depois do script principal do painel e usa as funções dele
// (todosProdutos, fetchAdmin, mostrarToast, nichoPainel, formProduto...).
(function () {
  'use strict';
  const G = window.GeradorArte;
  const CHAVE_COR = 'temcatalogo_cor_arte';
  const ABAS_DA_NIX = ['encomendas', 'compras', 'acessorios', 'acerto'];

  const $ = (id) => document.getElementById(id);
  const nicho = () => (typeof nichoPainel === 'function' ? nichoPainel() : (window.LOJA && window.LOJA.nicho) || 'oculos');
  // Chave de Configurações > Dados da loja; sem escolha salva, ligado fora da loja de óculos
  const modoSimples = () => (window.LOJA && typeof window.LOJA.modo_simples === 'boolean' ? window.LOJA.modo_simples : nicho() !== 'oculos');
  let lojaInfo = { nome: (window.LOJA && window.LOJA.nome) || '', endereco: (window.LOJA && window.LOJA.endereco) || location.host };

  function copiar(texto) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto);
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } finally {
      area.remove();
    }
    return Promise.resolve();
  }

  // ---------- Estilos do modo simples e do gerador ----------
  const estilo = document.createElement('style');
  estilo.textContent = [
    ...ABAS_DA_NIX.map((a) => `body.modo-simples .tab-btn[data-tab="${a}"]`),
    'body.modo-simples #btnAbrirPedidoFornecedor',
  ].join(', ') + ' { display: none !important; }'
    + ' #formProduto.express { display: flex; flex-direction: column; }'
    + ' #formProduto.express > * { margin-top: 0 !important; margin-bottom: 1rem; }'
    + ' #formProduto.express > [data-express-ordem="1"] { order: 1; }'
    + ' #formProduto.express > [data-express-ordem="2"] { order: 2; }'
    + ' #formProduto.express > #maisOpcoesExpress { order: 3; }'
    + ' #formProduto.express > [data-express-ordem="9"] { order: 9; }'
    + ' #formProduto.express:not(.express-aberto) .campo-avancado { display: none !important; }'
    + ' #modalGeradorArte canvas { width: 100%; height: auto; border-radius: 0.75rem; background: #f3f4f6; box-shadow: 0 1px 3px rgba(0,0,0,0.15); }';
  document.head.appendChild(estilo);

  // ---------- 1. Gerador de Post e Story ----------
  const modal = document.createElement('div');
  modal.id = 'modalGeradorArte';
  modal.className = 'fixed inset-0 modal-overlay bg-black/50 hidden z-50 flex items-center justify-center p-4';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'geradorTitulo');
  modal.innerHTML = `
    <div class="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col">
      <div class="flex items-center justify-between px-5 py-4 border-b border-gray-200">
        <div class="min-w-0">
          <h3 id="geradorTitulo" class="text-lg font-bold text-gray-900">📲 Gerar Post e Story</h3>
          <p id="geradorProduto" class="text-sm text-gray-500 truncate"></p>
        </div>
        <button type="button" data-fechar-gerador class="p-2 text-gray-500 hover:text-gray-700 rounded-lg hover:bg-gray-100" aria-label="Fechar"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
      </div>
      <div class="p-5 overflow-y-auto flex-1 space-y-5">
        <div class="flex flex-wrap items-center gap-3">
          <label for="geradorCor" class="text-sm font-medium text-gray-700">Cor da loja</label>
          <input type="color" id="geradorCor" class="h-10 w-14 p-1 border border-gray-300 rounded-lg cursor-pointer">
          <span class="text-xs text-gray-500">Fica guardada neste aparelho para as próximas artes.</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] gap-5 items-start">
          <div>
            <p class="text-sm font-semibold text-gray-800 mb-2">Story / Status <span class="font-normal text-gray-500">1080x1920</span></p>
            <canvas id="canvasStory" width="1080" height="1920" aria-label="Prévia da arte do Story"></canvas>
            <button type="button" id="baixarStory" class="mt-3 w-full bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-medium">Baixar Story</button>
            <p class="text-xs text-gray-500 mt-2">O espaço livre acima da faixa é para a figurinha de link do Instagram.</p>
          </div>
          <div>
            <p class="text-sm font-semibold text-gray-800 mb-2">Feed <span class="font-normal text-gray-500">1080x1080</span></p>
            <canvas id="canvasFeed" width="1080" height="1080" aria-label="Prévia da arte do Feed"></canvas>
            <button type="button" id="baixarFeed" class="mt-3 w-full bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-medium">Baixar Feed</button>
            <button type="button" id="compartilharArte" class="hidden mt-2 w-full border border-gray-300 text-gray-800 px-4 py-2 rounded-lg font-medium hover:bg-gray-50">Compartilhar as duas artes</button>
            <div class="mt-5">
              <label for="geradorLegenda" class="block text-sm font-semibold text-gray-800 mb-1">Legenda Pronta (Copiar e Colar)</label>
              <textarea id="geradorLegenda" rows="9" class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"></textarea>
              <button type="button" id="copiarLegenda" class="mt-2 w-full bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-lg font-medium">Copiar Legenda</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  let artes = null;

  function produtosCarregados() {
    try {
      return Array.isArray(todosProdutos) ? todosProdutos : [];
    } catch {
      return [];
    }
  }

  async function produtoPorId(id) {
    let produto = produtosCarregados().find((p) => Number(p.id) === Number(id));
    if (produto) return { produto, todos: produtosCarregados() };
    const res = await fetchAdmin('/api/admin/produtos');
    if (!res.ok) throw new Error('Não consegui carregar o produto');
    const todos = await res.json();
    produto = todos.find((p) => Number(p.id) === Number(id));
    if (!produto) throw new Error('Produto não encontrado');
    return { produto, todos };
  }

  function corEscolhida() {
    return G.lerCor($('geradorCor').value) || G.COR_PADRAO;
  }

  async function desenhar() {
    if (!artes) return;
    artes.dados.cor = corEscolhida();
    if (document.fonts && document.fonts.ready) await document.fonts.ready.catch(() => {});
    G.desenharStory($('canvasStory'), artes.dados, artes.foto);
    G.desenharFeed($('canvasFeed'), artes.dados, artes.foto);
  }

  async function abrirGeradorArte(id) {
    try {
      const { produto, todos } = await produtoPorId(id);
      const dados = G.dadosDoProduto(produto, todos, { loja: lojaInfo.nome, endereco: lojaInfo.endereco, cor: localStorage.getItem(CHAVE_COR) || G.COR_PADRAO });
      $('geradorCor').value = dados.cor;
      $('geradorProduto').textContent = dados.nome;
      $('geradorLegenda').value = G.montarLegenda(dados);
      artes = { dados, foto: null };
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      await desenhar();
      artes.foto = await G.carregarFoto(dados.foto);
      await desenhar();
      $('compartilharArte').classList.toggle('hidden', !podeCompartilhar());
    } catch (err) {
      console.error(err);
      mostrarToast(err.message || 'Não consegui abrir o gerador', 'error');
    }
  }
  window.abrirGeradorArte = abrirGeradorArte;

  function fecharGerador() {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    artes = null;
  }

  function blobDoCanvas(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não consegui gerar a imagem'))), 'image/png'));
  }

  async function baixar(canvas, formato) {
    try {
      const blob = await blobDoCanvas(canvas);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = G.nomeArquivo(artes.dados, formato);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      console.error(err);
      mostrarToast('Não consegui baixar a imagem. Se a foto veio de outro site, troque por uma foto enviada do aparelho.', 'error');
    }
  }

  function podeCompartilhar() {
    try {
      return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }));
    } catch {
      return false;
    }
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-fechar-gerador]')) fecharGerador();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) fecharGerador();
  });
  $('geradorCor').addEventListener('input', () => {
    localStorage.setItem(CHAVE_COR, corEscolhida());
    desenhar();
  });
  $('baixarStory').addEventListener('click', () => baixar($('canvasStory'), 'story'));
  $('baixarFeed').addEventListener('click', () => baixar($('canvasFeed'), 'feed'));
  $('copiarLegenda').addEventListener('click', async () => {
    await copiar($('geradorLegenda').value);
    mostrarToast('Legenda copiada!');
  });
  // No celular: manda as duas artes direto para o Instagram/WhatsApp (menu de compartilhar)
  $('compartilharArte').addEventListener('click', async () => {
    try {
      const arquivos = [
        new File([await blobDoCanvas($('canvasStory'))], G.nomeArquivo(artes.dados, 'story'), { type: 'image/png' }),
        new File([await blobDoCanvas($('canvasFeed'))], G.nomeArquivo(artes.dados, 'feed'), { type: 'image/png' }),
      ];
      await copiar($('geradorLegenda').value).catch(() => {});
      await navigator.share({ files: arquivos, text: $('geradorLegenda').value });
    } catch (err) {
      if (err && err.name !== 'AbortError') mostrarToast('Não deu para compartilhar daqui. Use os botões de baixar.', 'error');
    }
  });

  // Botão no modal do produto (já salvo) e "Salvar e Gerar Story" no cadastro express
  let gerarAposSalvar = false;
  $('btnGerarStoryModal').addEventListener('click', () => {
    const id = $('produtoId').value;
    if (id) abrirGeradorArte(Number(id));
  });
  $('btnSalvarGerarStory').addEventListener('click', () => {
    gerarAposSalvar = true;
    if (formProduto.requestSubmit) formProduto.requestSubmit();
    else formProduto.dispatchEvent(new Event('submit', { cancelable: true }));
  });
  // Se a validação do navegador barrar o envio, o próximo "Salvar" comum não abre o gerador
  formProduto.addEventListener('invalid', () => { gerarAposSalvar = false; }, true);

  // ---------- 2. Cadastro express (produto novo, todas as lojas) ----------
  // Ficam no topo: Foto, Nome, Preço de venda, Tamanhos (roupas) e Estoque. O resto vai para
  // "Mais opções". SKU e custo em branco ganham valor na hora de salvar.
  const CAMPOS_AVANCADOS = ['codigo_sku', 'nome_curto', 'preco_custo', 'fornecedor', 'codigo_fornecedor', 'nome_fornecedor', 'link_fornecedor', 'estilo', 'disponibilidade'];
  const BLOCOS_AVANCADOS = ['coresProduto', 'campoPromocao'];
  let marcado = false;

  function prepararExpress() {
    if (marcado) return;
    marcado = true;
    for (const id of CAMPOS_AVANCADOS) {
      const el = $(id);
      const celula = el && el.closest('#formProduto > .grid > *');
      if (celula) celula.classList.add('campo-avancado');
    }
    for (const id of BLOCOS_AVANCADOS) $(id) && $(id).classList.add('campo-avancado');
    const especificacoes = $('textoEspecificacoes') && $('textoEspecificacoes').closest('fieldset');
    if (especificacoes) especificacoes.classList.add('campo-avancado');
    const importar = $('importarUrl') && $('importarUrl').closest('#formProduto > *');
    if (importar) importar.classList.add('campo-avancado');
    // Ordem no express: fotos primeiro, depois Nome/Preço/Tamanhos, "Mais opções" e os botões
    const fotos = $('slotsFotos') && $('slotsFotos').closest('#formProduto > *');
    if (fotos) fotos.dataset.expressOrdem = '1';
    const grade = formProduto.querySelector(':scope > .grid');
    if (grade) grade.dataset.expressOrdem = '2';
    const rodape = $('cancelarModal').closest('#formProduto > *');
    if (rodape) rodape.dataset.expressOrdem = '9';
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.id = 'maisOpcoesExpress';
    botao.className = 'hidden w-full flex items-center justify-between px-4 py-3 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50';
    botao.setAttribute('aria-expanded', 'false');
    botao.innerHTML = '<span>Mais opções <span class="font-normal text-gray-500">(descrição, códigos, custo, promoção, cores)</span></span><span aria-hidden="true">▾</span>';
    botao.addEventListener('click', () => {
      const aberto = formProduto.classList.toggle('express-aberto');
      botao.setAttribute('aria-expanded', String(aberto));
      botao.lastElementChild.textContent = aberto ? '▴' : '▾';
    });
    formProduto.insertBefore(botao, rodape || null);
  }

  function ligarExpress(ligar) {
    prepararExpress();
    formProduto.classList.toggle('express', ligar);
    formProduto.classList.remove('express-aberto');
    $('maisOpcoesExpress').classList.toggle('hidden', !ligar);
    $('maisOpcoesExpress').setAttribute('aria-expanded', 'false');
    $('maisOpcoesExpress').lastElementChild.textContent = '▾';
    // Escondidos, SKU e custo não podem barrar o envio: ganham valor em antesDeSalvar
    $('codigo_sku').required = !ligar;
    $('preco_custo').required = !ligar;
    $('btnSalvarGerarStory').classList.toggle('hidden', !ligar);
  }

  function skuAutomatico(nome) {
    const base = String(nome || 'PRODUTO').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'PRODUTO';
    return `${base}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  // ---------- Textos: "maleta"/"prove em casa" viram "pedido"/"vitrine" ----------
  const TROCAS = [
    [/\bprove em casa\b/gi, 'peça pela vitrine'],
    [/\bprovar em casa\b/gi, 'pedir pela vitrine'],
    [/\bAcerto de Maleta\b/g, 'Acerto do pedido'],
    [/\bnas maletas\b/g, 'nos pedidos'], [/\bNas maletas\b/g, 'Nos pedidos'],
    [/\bdas maletas\b/g, 'dos pedidos'], [/\bDas maletas\b/g, 'Dos pedidos'],
    [/\bna maleta\b/g, 'no pedido'], [/\bNa maleta\b/g, 'No pedido'], [/\bNa Maleta\b/g, 'No pedido'],
    [/\bda maleta\b/g, 'do pedido'], [/\bDa maleta\b/g, 'Do pedido'],
    [/\b[Aa] maleta\b/g, (m) => (m[0] === 'A' ? 'O pedido' : 'o pedido')],
    [/\bmaletas\b/g, 'pedidos'], [/\bMaletas\b/g, 'Pedidos'],
    [/\bmaleta\b/g, 'pedido'], [/\bMaleta\b/g, 'Pedido'], [/\bMALETA\b/g, 'PEDIDO'],
  ];
  const TEM_TROCA = /maleta|em casa/i;
  function trocarTexto(t) {
    return TROCAS.reduce((acc, [re, novo]) => acc.replace(re, novo), t);
  }
  function trocarTextos(raiz) {
    if (!modoSimples() || !raiz) return;
    if (raiz.nodeType === Node.TEXT_NODE) {
      if (TEM_TROCA.test(raiz.nodeValue)) raiz.nodeValue = trocarTexto(raiz.nodeValue);
      return;
    }
    if (raiz.nodeType !== Node.ELEMENT_NODE || /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT)$/.test(raiz.tagName)) return;
    const caminho = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nos = [];
    while (caminho.nextNode()) if (TEM_TROCA.test(caminho.currentNode.nodeValue)) nos.push(caminho.currentNode);
    for (const n of nos) n.nodeValue = trocarTexto(n.nodeValue);
    for (const el of raiz.querySelectorAll ? raiz.querySelectorAll('[title], [placeholder], [aria-label]') : []) {
      for (const at of ['title', 'placeholder', 'aria-label']) {
        const v = el.getAttribute(at);
        if (v && TEM_TROCA.test(v)) el.setAttribute(at, trocarTexto(v));
      }
    }
  }
  // Tabelas e listas são montadas a toda hora: cada pedaço novo passa pela troca também
  const observador = new MutationObserver((mudancas) => {
    if (!modoSimples()) return;
    for (const m of mudancas) m.addedNodes.forEach(trocarTextos);
  });

  let modoAplicado = null;
  function aplicarModo() {
    const simples = modoSimples();
    document.body.classList.toggle('modo-simples', simples);
    if (simples && modoAplicado !== true) {
      trocarTextos(document.body);
      observador.observe(document.body, { childList: true, subtree: true });
      // A aba aberta não pode ser uma das que saíram
      const aberta = document.querySelector('.tab-btn.bg-orange-50');
      if (aberta && ABAS_DA_NIX.includes(aberta.dataset.tab)) document.querySelector('.tab-btn[data-tab="produtos"]').click();
    }
    // Desligou: os textos já trocados voltam com a página recarregada
    if (!simples && modoAplicado === true) {
      observador.disconnect();
      location.reload();
    }
    modoAplicado = simples;
  }

  // ---------- 3. Passo final: script do WhatsApp Business ----------
  function montarScriptWhatsapp(endereco) {
    const host = G.limparEndereco(endereco) || location.host;
    return [
      'Olá! Tudo bem? 👋 Para você não precisar esperar atendimento e já ver o que temos a pronta-entrega na loja hoje (com fotos, preços e tamanhos disponíveis), acesse nosso catálogo rápido:',
      `👉 https://${host}`,
      'É só escolher por lá que o pedido já chega pronto aqui para separarmos para você! Se preferir falar com um vendedor, aguarde um instante que já te respondemos.',
    ].join('\n');
  }
  function mostrarScript() {
    const area = $('scriptWhatsapp');
    if (area) area.value = montarScriptWhatsapp(lojaInfo.endereco);
  }
  $('btnCopiarScript') && $('btnCopiarScript').addEventListener('click', async () => {
    await copiar($('scriptWhatsapp').value);
    $('scriptCopiado').classList.remove('hidden');
    mostrarToast('Texto copiado! Cole na Mensagem de Saudação do WhatsApp Business.');
    setTimeout(() => $('scriptCopiado').classList.add('hidden'), 3000);
  });

  // ---------- Ganchos chamados pelo script principal ----------
  window.MVP = {
    aplicarModo,
    modalAberto(produto) {
      const novo = !produto;
      ligarExpress(novo);
      $('btnGerarStoryModal').classList.toggle('hidden', novo);
      gerarAposSalvar = false;
    },
    antesDeSalvar(id) {
      if (id || !formProduto.classList.contains('express')) return;
      if (!$('codigo_sku').value.trim()) $('codigo_sku').value = skuAutomatico($('nome').value);
      if ($('preco_custo').value.trim() === '') $('preco_custo').value = '0';
    },
    async depoisDeSalvar(id, recarga) {
      const abrir = gerarAposSalvar;
      gerarAposSalvar = false;
      if (!id) return;
      try {
        await recarga;
      } catch {}
      if (abrir) return abrirGeradorArte(id);
      mostrarToast('Produto salvo! Quer divulgar agora?', 'success', { texto: '📲 Gerar Post e Story', onClick: () => abrirGeradorArte(id) });
    },
    lojaCarregada(loja) {
      if (loja && loja.nome) lojaInfo.nome = loja.nome;
      if (loja && loja.endereco) lojaInfo.endereco = loja.endereco;
      mostrarScript();
      aplicarModo();
    },
    // Para os testes e para quem quiser montar o texto de fora
    montarScriptWhatsapp,
    trocarTexto,
  };

  mostrarScript();
  aplicarModo();
})();
