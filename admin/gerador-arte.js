// Gerador de arte para Story/Status (1080x1920) e Feed (1080x1080) e da legenda pronta,
// 100% no navegador com <canvas>: sem biblioteca de fora e sem custo de servidor.
//
// As funções sem desenho (legenda, link, tamanhos, cores) também rodam no Node, para os
// testes (tests/mvp-lancamento.test.js). No painel ficam em window.GeradorArte.
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.GeradorArte = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORY = { largura: 1080, altura: 1920 };
  const FEED = { largura: 1080, altura: 1080 };
  const FAIXA_STORY = '⚡ Pronta-entrega na loja | Peça pelo link';
  const CHAMADA_FEED = 'Disponível hoje';
  const COR_PADRAO = '#161616';
  const FONTE = "Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const ORDEM_TAMANHOS = ['RN', 'PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'EG', 'EGG', 'G1', 'G2', 'G3', 'G4', 'ÚNICO', 'UNICO', 'U'];

  function formatarPreco(v) {
    const n = Number(v) || 0;
    return 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // Endereço da loja sem https:// nem barra no fim (ex.: donatti.temcatalogo.com.br)
  function limparEndereco(endereco) {
    return String(endereco || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }

  function linkProduto(endereco, id) {
    const host = limparEndereco(endereco);
    return host ? `https://${host}/?produto=${encodeURIComponent(String(id))}` : '';
  }

  // Preço da arte: em promoção (com preço promocional menor), o promocional e o de antes
  function precosDoProduto(p) {
    const venda = Math.round(Number(p && p.preco_venda) * 100) / 100 || 0;
    const promo = p && p.anuncio_id && p.preco_promocional !== null && p.preco_promocional !== undefined && p.preco_promocional !== ''
      ? Math.round(Number(p.preco_promocional) * 100) / 100 : null;
    return promo !== null && promo > 0 && promo < venda ? { preco: promo, precoNormal: venda } : { preco: venda, precoNormal: null };
  }

  function temEstoque(p) {
    return p && !p.arquivado && p.status !== 'ESGOTADO' && (p.disponibilidade === 'SOB_ENCOMENDA' || Number(p.estoque) > 0);
  }

  function ordenarTamanhos(lista) {
    const pos = (t) => {
      const i = ORDEM_TAMANHOS.indexOf(String(t).toUpperCase());
      if (i >= 0) return [0, i];
      const n = Number(String(t).replace(',', '.'));
      return Number.isFinite(n) ? [1, n] : [2, 0];
    };
    return [...lista].sort((a, b) => {
      const [ga, va] = pos(a);
      const [gb, vb] = pos(b);
      return ga - gb || va - vb || String(a).localeCompare(String(b), 'pt-BR');
    });
  }

  // Tamanhos com peça do modelo do produto (mesmo "Código do modelo"), sem repetir
  function tamanhosDisponiveis(produto, todos) {
    const grade = String((produto && produto.grade) || '').trim();
    const grupo = grade ? (todos || []).filter((p) => String(p.grade || '').trim() === grade) : [produto];
    const vistos = new Map();
    for (const p of grupo) {
      const t = String((p && p.tamanho) || '').trim();
      if (t && temEstoque(p) && !vistos.has(t.toLowerCase())) vistos.set(t.toLowerCase(), t);
    }
    return ordenarTamanhos([...vistos.values()]);
  }

  // Nome do modelo: o de cada tamanho termina com " - <tamanho>", que sai da arte
  function nomeDoModelo(produto) {
    const nome = String((produto && produto.nome) || '').trim();
    const t = String((produto && produto.tamanho) || '').trim();
    if (t && nome.toLowerCase().endsWith(` - ${t.toLowerCase()}`)) return nome.slice(0, -(t.length + 3)).trim();
    return nome;
  }

  // Dados de tudo que o gerador precisa a partir do produto do painel
  function dadosDoProduto(produto, todos, { loja = '', endereco = '', cor = COR_PADRAO } = {}) {
    const { preco, precoNormal } = precosDoProduto(produto);
    return {
      id: produto.id,
      sku: produto.codigo_sku || String(produto.id),
      nome: nomeDoModelo(produto),
      preco,
      precoNormal,
      tamanhos: tamanhosDisponiveis(produto, todos),
      foto: produto.imagem_url || (Array.isArray(produto.fotos) && produto.fotos.find(Boolean)) || '',
      loja: String(loja || '').trim(),
      link: linkProduto(endereco, produto.id),
      cor: lerCor(cor) || COR_PADRAO,
    };
  }

  function montarLegenda(d) {
    const linhas = [];
    linhas.push(`✨ ${d.nome}`);
    linhas.push(d.precoNormal ? `💰 De ${formatarPreco(d.precoNormal)} por ${formatarPreco(d.preco)}` : `💰 ${formatarPreco(d.preco)}`);
    if (d.tamanhos && d.tamanhos.length) linhas.push(`📏 Tamanhos em estoque: ${d.tamanhos.join(', ')}`);
    linhas.push('');
    linhas.push('⚡ Pronta-entrega na loja. Retire hoje ou receba rápido.');
    if (d.link) linhas.push(`👉 Peça pelo link: ${d.link}`);
    else linhas.push('👉 Peça pelo link da nossa vitrine.');
    linhas.push('');
    linhas.push('Você escolhe, manda o pedido pelo WhatsApp e um vendedor de verdade te responde. 💬');
    if (d.loja) linhas.push(`#${d.loja.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase()}`);
    return linhas.join('\n').replace(/\n#$/, '');
  }

  // ---------- Cores ----------
  function lerCor(v) {
    const t = String(v || '').trim();
    return /^#[0-9a-f]{6}$/i.test(t) ? t.toLowerCase() : null;
  }

  function luminancia(hex) {
    const c = lerCor(hex) || COR_PADRAO;
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(c.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // Texto legível sobre a cor da loja: branco no fundo escuro, quase preto no claro
  function corDoTexto(fundo) {
    return luminancia(fundo) > 0.45 ? '#161616' : '#ffffff';
  }

  // ---------- Desenho ----------
  function quebrarLinhas(ctx, texto, larguraMax, maxLinhas) {
    const palavras = String(texto || '').split(/\s+/).filter(Boolean);
    const linhas = [];
    let atual = '';
    for (const p of palavras) {
      const teste = atual ? `${atual} ${p}` : p;
      if (ctx.measureText(teste).width <= larguraMax || !atual) atual = teste;
      else {
        linhas.push(atual);
        atual = p;
      }
    }
    if (atual) linhas.push(atual);
    if (linhas.length > maxLinhas) {
      const corte = linhas.slice(0, maxLinhas);
      let ultima = corte[maxLinhas - 1];
      while (ultima && ctx.measureText(ultima + '…').width > larguraMax) ultima = ultima.slice(0, -1);
      corte[maxLinhas - 1] = ultima.trimEnd() + '…';
      return corte;
    }
    return linhas;
  }

  function retanguloArredondado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Foto inteira dentro da caixa (contain) ou cobrindo a caixa (cover)
  function desenharFoto(ctx, foto, x, y, w, h, modo) {
    if (!foto || !foto.width) return false;
    const escala = modo === 'cover' ? Math.max(w / foto.width, h / foto.height) : Math.min(w / foto.width, h / foto.height);
    const fw = foto.width * escala;
    const fh = foto.height * escala;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(foto, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh);
    ctx.restore();
    return true;
  }

  function textoCentro(ctx, texto, x, y, fonte, cor) {
    ctx.font = fonte;
    ctx.fillStyle = cor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, x, y);
  }

  // Story / Status 1080x1920. As áreas do topo (~250px) e do rodapé (~250px) ficam sem texto
  // importante porque o Instagram e o WhatsApp põem botões por cima. Entre os tamanhos e a
  // faixa fica um espaço livre para a figurinha de link do Instagram.
  function desenharStory(canvas, d, foto) {
    const { largura: W, altura: H } = STORY;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const cor = lerCor(d.cor) || COR_PADRAO;
    const texto = corDoTexto(cor);
    ctx.fillStyle = cor;
    ctx.fillRect(0, 0, W, H);

    if (d.loja) {
      ctx.font = `700 52px ${FONTE}`;
      const nomeLoja = quebrarLinhas(ctx, d.loja.toUpperCase(), W - 200, 1)[0];
      textoCentro(ctx, nomeLoja, W / 2, 300, `700 52px ${FONTE}`, texto);
    }

    // Foto num cartão branco, inteira (sem cortar o produto)
    const lado = 760;
    const fx = (W - lado) / 2;
    const fy = 380;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#ffffff';
    retanguloArredondado(ctx, fx, fy, lado, lado, 40);
    ctx.fill();
    ctx.restore();
    ctx.save();
    retanguloArredondado(ctx, fx, fy, lado, lado, 40);
    ctx.clip();
    if (!desenharFoto(ctx, foto, fx + 24, fy + 24, lado - 48, lado - 48, 'contain')) {
      textoCentro(ctx, 'Sem foto', W / 2, fy + lado / 2, `500 44px ${FONTE}`, '#9ca3af');
    }
    ctx.restore();

    // Nome (até 2 linhas), preço em destaque e tamanhos
    ctx.font = `700 58px ${FONTE}`;
    const linhasNome = quebrarLinhas(ctx, d.nome, W - 160, 2);
    let y = 1210;
    for (const l of linhasNome) {
      textoCentro(ctx, l, W / 2, y, `700 58px ${FONTE}`, texto);
      y += 70;
    }
    if (d.precoNormal) {
      textoCentro(ctx, formatarPreco(d.precoNormal), W / 2, y + 6, `500 40px ${FONTE}`, texto);
      ctx.font = `500 40px ${FONTE}`;
      const lw = ctx.measureText(formatarPreco(d.precoNormal)).width;
      ctx.fillRect(W / 2 - lw / 2, y + 6, lw, 4);
      y += 50;
    }
    // Preço numa pílula da cor do texto (contraste máximo)
    ctx.font = `800 96px ${FONTE}`;
    const precoTxt = formatarPreco(d.preco);
    const pw = ctx.measureText(precoTxt).width + 100;
    ctx.fillStyle = texto;
    retanguloArredondado(ctx, (W - pw) / 2, y + 10, pw, 130, 65);
    ctx.fill();
    textoCentro(ctx, precoTxt, W / 2, y + 78, `800 96px ${FONTE}`, cor);
    y += 190;
    if (d.tamanhos && d.tamanhos.length) {
      ctx.font = `600 42px ${FONTE}`;
      const t = quebrarLinhas(ctx, `Tamanhos: ${d.tamanhos.join(' · ')}`, W - 160, 1)[0];
      textoCentro(ctx, t, W / 2, y, `600 42px ${FONTE}`, texto);
    }

    // Faixa inferior (acima da área dos botões do Story)
    const faixaY = 1650;
    ctx.fillStyle = texto;
    ctx.fillRect(0, faixaY, W, 120);
    ctx.font = `700 42px ${FONTE}`;
    const faixa = quebrarLinhas(ctx, FAIXA_STORY, W - 80, 1)[0];
    textoCentro(ctx, faixa, W / 2, faixaY + 60, `700 42px ${FONTE}`, cor);
    return canvas;
  }

  // Feed 1080x1080: foto cobrindo o quadro, chamada "Disponível hoje" no alto e selo de preço
  function desenharFeed(canvas, d, foto) {
    const { largura: W, altura: H } = FEED;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const cor = lerCor(d.cor) || COR_PADRAO;
    const texto = corDoTexto(cor);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    if (!desenharFoto(ctx, foto, 0, 0, W, H, 'cover')) {
      ctx.fillStyle = cor;
      ctx.fillRect(0, 0, W, H);
      ctx.font = `700 64px ${FONTE}`;
      const linhas = quebrarLinhas(ctx, d.nome, W - 200, 3);
      linhas.forEach((l, i) => textoCentro(ctx, l, W / 2, H / 2 - (linhas.length - 1) * 40 + i * 80, `700 64px ${FONTE}`, texto));
    }

    // Chamada no alto, numa pílula da cor da loja
    ctx.font = `800 56px ${FONTE}`;
    const cw = ctx.measureText(CHAMADA_FEED).width + 90;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = cor;
    retanguloArredondado(ctx, 60, 60, cw, 100, 50);
    ctx.fill();
    ctx.restore();
    ctx.font = `800 56px ${FONTE}`;
    ctx.fillStyle = texto;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(CHAMADA_FEED, 105, 112);

    // Selo de preço no canto de baixo
    const precoTxt = formatarPreco(d.preco);
    ctx.font = `800 76px ${FONTE}`;
    const sw = Math.max(ctx.measureText(precoTxt).width + 90, 320);
    const sh = d.precoNormal ? 180 : 140;
    const sx = W - 60 - sw;
    const sy = H - 60 - sh;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = cor;
    retanguloArredondado(ctx, sx, sy, sw, sh, 36);
    ctx.fill();
    ctx.restore();
    if (d.precoNormal) {
      textoCentro(ctx, formatarPreco(d.precoNormal), sx + sw / 2, sy + 45, `500 38px ${FONTE}`, texto);
      ctx.font = `500 38px ${FONTE}`;
      const lw = ctx.measureText(formatarPreco(d.precoNormal)).width;
      ctx.fillRect(sx + sw / 2 - lw / 2, sy + 45, lw, 4);
    }
    textoCentro(ctx, precoTxt, sx + sw / 2, sy + sh - 68, `800 76px ${FONTE}`, texto);

    // Nome da loja, discreto, no canto de baixo à esquerda
    if (d.loja) {
      ctx.font = `700 36px ${FONTE}`;
      const nome = quebrarLinhas(ctx, d.loja.toUpperCase(), sx - 120, 1)[0];
      const nw = ctx.measureText(nome).width + 50;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      retanguloArredondado(ctx, 60, H - 60 - 70, nw, 70, 35);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(nome, 85, H - 60 - 35);
    }
    return canvas;
  }

  // Carrega a foto para o canvas. Fotos da própria loja (/imagens/...) não "sujam" o canvas;
  // de outro endereço, só se ele permitir (CORS). Sem foto, a arte sai sem ela.
  function carregarFoto(url) {
    return new Promise((resolve) => {
      if (!url || typeof Image === 'undefined') return resolve(null);
      const img = new Image();
      if (/^https?:\/\//i.test(url) && typeof location !== 'undefined' && !url.startsWith(location.origin)) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function nomeArquivo(d, formato) {
    const base = String(d.sku || d.id || 'produto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'produto';
    return `${formato}-${base}.png`;
  }

  return {
    STORY,
    FEED,
    FAIXA_STORY,
    CHAMADA_FEED,
    COR_PADRAO,
    formatarPreco,
    limparEndereco,
    linkProduto,
    precosDoProduto,
    tamanhosDisponiveis,
    nomeDoModelo,
    dadosDoProduto,
    montarLegenda,
    lerCor,
    corDoTexto,
    quebrarLinhas,
    desenharStory,
    desenharFeed,
    carregarFoto,
    nomeArquivo,
  };
});
