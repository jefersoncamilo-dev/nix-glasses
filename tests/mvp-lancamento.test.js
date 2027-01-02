// Lançamento do temcatalogo para lojas físicas (MVP de validação no tráfego pago):
//   1. Melhoria automática da foto no envio e grade 4:5 nos cards da vitrine;
//   2. Gerador de Post e Story (canvas) + legenda pronta no painel;
//   3. Modo simples (chave em Dados da loja, padrão ligado fora da óculos) e cadastro express;
//   4. Selo "Pronta-entrega" e "Retirar na loja" no checkout;
//   5. Script do WhatsApp Business com o endereço da loja;
//   6. Landing page na raiz (dois planos) com leads no painel master.
// Na loja de óculos (Nix), abas e textos de maleta continuam (modo simples desligado) e os
// testes de antes continuam valendo.
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const h = require('./helpers');
const G = require('../admin/gerador-arte');
const leads = require('../leads');
const { montarLoja, renderizarPagina, PADRAO_NIX } = require('../loja');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const VITRINE = ler('index.html');
const ADMIN = ler('admin/index.html');
const MVP = ler('admin/mvp-lojista.js');
const MASTER = ler('master/index.html');
const LANDING = ler('landing.html');

after(h.fecharBanco);

// Canvas de mentira: guarda o tamanho e os textos escritos
function canvasFalso() {
  const textos = [];
  const ctx = new Proxy({
    measureText: (t) => ({ width: String(t).length * 20 }),
    fillText: (t) => textos.push(String(t)),
  }, { get: (alvo, k) => (k in alvo ? alvo[k] : () => {}), set: (alvo, k, v) => { alvo[k] = v; return true; } });
  return { width: 0, height: 0, textos, getContext: () => ctx };
}

describe('Entrega 1: melhoria automática da foto e grade 4/5', () => {
  it('filtro leve de luz e nitidez na compressão (1600px), com plano B pixel a pixel para o Safari', () => {
    assert.match(ADMIN, /const FILTRO_FOTO = 'brightness\(1\.06\) contrast\(1\.08\) saturate\(1\.05\)';/);
    assert.match(ADMIN, /ctx\.filter = FILTRO_FOTO;/);
    assert.match(ADMIN, /function filtrarPixels\(ctx, w, h\)/);
    assert.match(ADMIN, /const LADO_MAX_IMAGEM = 1600;/);
    // Fora do filtro: imagem de anúncio e a foto 4 (PNG recortado) do Provador Virtual
    assert.match(ADMIN, /prepararImagem\(formAnuncio\.imagem, \{ melhorar: false \}\)/);
    assert.match(ADMIN, /prepararImagem\(file, \{ melhorar: !\(i === 3 && nichoPainel\(\) === 'oculos'\) \}\)/);
  });

  it('dica acima das fotos e cards da vitrine em 4:5 com object-fit cover', () => {
    assert.match(ADMIN, /💡 Tire a foto perto da luz \(sem zoom\) — o sistema ajusta o brilho automaticamente\./);
    assert.ok(ADMIN.indexOf('id="dicaFotoLuz"') < ADMIN.indexOf('id="slotsFotos"'));
    assert.match(VITRINE, /\.card-produto \.foto-moldura \{ aspect-ratio: 4 \/ 5; \}/);
    assert.match(VITRINE, /\.card-produto \.foto-moldura img \{ object-fit: cover; object-position: center; \}/);
  });
});

describe('Entrega 2: gerador de Post e Story', () => {
  const todos = [
    { id: 1, nome: 'Vestido Floral - M', codigo_sku: 'VEST-M', preco_venda: '129.90', tamanho: 'M', grade: 'VEST', estoque: 2, status: 'DISPONIVEL', imagem_url: '/imagens/a' },
    { id: 2, nome: 'Vestido Floral - P', codigo_sku: 'VEST-P', preco_venda: '129.90', tamanho: 'P', grade: 'VEST', estoque: 1, status: 'DISPONIVEL' },
    { id: 3, nome: 'Vestido Floral - GG', codigo_sku: 'VEST-GG', preco_venda: '129.90', tamanho: 'GG', grade: 'VEST', estoque: 0, status: 'ESGOTADO' },
    { id: 4, nome: 'Vestido Floral - G', codigo_sku: 'VEST-G', preco_venda: '129.90', tamanho: 'G', grade: 'VEST', estoque: 3, status: 'DISPONIVEL', arquivado: true },
  ];

  it('tamanhos em estoque do modelo, em ordem, sem esgotado nem arquivado', () => {
    assert.deepEqual(G.tamanhosDisponiveis(todos[0], todos), ['P', 'M']);
    assert.deepEqual(G.tamanhosDisponiveis({ id: 9, tamanho: '38', estoque: 1 }, []), ['38']);
    assert.deepEqual(G.tamanhosDisponiveis({ id: 9, estoque: 1 }, []), []);
  });

  it('legenda com nome, preço, tamanhos e link direto do produto', () => {
    const d = G.dadosDoProduto(todos[0], todos, { loja: 'Boutique Ana', endereco: 'https://ana.temcatalogo.com.br/' });
    assert.equal(d.nome, 'Vestido Floral', 'o " - M" do tamanho sai do nome');
    assert.equal(d.link, 'https://ana.temcatalogo.com.br/?produto=1');
    const legenda = G.montarLegenda(d);
    assert.match(legenda, /Vestido Floral/);
    assert.match(legenda, /R\$ 129,90/);
    assert.match(legenda, /Tamanhos em estoque: P, M/);
    assert.match(legenda, /https:\/\/ana\.temcatalogo\.com\.br\/\?produto=1/);
  });

  it('promoção com preço promocional: "de ... por ..." na legenda', () => {
    const d = G.dadosDoProduto({ id: 5, nome: 'Bolsa', preco_venda: '200', preco_promocional: '150', anuncio_id: 1, estoque: 1 }, [], { endereco: 'x.com.br' });
    assert.equal(d.preco, 150);
    assert.equal(d.precoNormal, 200);
    assert.match(G.montarLegenda(d), /De R\$ 200,00 por R\$ 150,00/);
    // Sem a promoção marcada, o preço promocional não vale
    assert.equal(G.dadosDoProduto({ id: 5, nome: 'Bolsa', preco_venda: '200', preco_promocional: '150', estoque: 1 }, []).preco, 200);
  });

  it('Story 1080x1920 com a faixa de pronta-entrega; Feed 1080x1080 com "Disponível hoje"', () => {
    const d = G.dadosDoProduto(todos[0], todos, { loja: 'Boutique Ana', endereco: 'ana.temcatalogo.com.br', cor: '#ffffff' });
    const story = G.desenharStory(canvasFalso(), d, null);
    assert.equal(story.width, 1080);
    assert.equal(story.height, 1920);
    assert.ok(story.textos.includes('⚡ Pronta-entrega na loja | Peça pelo link'));
    assert.ok(story.textos.includes('BOUTIQUE ANA'), 'nome da loja no topo');
    assert.ok(story.textos.includes('R$ 129,90'));
    assert.ok(story.textos.some((t) => /Tamanhos: P · M/.test(t)));
    const feed = G.desenharFeed(canvasFalso(), d, null);
    assert.equal(feed.width, 1080);
    assert.equal(feed.height, 1080);
    assert.ok(feed.textos.includes('Disponível hoje'));
    assert.ok(feed.textos.includes('R$ 129,90'));
  });

  it('texto legível sobre a cor da loja e nome de arquivo limpo', () => {
    assert.equal(G.corDoTexto('#161616'), '#ffffff');
    assert.equal(G.corDoTexto('#fde68a'), '#161616');
    assert.equal(G.lerCor('vermelho'), null);
    assert.equal(G.nomeArquivo({ sku: 'VEST Ção/01' }, 'story'), 'story-vest-cao-01.png');
  });

  it('botão "📲 Gerar Post e Story" na lista de produtos e no modal; gerador carregado no painel', () => {
    assert.equal((ADMIN.match(/onclick="abrirGeradorArte\(\$\{Number\(p\.id\)\}\)"/g) || []).length, 2, 'nas duas linhas da lista (modelo e produto)');
    assert.match(ADMIN, /id="btnGerarStoryModal"[^>]*>📲 Gerar Post e Story</);
    assert.match(ADMIN, /<script src="\/admin\/gerador-arte\.js"><\/script>\s*<script src="\/admin\/mvp-lojista\.js"><\/script>/);
    assert.match(ADMIN, /globalThis\.MVP\?\.depoisDeSalvar\?\.\(Number\(id \|\| salvo\.id\), carregarProdutos\(\)\)/);
    assert.match(MVP, /Copiar Legenda/);
    assert.match(MVP, /Legenda Pronta \(Copiar e Colar\)/);
    // Zero dependência externa: nada de import, CDN ou biblioteca no gerador
    assert.doesNotMatch(ler('admin/gerador-arte.js'), /\brequire\(|^\s*import |cdn\.|unpkg|jsdelivr|fetch\(/m);
  });
});

describe('Entrega 3: modo simples e cadastro express', () => {
  it('esconde só as abas da Nix e só fora da loja de óculos', () => {
    for (const aba of ['encomendas', 'compras', 'acessorios', 'acerto']) assert.match(MVP, new RegExp(`'${aba}'`));
    assert.match(MVP, /const ABAS_DA_NIX = \['encomendas', 'compras', 'acessorios', 'acerto'\];/);
    assert.match(MVP, /window\.LOJA\.modo_simples : nicho\(\) !== 'oculos'\);/);
    assert.match(ADMIN, /globalThis\.MVP\?\.aplicarModo\?\.\(nicho\);/);
  });

  it('troca "maleta" e "prove em casa" por "pedido" e "vitrine"', () => {
    const sandbox = {};
    // Só a função de troca, fora do navegador
    const trocas = MVP.match(/const TROCAS = (\[[\s\S]*?\n {2}\]);/)[1];
    const trocar = new Function(`const TROCAS = ${trocas}; return (t) => TROCAS.reduce((a, [re, n]) => a.replace(re, n), t);`)();
    assert.equal(trocar('Acerto de Maleta'), 'Acerto do pedido');
    assert.equal(trocar('Escolha e prove em casa'), 'Escolha e peça pela vitrine');
    assert.equal(trocar('3 peças na maleta'), '3 peças no pedido');
    assert.equal(trocar('Enviar maleta'), 'Enviar pedido');
    assert.equal(trocar('Relatório das maletas'), 'Relatório dos pedidos');
    assert.equal(trocar('Produtos'), 'Produtos');
    assert.deepEqual(sandbox, {});
  });

  it('textos padrão da vitrine sem "maleta" nas lojas que não são de óculos; Nix igual', () => {
    const geral = montarLoja({ slug: 'loja', padrao: false, nome: 'Loja X' }, []);
    const roupas = montarLoja({ slug: 'loja', padrao: false, nome: 'Loja X' }, [{ chave: 'loja_nicho', valor: 'roupas' }]);
    for (const loja of [geral, roupas]) {
      assert.doesNotMatch(`${loja.chamada} ${loja.descricao} ${loja.sobre}`, /maleta|prove em casa|provar em casa/i, loja.nicho);
      assert.match(loja.descricao, /pedido/);
    }
    const nix = montarLoja({ slug: 'nix', padrao: true, legado: true, nome: '' }, []);
    assert.equal(nix.descricao, PADRAO_NIX.descricao);
    assert.equal(nix.sobre, PADRAO_NIX.sobre);
    // Texto escrito pela loja continua valendo
    assert.equal(montarLoja({ slug: 'l', nome: 'L' }, [{ chave: 'loja_descricao', valor: 'Meu texto' }]).descricao, 'Meu texto');
  });

  it('chave "Modo simples" em Dados da loja: padrão ligado fora da óculos, escolha salva vale mais', () => {
    const loja = (nicho, valor) => montarLoja({ slug: 'l', nome: 'L' }, [{ chave: 'loja_nicho', valor: nicho }, ...(valor ? [{ chave: 'loja_modo_simples', valor }] : [])]);
    assert.equal(loja('oculos').modo_simples, false);
    assert.equal(loja('roupas').modo_simples, true);
    assert.equal(loja('oculos', '1').modo_simples, true);
    assert.equal(loja('geral', '0').modo_simples, false);
    // window.LOJA só leva a chave quando ela foge do padrão (a página da Nix fica igual)
    const lojaJs = (html) => html.match(/<script>window\.LOJA = (.*?);<\/script>/)[1];
    assert.doesNotMatch(lojaJs(renderizarPagina(ADMIN, loja('oculos'))), /modo_simples/);
    assert.match(renderizarPagina(ADMIN, loja('oculos', '1')), /"modo_simples":true/);
    assert.match(renderizarPagina(VITRINE, loja('geral', '0')), /"modo_simples":false/);
    assert.match(ADMIN, /id="loja_modo_simples"/);
  });

  it('cadastro express: Foto, Nome, Preço e Tamanhos no topo, "Mais opções" e "Salvar e Gerar Story"', () => {
    assert.match(ADMIN, /id="btnSalvarGerarStory"[^>]*>Salvar e Gerar Story</);
    assert.match(MVP, /Mais opções/);
    assert.match(MVP, /const CAMPOS_AVANCADOS = \['codigo_sku', 'nome_curto', 'preco_custo', 'fornecedor', 'codigo_fornecedor', 'nome_fornecedor', 'link_fornecedor', 'estilo', 'disponibilidade'\];/);
    assert.match(MVP, /ligarExpress\(novo\);/, 'produto novo, em todas as lojas');
    assert.match(ADMIN, /globalThis\.MVP\?\.antesDeSalvar\?\.\(id\);/);
  });
});

describe('Entregas 4 e 5: vitrine, checkout e script do WhatsApp (páginas)', () => {
  it('selo de pronta-entrega e escolha de retirada (o script mostra em todas as lojas)', () => {
    assert.match(VITRINE, /<p id="seloProntaEntrega" class="selo-pronta-entrega hidden">⚡ Pronta-entrega na loja \| Retire hoje ou receba rápido<\/p>/);
    assert.match(VITRINE, /<div id="formaEntrega" class="hidden /);
    assert.match(VITRINE, /value="RETIRADA"[^>]*checked> Retirar na loja/);
    assert.match(VITRINE, /value="ENTREGA"[^>]*> Receber em casa \(Entrega\)/);
    assert.match(VITRINE, /globalThis\.LOJA\.modo_simples : NICHO !== 'oculos';/);
    assert.match(VITRINE, /document\.getElementById\('seloProntaEntrega'\)\.classList\.remove\('hidden'\);\n    document\.getElementById\('formaEntrega'\)\.classList\.remove\('hidden'\);/);
    assert.match(VITRINE, /if \(!MODO_PEDIDO\) document\.querySelector\('input\[name="formaEntrega"\]\[value="ENTREGA"\]'\)\.checked = true;/, 'a Nix começa em Receber em casa');
    assert.match(VITRINE, /msg \+= `📦 Forma: Retirar na loja\\n`;/);
  });

  it('com os dados da Nix, as páginas continuam iguais ao arquivo (só ganham window.LOJA)', () => {
    for (const p of ['index.html', 'admin/index.html']) {
      const out = renderizarPagina(ler(p), PADRAO_NIX);
      assert.doesNotMatch(out.match(/<script>window\.LOJA = (.*?);<\/script>/)[1], /endereco/, p);
    }
  });

  it('painel recebe o endereço da loja no window.LOJA; card do passo final com Copiar Texto', () => {
    const out = renderizarPagina(ADMIN, { ...montarLoja({ slug: 'ana', nome: 'Ana' }, []), endereco: 'ana.temcatalogo.com.br' });
    assert.match(out, /"endereco":"ana\.temcatalogo\.com\.br"/);
    assert.match(ADMIN, /Passo Final: Ative o Atendimento Instantâneo \(Sem Robô\)/);
    assert.match(ADMIN, /id="btnCopiarScript"[^>]*>Copiar Texto</);
    assert.match(ADMIN, /WhatsApp Business<\/strong> &gt; <strong>Ferramentas Comerciais<\/strong> &gt; <strong>Mensagem de Saudação/);
    // Logo abaixo do número do WhatsApp
    assert.ok(ADMIN.indexOf('id="cardScriptWhatsapp"') > ADMIN.indexOf('id="btnSalvarWhatsapp"'));
    assert.ok(ADMIN.indexOf('id="cardScriptWhatsapp"') < ADMIN.indexOf('Dados da loja</h4>'));
    assert.match(MVP, /👉 https:\/\/\$\{host\}/);
  });
});

describe('Entrega 6: leads da landing (regras)', () => {
  const ok = { nome_loja: ' Boutique  da Ana ', whatsapp: '(11) 98888-7777', segmento: 'roupas', modalidade: 'SETUP_VIP', email: 'Ana@Email.com' };

  it('lê o formulário e normaliza', () => {
    const { lead } = leads.lerLead(ok);
    assert.deepEqual(lead, { nome_loja: 'Boutique da Ana', whatsapp: '5511988887777', segmento: 'roupas', modalidade: 'SETUP_VIP', email: 'ana@email.com', origem: {} });
    assert.equal(leads.lerLead({ ...ok, whatsapp: '+55 11 98888-7777' }).lead.whatsapp, '5511988887777');
  });

  it('recusa o que falta ou está errado', () => {
    assert.match(leads.lerLead({ ...ok, nome_loja: 'a' }).erro, /nome/);
    assert.match(leads.lerLead({ ...ok, whatsapp: '9888' }).erro, /WhatsApp/);
    assert.match(leads.lerLead({ ...ok, segmento: 'sapatos' }).erro, /segmento/);
    assert.match(leads.lerLead({ ...ok, email: 'ana@' }).erro, /e-mail/);
    assert.match(leads.lerLead({ ...ok, modalidade: 'GRATIS' }).erro, /teste grátis ou Setup VIP/);
  });

  it('honeypot preenchido = spam', () => {
    assert.deepEqual(leads.lerLead({ ...ok, site: 'http://spam' }), { spam: true });
  });

  it('limite por IP numa janela de tempo', () => {
    let agora = 0;
    const permitir = leads.criarLimitador({ max: 2, janelaMs: 1000, agora: () => agora });
    assert.equal(permitir('1.1.1.1'), true);
    assert.equal(permitir('1.1.1.1'), true);
    assert.equal(permitir('1.1.1.1'), false);
    assert.equal(permitir('2.2.2.2'), true, 'outro IP não é afetado');
    agora = 1001;
    assert.equal(permitir('1.1.1.1'), true, 'janela nova');
  });

  it('IP real: o último do X-Forwarded-For (o que o proxy do Render acrescenta)', () => {
    assert.equal(leads.ipDaRequisicao({ headers: { 'x-forwarded-for': '6.6.6.6, 9.9.9.9' }, socket: {} }), '9.9.9.9');
    assert.equal(leads.ipDaRequisicao({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), '127.0.0.1');
  });

  it('domínios da landing: padrão é a raiz do temcatalogo', () => {
    assert.deepEqual(leads.lerDominiosLanding(''), ['temcatalogo.com.br', 'www.temcatalogo.com.br']);
    assert.deepEqual(leads.lerDominiosLanding('https://Exemplo.com.br/, www.exemplo.com.br'), ['exemplo.com.br', 'www.exemplo.com.br']);
  });

  it('landing com a headline, o formulário curto e o honeypot', () => {
    assert.match(LANDING, /<h1>Sua vitrine de pronta-entrega <span>em 10 minutos\.<\/span><\/h1>/);
    assert.match(LANDING, /--verde: #059669/);
    assert.match(LANDING, /Cadastra 1 vez, vende no Instagram e WhatsApp/);
    assert.match(LANDING, /Link direto por produto no Instagram/);
    assert.doesNotMatch(LANDING, /barra-fixa|position: fixed/, 'nada flutuando por cima da página no celular');
    assert.match(LANDING, /O cliente quer hoje\. Os aplicativos demoram 7 dias\./);
    assert.doesNotMatch(LANDING, /Shopee/i, 'sem nome de concorrente (revisão da Meta)');
    assert.match(LANDING, /Cadastre a foto no celular: o sistema gera a arte pronta para seus Stories e o link onde o cliente escolhe o produto e manda o pedido fechado no seu WhatsApp\./);
    assert.match(LANDING, /Plano Faça Você Mesmo/);
    assert.match(LANDING, /Setup VIP/);
    assert.match(LANDING, /Recebemos seu pedido de Setup VIP!/);
    assert.match(LANDING, /Nossa equipe vai te chamar no WhatsApp em instantes com o link para você enviar as fotos dos seus produtos/);
    assert.match(LANDING, /R\$ 147 <span>taxa única<\/span>/);
    assert.match(LANDING, /type="radio" name="modalidade" value="TESTE_GRATIS" form="formLead" checked/);
    assert.match(LANDING, /type="radio" name="modalidade" value="SETUP_VIP" form="formLead"/);
    assert.match(LANDING, /R\$ 39,90\/mês/);
    assert.match(LANDING, /Novo pedido\*/, 'simulador com a mensagem do WhatsApp');
    assert.match(LANDING, /📦 Forma: Retirar na loja/);
    for (const campo of ['nome_loja', 'whatsapp', 'segmento', 'modalidade', 'email', 'site']) assert.match(LANDING, new RegExp(`name="${campo}"`));
    for (const seg of ['roupas', 'geral', 'oculos']) assert.match(LANDING, new RegExp(`<option value="${seg}">`));
    assert.match(LANDING, /fetch\('\/api\/lead-cadastro'/);
    assert.doesNotMatch(LANDING, /cdn\.tailwindcss|<script src=/, 'leve: sem script de fora');
    assert.match(MASTER, /Leads da landing/);
  });
});

// Requisição com Host próprio (o fetch do Node não deixa trocar o Host).
function pedir(srv, host, metodo, caminho, { json, token, headers = {} } = {}) {
  const { port } = new URL(srv.base);
  const corpo = json !== undefined ? JSON.stringify(json) : undefined;
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: metodo,
      path: caminho,
      headers: {
        Host: host,
        ...headers,
        ...(corpo !== undefined ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corpo) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        if (/json/.test(res.headers['content-type'] || '')) body = JSON.parse(body);
        resolve({ status: res.statusCode, headers: res.headers, body });
      });
    });
    req.on('error', reject);
    req.end(corpo);
  });
}

describe('servidor: retirada na loja, endereço e landing', () => {
  const LOJA = 'loja.temcatalogo.com.br';
  const MASTER_PASS = 'senha-do-master-123';
  let srv;
  let token;
  let tokenMaster;

  before(async () => {
    await h.pool.query(`DELETE FROM configuracoes WHERE chave IN ('loja_nicho', 'loja_oculos')`).catch(() => {});
    await h.pool.query('DROP TABLE IF EXISTS master_lojas');
    await h.pool.query('DROP TABLE IF EXISTS leads_cadastro');
    srv = await h.iniciarServidor({
      env: { EMPRESA_NIX_DOMINIOS: LOJA, MASTER_USER: 'jefe', MASTER_PASS_HASH: h.hashSenha(MASTER_PASS) },
    });
    const r = await pedir(srv, LOJA, 'POST', '/api/admin/login', { json: { user: h.ADMIN_USER, password: h.ADMIN_PASS } });
    token = r.body.token;
    tokenMaster = (await pedir(srv, 'localhost', 'POST', '/api/master/login', { json: { user: 'jefe', password: MASTER_PASS } })).body.token;
  });
  beforeEach(h.limparBanco);
  after(async () => {
    await h.pool.query(`DELETE FROM configuracoes WHERE chave IN ('loja_nicho', 'loja_oculos')`).catch(() => {});
    if (srv) await srv.parar();
    await h.pool.query('DROP TABLE IF EXISTS master_lojas');
  });

  async function produto(sku) {
    const { rows } = await h.pool.query(
      `INSERT INTO produtos (nome, codigo_sku, preco_custo, preco_venda, estoque) VALUES ($1, $1, 10, 99.9, 3) RETURNING id`, [sku]
    );
    return rows[0].id;
  }
  const nicho = (n) => pedir(srv, LOJA, 'PUT', '/api/admin/loja', { json: { nicho: n }, token });

  it('GET /api/admin/loja traz o endereço da loja', async () => {
    const r = await pedir(srv, LOJA, 'GET', '/api/admin/loja', { token });
    assert.equal(r.status, 200);
    assert.equal(r.body.endereco, LOJA);
  });

  it('loja geral: "Retirar na loja" sem endereço, só nome e WhatsApp', async () => {
    assert.equal((await nicho('geral')).status, 200);
    const id = await produto('R-1');
    const r = await pedir(srv, LOJA, 'POST', '/api/maleta/checkout', {
      json: { produtoIds: [id], itens: [{ id, intencao: 'COMPRA' }], contato: { nome: 'Ana', telefone: '11988887777', forma_entrega: 'RETIRADA' } },
    });
    assert.equal(r.status, 200);
    const { rows: [p] } = await h.pool.query('SELECT endereco, nome FROM pedidos WHERE id = $1', [r.body.pedido.id]);
    assert.equal(p.endereco, 'Retirar na loja');
    const semNome = await pedir(srv, LOJA, 'POST', '/api/maleta/checkout', {
      json: { produtoIds: [id], contato: { telefone: '11988887777', forma_entrega: 'RETIRADA' } },
    });
    assert.equal(semNome.status, 400);
    assert.match(semNome.body.error, /nome e WhatsApp/);
  });

  it('loja geral: "Receber em casa" guarda o endereço como sempre', async () => {
    await nicho('geral');
    const id = await produto('R-2');
    const r = await pedir(srv, LOJA, 'POST', '/api/maleta/checkout', {
      json: { produtoIds: [id], contato: { nome: 'Ana', telefone: '1198888', forma_entrega: 'ENTREGA', rua: 'Rua A', numero: '1', cidade: 'SP' } },
    });
    const { rows: [p] } = await h.pool.query('SELECT endereco FROM pedidos WHERE id = $1', [r.body.pedido.id]);
    assert.equal(p.endereco, 'Rua A, 1 - SP');
  });

  it('loja de óculos (Nix): retirada também vale; pedido sem escolha segue como antes', async () => {
    await nicho('oculos');
    const id = await produto('R-3');
    const r = await pedir(srv, LOJA, 'POST', '/api/maleta/checkout', {
      json: { produtoIds: [id], contato: { nome: 'Bia', telefone: '11977776666', forma_entrega: 'RETIRADA' } },
    });
    const { rows: [p] } = await h.pool.query('SELECT endereco FROM pedidos WHERE id = $1', [r.body.pedido.id]);
    assert.equal(p.endereco, 'Retirar na loja');
    const antigo = await pedir(srv, LOJA, 'POST', '/api/maleta/checkout', { json: { produtoIds: [id], contato: {} } });
    assert.equal(antigo.status, 200, 'sem forma de entrega e sem nome continua aceito, como antes');
  });

  it('PUT /api/admin/loja salva a chave do modo simples', async () => {
    await nicho('oculos');
    assert.equal((await pedir(srv, LOJA, 'PUT', '/api/admin/loja', { json: { modo_simples: 'sim' }, token })).status, 400);
    const r = await pedir(srv, LOJA, 'PUT', '/api/admin/loja', { json: { modo_simples: true }, token });
    assert.equal(r.body.modo_simples, true);
    await pedir(srv, LOJA, 'PUT', '/api/admin/loja', { json: { modo_simples: false }, token });
    await h.pool.query(`DELETE FROM configuracoes WHERE chave = 'loja_modo_simples'`);
  });

  it('raiz sem loja abre a landing; endereço da loja continua abrindo a vitrine', async () => {
    const raiz = await pedir(srv, 'temcatalogo.com.br', 'GET', '/');
    assert.equal(raiz.status, 200);
    assert.match(raiz.body, /Sua vitrine de pronta-entrega/);
    assert.equal((await pedir(srv, 'www.temcatalogo.com.br', 'GET', '/')).status, 200);
    const loja = await pedir(srv, LOJA, 'GET', '/');
    assert.match(loja.body, /id="catalogoGrid"/);
    assert.doesNotMatch(loja.body, /Sua vitrine de pronta-entrega <span>/);
    // Na raiz, nada da loja (API, admin) abre
    assert.equal((await pedir(srv, 'temcatalogo.com.br', 'GET', '/api/produtos')).status, 404);
    assert.equal((await pedir(srv, 'temcatalogo.com.br', 'GET', '/admin/')).status, 404);
    // Fotos do vestido da demonstração
    for (const cor of ['areia', 'oliva', 'preto']) {
      assert.match(raiz.body, new RegExp(`src="/assets/landing/vestido-${cor}\\.jpg"`));
      assert.equal((await pedir(srv, 'temcatalogo.com.br', 'GET', `/assets/landing/vestido-${cor}.jpg`)).status, 200);
    }
    assert.doesNotMatch(raiz.body, /Aqui entra a foto/);
  });

  it('POST /api/lead-cadastro grava o lead; honeypot não grava; dados ruins = 400; limite por IP = 429', async () => {
    const ip = { 'X-Forwarded-For': '10.0.0.1' };
    const lead = { nome_loja: 'Boutique da Ana', whatsapp: '(11) 98888-7777', segmento: 'roupas', modalidade: 'SETUP_VIP', email: 'ana@email.com', origem: { utm_source: 'meta' } };
    const r = await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: lead, headers: ip });
    assert.equal(r.status, 201);
    const spam = await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: { ...lead, site: 'x' }, headers: ip });
    assert.equal(spam.status, 201, 'o robô acha que deu certo');
    const ruim = await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: { ...lead, email: 'x' }, headers: ip });
    assert.equal(ruim.status, 400);
    const { rows } = await h.pool.query('SELECT nome_loja, whatsapp, segmento, modalidade, email, status, origem FROM leads_cadastro');
    assert.deepEqual(rows.map((l) => ({ ...l, origem: JSON.parse(l.origem) })), [
      { nome_loja: 'Boutique da Ana', whatsapp: '5511988887777', segmento: 'roupas', modalidade: 'SETUP_VIP', email: 'ana@email.com', status: 'NOVO', origem: { utm_source: 'meta' } },
    ]);
    // 3 envios já contaram; mais 2 completam 5 e o 6º é barrado
    for (let i = 0; i < 2; i++) await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: lead, headers: ip });
    assert.equal((await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: lead, headers: ip })).status, 429);
    assert.equal((await pedir(srv, 'temcatalogo.com.br', 'POST', '/api/lead-cadastro', { json: lead, headers: { 'X-Forwarded-For': '10.0.0.2' } })).status, 201, 'outro IP passa');
    // O endpoint não existe no endereço da loja
    assert.equal((await pedir(srv, LOJA, 'POST', '/api/lead-cadastro', { json: lead })).status, 404);
  });

  it('painel master lista os leads e troca o status (só com login do master)', async () => {
    assert.equal((await pedir(srv, 'localhost', 'GET', '/api/master/leads')).status, 401);
    const lista = await pedir(srv, 'localhost', 'GET', '/api/master/leads', { token: tokenMaster });
    assert.equal(lista.status, 200);
    assert.ok(lista.body.length >= 1);
    assert.equal(lista.body[0].modalidade, 'SETUP_VIP');
    const id = lista.body[0].id;
    const r = await pedir(srv, 'localhost', 'PUT', `/api/master/leads/${id}`, { json: { status: 'LIBERADO' }, token: tokenMaster });
    assert.deepEqual(r.body, { id, status: 'LIBERADO' });
    assert.equal((await pedir(srv, 'localhost', 'PUT', `/api/master/leads/${id}`, { json: { status: 'X' }, token: tokenMaster })).status, 400);
    assert.equal((await pedir(srv, 'localhost', 'PUT', '/api/master/leads/999999', { json: { status: 'NOVO' }, token: tokenMaster })).status, 404);
  });

  it('landing publicada à parte envia o lead ao endereço do master (com CORS)', async () => {
    const origem = { Origin: 'https://temcatalogo-landing.onrender.com' };
    // Pré-verificação do navegador (o envio é JSON, de outro endereço)
    const pre = await pedir(srv, 'localhost', 'OPTIONS', '/api/lead-cadastro', {
      headers: { ...origem, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers['access-control-allow-origin'], '*');
    const lead = { nome_loja: 'Moda da Bia', whatsapp: '11 97777-6666', segmento: 'geral', modalidade: 'TESTE_GRATIS', email: 'bia@email.com' };
    const r = await pedir(srv, 'localhost', 'POST', '/api/lead-cadastro', { json: lead, headers: { ...origem, 'X-Forwarded-For': '10.0.0.3' } });
    assert.equal(r.status, 201);
    assert.equal(r.headers['access-control-allow-origin'], '*');
    const { rows } = await h.pool.query(`SELECT segmento, modalidade FROM leads_cadastro WHERE email = 'bia@email.com'`);
    assert.deepEqual(rows, [{ segmento: 'geral', modalidade: 'TESTE_GRATIS' }]);
    // Continua fechado no endereço da loja
    assert.equal((await pedir(srv, LOJA, 'POST', '/api/lead-cadastro', { json: lead })).status, 404);
  });
});
