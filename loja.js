// Dados da loja de cada empresa (nome, textos da vitrine, logo e tipo de loja), guardados
// na tabela `configuracoes` do banco da própria empresa e editados no painel.
// As páginas (index.html e admin) saem do servidor já com os textos da loja: os
// elementos marcados com data-loja="campo" recebem o valor, e window.LOJA leva os
// mesmos dados para os scripts.

const CAMPOS_TEXTO = {
  nome: 100,
  marca: 30,
  complemento: 40,
  titulo: 120,
  chamada: 120,
  descricao: 300,
  sobre_titulo: 80,
  sobre: 2000,
};
// Tipo de loja (loja_nicho): troca os campos do produto e os textos de cada nicho.
//   oculos: provador virtual, medidas da armação, formato da lente, 🕶️ nas mensagens.
//   roupas: tamanhos (cada tamanho com o seu estoque), cor, tecido e categoria.
//   geral: só os campos comuns.
// Bancos de antes do nicho seguem o loja_oculos ('1' = oculos, '0' = geral).
// loja.oculos continua existindo (= nicho oculos) para quem só lê ele.
// Provador Virtual (loja_provador): chave de Configurações > Dados da loja, ligada por
// padrão. Desligada, a vitrine esconde o card, o pop-up e o botão "Provar virtualmente";
// as fotos (inclusive a foto 4 do provador) continuam salvas para religar depois.
const NICHOS = ['oculos', 'roupas', 'geral'];
// Visual da vitrine (loja_visual, Configurações > Dados da loja):
//   padrao: a vitrine de sempre (todas as lojas).
//   expedicao: o visual "expedição" da Nix (vitrine-expedicao.css/.js por cima da vitrine
//   de sempre: fundo grafite, dourado, início com chamada e estilos, cards com botão,
//   produto e maleta escuros). Só a Nix (empresa padrão) começa nele; as outras lojas
//   só mudam se alguém escolher no painel.
const VISUAIS = ['padrao', 'expedicao'];
// Imagens do site (loja_imagens_vitrine, Configurações > Imagens do site), usadas pelo visual
// expedição: a foto da chamada ("hero") e a de cada card de "Explore por estilo"
// ("genero:FEMININO", "formato:QUADRADO", "busca:polarizado"...). Cada uma guarda:
//   url: /imagens/<id> (enviada no painel ou uma foto de produto); vazia = foto automática
//   modo: "recorte" (o fundo branco da foto sai e o óculos fica inteiro), "solta" (imagem já
//   sem fundo, como um PNG, usada do jeito que veio) ou "cheia" (ocupa o card ou o topo)
// "logo" é a logo do topo (vazia = a padrão da empresa, a da Nix em logo-nix-expedicao.png).
// "fundo:estilos" é a foto de fundo dos cards de estilo (vazia = a selva padrão, fundo-selva.jpg).
//   zoom (50 a 300, em %) e x/y (-50 a 50, deslocamento em % do espaço da foto).
// O que não for válido é ignorado; sem nada salvo, a vitrine usa as fotos automáticas.
const MAX_IMAGENS_VITRINE = 60;
const CHAVE_IMAGEM_VITRINE = /^(hero|genero:[A-Z]{1,20}|formato:[^<>"'&\u0000-\u001f]{1,40}|busca:[a-z]{1,20}|fundo:estilos|logo)$/;
// Rastreamento (Configurações > Rastreamento, ver rastreamento.js): loja_gtm_id (contêiner do
// GTM, vai para a vitrine) e loja_meta_pixel (Pixel ID). O token da CAPI fica em
// meta_capi_token, cifrado: aqui só se sabe SE ele existe (capi_ativo), nunca o valor.
const { lerIdGtm, lerPixelId, snippetGtm } = require('./rastreamento');
// Instagram da loja (loja_instagram), de Configurações > Dados da loja: guardado só o
// usuário, sem @ (aceita "@loja", "loja" ou o link do perfil). Vazio = sem botão.
// O botão de WhatsApp do topo usa o número de pedidos (whatsapp_number); sem número, some.
// Produtos por linha na vitrine (loja_colunas_celular / loja_colunas_computador), de
// Configurações > Dados da loja. Padrão 3 no celular e 4 no computador (como sempre foi).
// No tablet (de 640px até 1023px) a vitrine usa o do celular, com no mínimo 3 e no
// máximo o do computador, para os cards não ficarem enormes nem espremidos.
const COLUNAS = {
  celular: { min: 1, max: 4, padrao: 3 },
  computador: { min: 2, max: 6, padrao: 4 },
};

// Textos de hoje da Nix Glasses: a empresa padrão continua igual sem mexer em nada.
const PADRAO_NIX = {
  nome: 'Nix Glasses',
  marca: 'NIX',
  complemento: 'Glasses',
  titulo: 'Nix Glasses - Óculos de Sol Premium',
  chamada: 'Óculos que definem seu estilo',
  descricao: 'Design exclusivo, qualidade premium e proteção UV400. Escolha os modelos e prove em casa.',
  sobre_titulo: 'A Nix Glasses',
  sobre: [
    'Fundada com a paixão por design e proteção ocular, a Nix Glasses nasceu para oferecer óculos de sol que unem estilo, qualidade e tecnologia.',
    'Todos nossos modelos possuem lentes com proteção UV400, armações em acetato italiano ou metal premium, e passam por rigoroso controle de qualidade.',
    'Trabalhamos com o sistema de maleta: você experimenta em casa, escolhe seus favoritos e finaliza o pedido pelo WhatsApp.',
  ].join('\n\n'),
  nicho: 'oculos',
  oculos: true,
  provador: true,
  colunas_celular: COLUNAS.celular.padrao,
  colunas_computador: COLUNAS.computador.padrao,
  instagram: '',
  whatsapp: '',
  visual: 'expedicao',
  // Logo do topo no visual expedição (a logo da Nix, branca e sem fundo). Trocável em
  // Configurações > Imagens do site (lugar "logo").
  logo_topo: '/logo-nix-expedicao.png',
  // Foto da chamada (topo) no visual expedição: o T-rex explorador da Nix, arte original.
  // Trocável em Configurações > Imagens do site (lugar "hero").
  banner_topo: '/banner-trex-nix.jpg',
};

// Textos de partida das lojas que não são de óculos (só onde a empresa não escreveu os
// seus). Loja física: o cliente escolhe na vitrine, manda o pedido pelo WhatsApp e retira
// na loja ou recebe em casa. Nada de "maleta" ou "prove em casa", que são da Nix.
const TEXTOS_ROUPAS = {
  chamada: 'Moda pronta para você',
  descricao: 'Escolha as peças e os tamanhos na vitrine e mande o pedido pelo WhatsApp. Retire na loja ou receba em casa.',
  sobre: 'Escolha as peças e os tamanhos na nossa vitrine e envie o pedido pelo WhatsApp. Um vendedor confirma com você na hora, e você retira na loja ou recebe em casa.',
};
const TEXTOS_GERAL = {
  chamada: 'Escolha seus favoritos',
  descricao: 'Escolha os produtos na vitrine e mande o pedido pelo WhatsApp. Retire na loja ou receba em casa.',
  sobre: 'Escolha os produtos na nossa vitrine e envie o pedido pelo WhatsApp. Um vendedor confirma com você na hora, e você retira na loja ou recebe em casa.',
};

function lojaPadrao(empresa) {
  if ((empresa.padrao || empresa.legado) && (!empresa.nome || empresa.nome === PADRAO_NIX.nome)) return { ...PADRAO_NIX };
  const nome = empresa.nome || empresa.slug;
  const [primeira, ...resto] = nome.split(/\s+/);
  return {
    nome,
    marca: primeira.toUpperCase().slice(0, CAMPOS_TEXTO.marca),
    complemento: resto.join(' ').slice(0, CAMPOS_TEXTO.complemento),
    titulo: nome,
    chamada: 'Escolha seus favoritos',
    descricao: 'Monte sua maleta com os produtos que quiser e finalize o pedido pelo WhatsApp.',
    sobre_titulo: 'Sobre nós',
    sobre: 'Trabalhamos com o sistema de maleta: você escolhe os produtos, recebe em casa e finaliza o pedido pelo WhatsApp.',
    nicho: 'geral',
    oculos: false,
    provador: true,
    colunas_celular: COLUNAS.celular.padrao,
    colunas_computador: COLUNAS.computador.padrao,
    instagram: '',
    whatsapp: '',
    visual: 'padrao',
    logo_topo: '',
    banner_topo: '',
  };
}

// Usuário do Instagram a partir do que a loja digitou: '' (vazio), o usuário sem @, ou
// null quando não dá para entender (caracteres que o Instagram não aceita).
function lerInstagram(v) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return null;
  let t = v.trim();
  if (!t) return '';
  const link = t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/([^/?#\s]+)\/?(?:[?#].*)?$/i);
  if (link) t = link[1];
  t = t.replace(/^@/, '');
  if (!/^[A-Za-z0-9._]{1,30}$/.test(t) || /^\.|\.$|\.\./.test(t)) return null;
  return t.toLowerCase();
}

// Número de produtos por linha válido para o aparelho ('celular' ou 'computador'), ou null.
function lerColunas(aparelho, v) {
  const { min, max } = COLUNAS[aparelho];
  const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : v;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

// Colunas da grade da vitrine em cada largura de tela.
function colunasVitrine(loja) {
  const celular = lerColunas('celular', loja.colunas_celular) || COLUNAS.celular.padrao;
  const computador = lerColunas('computador', loja.colunas_computador) || COLUNAS.computador.padrao;
  return { celular, tablet: Math.min(computador, Math.max(celular, 3)), computador };
}

function lerVisual(v) {
  return VISUAIS.includes(v) ? v : null;
}

function numeroEntre(v, min, max, padrao) {
  const n = Number(v);
  if (v === undefined || v === null || v === '' || !Number.isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// Aceita o objeto ou o texto JSON salvo. Devolve só as entradas válidas ({} se nada vale).
// Com `estrito`, devolve null quando alguma entrada não vale (para o painel avisar).
function lerImagensVitrine(v, estrito = false) {
  let obj = v;
  if (typeof v === 'string') {
    try { obj = JSON.parse(v); } catch { return estrito ? null : {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return estrito ? null : {};
  const saida = {};
  const chaves = Object.keys(obj);
  if (estrito && chaves.length > MAX_IMAGENS_VITRINE) return null;
  for (const chave of chaves.slice(0, MAX_IMAGENS_VITRINE)) {
    const item = obj[chave];
    const url = item && typeof item === 'object' ? String(item.url || '') : null;
    const valido = CHAVE_IMAGEM_VITRINE.test(chave) && url !== null && (url === '' || /^\/imagens\/[0-9a-f]{32}$/.test(url));
    if (!valido) {
      if (estrito) return null;
      continue;
    }
    saida[chave] = {
      url,
      modo: ['cheia', 'solta'].includes(item.modo) ? item.modo : 'recorte',
      zoom: numeroEntre(item.zoom, 50, 300, 100),
      x: numeroEntre(item.x, -50, 50, 0),
      y: numeroEntre(item.y, -50, 50, 0),
    };
  }
  return saida;
}

function lerNicho(v) {
  return NICHOS.includes(v) ? v : null;
}

// Texto de uma linha (ou com parágrafos, no "sobre"), sem espaços sobrando.
function limparTextoLoja(campo, v) {
  if (typeof v !== 'string') return null;
  const max = CAMPOS_TEXTO[campo];
  const t = campo === 'sobre'
    ? v.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n\n')
    : v.trim().replace(/\s+/g, ' ');
  return t.slice(0, max);
}

// Junta o que está salvo no banco (chaves loja_*) com os padrões da empresa.
function montarLoja(empresa, linhas) {
  const loja = lojaPadrao(empresa);
  const salvo = new Map(linhas.map((r) => [r.chave, r.valor]));
  const oculosAntigo = salvo.get('loja_oculos');
  if (oculosAntigo === '1' || oculosAntigo === '0') loja.nicho = oculosAntigo === '1' ? 'oculos' : 'geral';
  loja.nicho = lerNicho(salvo.get('loja_nicho')) || loja.nicho;
  if (loja.nicho === 'roupas') Object.assign(loja, TEXTOS_ROUPAS);
  else if (loja.nicho === 'geral' && !empresa.legado) Object.assign(loja, TEXTOS_GERAL);
  for (const campo of Object.keys(CAMPOS_TEXTO)) {
    const v = salvo.get('loja_' + campo);
    if (v) loja[campo] = v;
  }
  loja.oculos = loja.nicho === 'oculos';
  loja.provador = salvo.get('loja_provador') !== '0';
  // Modo simples (loja_modo_simples, Configurações > Dados da loja): esconde as abas da Nix
  // (Encomendas, Pedidos do fornecedor, Acessórios, Acerto de Maleta) e troca "maleta"/"prove em
  // casa" por "pedido"/"vitrine" no painel e na vitrine. Sem escolha salva: ligado nas lojas que
  // não são de óculos e desligado nas de óculos.
  const simples = salvo.get('loja_modo_simples');
  loja.modo_simples = simples === '1' || simples === '0' ? simples === '1' : loja.nicho !== 'oculos';
  for (const aparelho of Object.keys(COLUNAS)) {
    loja['colunas_' + aparelho] = lerColunas(aparelho, salvo.get('loja_colunas_' + aparelho)) || COLUNAS[aparelho].padrao;
  }
  loja.visual = lerVisual(salvo.get('loja_visual')) || loja.visual || 'padrao';
  loja.imagens_vitrine = lerImagensVitrine(salvo.get('loja_imagens_vitrine'));
  loja.instagram = lerInstagram(salvo.get('loja_instagram')) || '';
  loja.whatsapp = String(salvo.get('whatsapp_number') || '').replace(/\D/g, '');
  loja.logo = salvo.get('loja_logo') || '';
  loja.gtm_id = lerIdGtm(salvo.get('loja_gtm_id')) || '';
  loja.meta_pixel = lerPixelId(salvo.get('loja_meta_pixel')) || '';
  loja.capi_ativo = !!(loja.meta_pixel && salvo.get('meta_capi_token'));
  return loja;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// JSON seguro dentro de <script>: nada de "</script>" nem "<!--" vindo dos textos.
function jsonParaScript(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

// Com 4 por linha no celular o card fica estreito: o selo (Disponível/Encomenda) diminui para caber.
const SELO_APERTADO = ' @media (max-width: 639px) { #catalogoGrid .selo-card { font-size: 7px; letter-spacing: 0; padding: 0.0625rem 0.25rem; gap: 0.125rem; } }';

function renderizarPagina(html, loja) {
  let out = html.replace(
    /(<(\w+)\b[^>]*?\sdata-loja="(\w+)"(?:\s+data-loja-sufixo="([^"]*)")?[^>]*>)[^<]*(<\/\2>)/g,
    (m, abre, tag, campo, sufixo, fecha) =>
      (campo in CAMPOS_TEXTO ? abre + escapeHtml(loja[campo]) + (sufixo || '') + fecha : m)
  );
  out = out.replace(
    /(<div\b[^>]*\sdata-loja-paragrafos="sobre"[^>]*>)[\s\S]*?(<\/div>)/,
    (m, abre, fecha) => abre + loja.sobre.split('\n\n')
      .map((p, i, todos) => `<p${i < todos.length - 1 ? ' class="mb-4"' : ''} style="color:var(--nix-muted)">${escapeHtml(p)}</p>`)
      .join('') + fecha
  );
  out = out.replace(/\salt="NIX"/g, ` alt="${escapeHtml(loja.marca)}"`);
  const publico = { nome: loja.nome, marca: loja.marca, oculos: loja.oculos, nicho: loja.nicho,
    instagram: loja.instagram || '', whatsapp: loja.whatsapp || '', provador: loja.provador !== false };
  const vitrine = out.includes('id="catalogoGrid"');
  // Logo do topo do visual expedição: a enviada em Imagens do site ou a padrão da empresa
  if (vitrine && loja.visual === 'expedicao') {
    const logo = (loja.imagens_vitrine && loja.imagens_vitrine.logo && loja.imagens_vitrine.logo.url) || loja.logo_topo || '';
    if (logo) publico.logo_topo = logo;
  }
  // Rastreamento só na vitrine (o painel nunca leva GTM): a vitrine só precisa saber se o
  // servidor repete os eventos na CAPI (nada de token ou segredo aqui).
  if (vitrine) publico.capi = !!loja.capi_ativo;
  // Modo simples só vai quando foge do padrão do nicho (as páginas da Nix ficam iguais)
  if (typeof loja.modo_simples === 'boolean' && loja.modo_simples !== (loja.nicho !== 'oculos')) publico.modo_simples = loja.modo_simples;
  // Painel: endereço público da loja (link do produto nas legendas e script do WhatsApp)
  if (loja.endereco) publico.endereco = loja.endereco;
  // A grade da vitrine já sai com as colunas da loja (sem pular de 3 para outro número)
  const c = colunasVitrine(loja);
  const estilo = vitrine
    ? `  <style>:root { --colunas-celular: ${c.celular}; --colunas-tablet: ${c.tablet}; --colunas-computador: ${c.computador}; }${c.celular >= 4 ? SELO_APERTADO : ''}</style>\n`
    : '';
  // Visual "expedição" (só a Nix por padrão): a folha e o script vão por cima da vitrine
  // de sempre, e a classe no <body> liga as regras. As outras lojas não recebem nada disso.
  const expedicao = vitrine && loja.visual === 'expedicao';
  // Imagens escolhidas em Configurações > Imagens do site (só o visual expedição usa)
  if (expedicao && loja.imagens_vitrine && Object.keys(loja.imagens_vitrine).length) publico.imagens = loja.imagens_vitrine;
  // Sem foto da chamada escolhida, vai o banner padrão da empresa (foto cheia)
  if (expedicao && loja.banner_topo && !(loja.imagens_vitrine && loja.imagens_vitrine.hero)) {
    publico.imagens = Object.assign({}, publico.imagens, { hero: { url: loja.banner_topo, modo: 'cheia', zoom: 100, x: 0, y: 0 } });
  }
  if (expedicao) {
    out = out.replace(/<body\b([^>]*)\sclass="([^"]*)"/, (m, antes, classes) => `<body${antes} class="${classes} visual-expedicao"`);
    out = out.replace('</head>', '  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&display=swap">\n  <link rel="stylesheet" href="/vitrine-expedicao.css">\n</head>');
    out = out.replace('</body>', '  <script src="/imagens-site.js"></script>\n  <script src="/vitrine-expedicao.js"></script>\n</body>');
  }
  out = out.replace('</head>', `${estilo}  <script>window.LOJA = ${jsonParaScript(publico)};</script>\n</head>`);
  // GTM: o script o mais alto possível no <head> e o <noscript> logo depois do <body>.
  // A vitrine cria o dataLayer antes (no <head>, em rastreamento-vitrine.js).
  const gtm = vitrine ? snippetGtm(loja.gtm_id) : null;
  if (gtm) {
    out = out.replace(/<head>\n?/, (m) => m + gtm.head);
    out = out.replace(/<body\b[^>]*>/, (m) => m + gtm.body);
  }
  return out;
}

module.exports = { CAMPOS_TEXTO, NICHOS, VISUAIS, lerVisual, lerImagensVitrine, MAX_IMAGENS_VITRINE, lerInstagram, COLUNAS, lerColunas, colunasVitrine, PADRAO_NIX, lojaPadrao, lerNicho, limparTextoLoja, montarLoja, renderizarPagina, escapeHtml };
