// Visual "expedição" da vitrine (Configurações > Dados da loja > Visual da vitrine):
// a Nix (empresa padrão) começa nele; as outras lojas ficam na vitrine de sempre e só
// mudam se alguém escolher. A folha e o script só vão para a vitrine que está nele.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const h = require('./helpers');
const { montarLoja, renderizarPagina, lerVisual, lojaPadrao, lerImagensVitrine } = require('../loja');

const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const index = ler('index.html');
const admin = ler('admin/index.html');
const css = ler('vitrine-expedicao.css');
const js = ler('vitrine-expedicao.js');

describe('Visual da vitrine: padrão ou expedição', () => {
  it('lerVisual só aceita os dois visuais', () => {
    assert.equal(lerVisual('padrao'), 'padrao');
    assert.equal(lerVisual('expedicao'), 'expedicao');
    assert.equal(lerVisual('outro'), null);
    assert.equal(lerVisual(undefined), null);
  });

  it('montarLoja: a Nix começa no expedição; as outras lojas no padrão; a escolha salva vale', () => {
    const nix = { slug: 'nix', padrao: true };
    const outra = { slug: 'pasuc', nome: 'Pasuc Portas' };
    assert.equal(montarLoja(nix, []).visual, 'expedicao');
    assert.equal(montarLoja(nix, [{ chave: 'loja_visual', valor: 'padrao' }]).visual, 'padrao');
    assert.equal(montarLoja(outra, []).visual, 'padrao');
    assert.equal(montarLoja(outra, [{ chave: 'loja_visual', valor: 'expedicao' }]).visual, 'expedicao');
    assert.equal(montarLoja(outra, [{ chave: 'loja_visual', valor: 'xyz' }]).visual, 'padrao');
  });

  it('vitrine no expedição: classe no <body>, folha, fonte e script; no padrão nada disso', () => {
    const exp = renderizarPagina(index, montarLoja({ slug: 'nix', padrao: true }, []));
    assert.match(exp, /<body class="min-h-screen visual-expedicao"/);
    assert.match(exp, /<link rel="stylesheet" href="\/vitrine-expedicao\.css">/);
    assert.match(exp, /family=Marcellus/);
    assert.match(exp, /<script src="\/vitrine-expedicao\.js"><\/script>\n<\/body>/);
    const padrao = renderizarPagina(index, lojaPadrao({ slug: 'pasuc', nome: 'Pasuc Portas' }));
    assert.doesNotMatch(padrao, /visual-expedicao|vitrine-expedicao|Marcellus/);
    // O painel nunca recebe o visual da vitrine
    assert.doesNotMatch(renderizarPagina(admin, montarLoja({ slug: 'nix', padrao: true }, [])), /href="\/vitrine-expedicao\.css"|src="\/vitrine-expedicao\.js"/);
  });

  it('a folha só vale dentro de body.visual-expedicao', () => {
    const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const seletores = semComentarios.match(/(^|})\s*([^{}@]+)\{/g).map((s) => s.replace(/^}?\s*/, '').replace(/\{$/, '').trim());
    for (const sel of seletores) {
      // vírgulas de primeiro nível (as de dentro de :has()/:not() não separam seletores)
      const partes = [];
      let nivel = 0, atual = '';
      for (const c of sel) {
        if (c === '(') nivel++;
        if (c === ')') nivel--;
        if (c === ',' && nivel === 0) { partes.push(atual); atual = ''; } else atual += c;
      }
      partes.push(atual);
      for (const parte of partes) assert.match(parte.trim(), /\.visual-expedicao/, `seletor solto: ${parte.trim()}`);
    }
  });

  it('o script não faz nada fora do visual e usa as funções da vitrine para filtrar', () => {
    assert.match(js, /if \(!document\.body \|\| !document\.body\.classList\.contains\('visual-expedicao'\)\) return;/);
    assert.match(js, /aplicarFiltroGenero\(v\)/);
    assert.match(js, /aplicarFiltroFormato\(v\)/);
    // Os botões de sempre mudam de lugar (com links e lógica), não são copiados
    assert.match(js, /\['topoWhatsapp', 'topoInstagram', 'promocoesFiltro'\]\.forEach/);
  });

  it('botão do card ganha o rótulo do expedição (escondido nas outras lojas)', () => {
    assert.match(index, /<span class="rotulo-expedicao hidden">\$\{\(typeof termo === 'function' \? termo : String\)\(jaNaMaleta \? '✓ Na maleta' : encomenda \? '\+ Encomendar' : '\+ Adicionar à maleta'\)\}<\/span>/);
  });

  it('painel: Visual da vitrine em Dados da loja e vai no salvar', () => {
    assert.match(admin, /<select id="loja_visual"/);
    assert.match(admin, /corpo\.visual = document\.getElementById\('loja_visual'\)\.value;/);
  });
});

describe('Imagens do site (loja_imagens_vitrine)', () => {
  const url = '/imagens/' + 'a'.repeat(32);
  it('lerImagensVitrine limpa os números e ignora o que não vale', () => {
    assert.deepEqual(lerImagensVitrine(JSON.stringify({ hero: { url, modo: 'cheia', zoom: 20, x: 7.6, y: 'x' } })), { hero: { url, modo: 'cheia', zoom: 50, x: 8, y: 0 } });
    assert.deepEqual(lerImagensVitrine({ 'formato:Geométrico': { url: '' }, 'busca:polarizado': { url: 'javascript:x' }, outro: { url: '' } }), { 'formato:Geométrico': { url: '', modo: 'recorte', zoom: 100, x: 0, y: 0 } });
    assert.deepEqual(lerImagensVitrine('não é json'), {});
    assert.equal(lerImagensVitrine({ 'formato:"><b>': { url: '' } }, true), null);
    assert.equal(lerImagensVitrine([], true), null);
  });
  it('aceita o modo "solta", a logo e o fundo dos cards', () => {
    assert.deepEqual(lerImagensVitrine({ hero: { url, modo: 'solta' }, logo: { url }, 'fundo:estilos': { url: '' }, 'fundo:outro': { url: '' } }), {
      hero: { url, modo: 'solta', zoom: 100, x: 0, y: 0 },
      logo: { url, modo: 'recorte', zoom: 100, x: 0, y: 0 },
      'fundo:estilos': { url: '', modo: 'recorte', zoom: 100, x: 0, y: 0 },
    });
  });
  it('logo do topo: a da Nix por padrão, a enviada ganha; outras lojas e o visual padrão sem logo', () => {
    const nix = montarLoja({ slug: 'nix', padrao: true }, []);
    assert.match(renderizarPagina(index, nix), /"logo_topo":"\/logo-nix-expedicao\.png"/);
    const comLogo = montarLoja({ slug: 'nix', padrao: true }, [{ chave: 'loja_imagens_vitrine', valor: JSON.stringify({ logo: { url } }) }]);
    assert.match(renderizarPagina(index, comLogo), new RegExp('"logo_topo":"' + url + '"'));
    assert.doesNotMatch(renderizarPagina(index, { ...nix, visual: 'padrao' }), /logo_topo/);
    const outra = montarLoja({ slug: 'pasuc', nome: 'Pasuc Portas' }, [{ chave: 'loja_visual', valor: 'expedicao' }]);
    assert.doesNotMatch(renderizarPagina(index, outra), /logo_topo/);
    assert.match(css, /url\("\/fundo-selva\.jpg"\)/);
  });
  it('banner do topo: o T-rex da Nix por padrão (foto cheia), a foto escolhida ganha; outras lojas sem banner', () => {
    const nix = montarLoja({ slug: 'nix', padrao: true }, []);
    assert.match(renderizarPagina(index, nix), /"hero":\{"url":"\/banner-trex-nix\.jpg","modo":"cheia"/);
    const comFoto = montarLoja({ slug: 'nix', padrao: true }, [{ chave: 'loja_imagens_vitrine', valor: JSON.stringify({ hero: { url, modo: 'solta' } }) }]);
    const out = renderizarPagina(index, comFoto);
    assert.doesNotMatch(out, /banner-trex-nix/);
    assert.match(out, new RegExp('"hero":\\{"url":"' + url + '","modo":"solta"'));
    assert.doesNotMatch(renderizarPagina(index, { ...nix, visual: 'padrao' }), /banner-trex-nix/);
    const outra = montarLoja({ slug: 'pasuc', nome: 'Pasuc Portas' }, [{ chave: 'loja_visual', valor: 'expedicao' }]);
    assert.doesNotMatch(renderizarPagina(index, outra), /banner-trex-nix/);
  });
  it('só a vitrine no visual expedição recebe as imagens em window.LOJA', () => {
    const rows = [{ chave: 'loja_imagens_vitrine', valor: JSON.stringify({ hero: { url } }) }];
    const nix = montarLoja({ slug: 'nix', padrao: true }, rows);
    assert.match(renderizarPagina(index, nix), /"imagens":\{"hero"/);
    assert.doesNotMatch(renderizarPagina(index, { ...nix, visual: 'padrao' }), /"imagens":/);
    assert.doesNotMatch(renderizarPagina(admin, nix), /"imagens":/);
  });
  it('a vitrine e o painel usam o mesmo imagens-site.js, e a aba fica em Configurações', () => {
    const comum = ler('imagens-site.js');
    assert.match(comum, /global\.NxImagens = /);
    assert.match(js, /NxImagens\.lugares\(/);
    assert.match(js, /NxImagens\.aplicar\(/);
    assert.match(admin, /data-aba-config="imagens"/);
    assert.match(admin, /<script src="\/imagens-site\.js"><\/script>\n  <script src="\/admin\/imagens-site-admin\.js"><\/script>/);
    const tela = ler('admin/imagens-site-admin.js');
    assert.match(tela, /\/api\/admin\/loja\/imagens-vitrine/);
    assert.match(tela, /window\.abrirImagensSite = abrir/);
  });
});

describe('API: salvar o visual da vitrine', () => {
  let srv;
  let token;
  const limpar = () => h.pool.query(`DELETE FROM configuracoes WHERE chave IN ('loja_visual', 'loja_imagens_vitrine')`);
  before(async () => {
    await limpar();
    srv = await h.iniciarServidor();
    token = await h.login(srv);
  });
  after(async () => {
    await srv.parar();
    await limpar();
    await h.fecharBanco();
  });

  it('salva, devolve e a vitrine acompanha; valor inválido é recusado', async () => {
    const put = (corpo) => fetch(srv.url('/api/admin/loja'), { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
    let res = await put({ visual: 'padrao' });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).visual, 'padrao');
    assert.doesNotMatch(await (await fetch(srv.url('/'))).text(), /vitrine-expedicao/);
    res = await put({ visual: 'expedicao' });
    assert.equal((await res.json()).visual, 'expedicao');
    assert.match(await (await fetch(srv.url('/'))).text(), /visual-expedicao/);
    res = await put({ visual: 'neon' });
    assert.equal(res.status, 400);
    const arquivo = await fetch(srv.url('/vitrine-expedicao.css'));
    assert.equal(arquivo.status, 200);
  });
  it('Imagens do site: salva só o que vale, a vitrine recebe e a foto enviada que sai é apagada', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const put = (imagens) => fetch(srv.url('/api/admin/loja/imagens-vitrine'), { method: 'PUT', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify({ imagens }) });
    const enviar = (chave, n) => {
      const fd = new FormData();
      fd.append('chave', chave);
      fd.append('foto1', new Blob([Buffer.concat([h.PNG_1x1, Buffer.from([n])])], { type: 'image/png' }), 'foto.png');
      return fetch(srv.url('/api/admin/loja/imagens-vitrine/foto'), { method: 'POST', headers: auth, body: fd });
    };
    await fetch(srv.url('/api/admin/loja'), { method: 'PUT', headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify({ visual: 'expedicao' }) });

    assert.equal((await put({ 'genero:FEMININO': { url: 'https://fora.com/x.png' } })).status, 400);
    assert.equal((await put({ '<script>': { url: '' } })).status, 400);
    assert.equal((await fetch(srv.url('/api/admin/loja/imagens-vitrine'), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"imagens":{}}' })).status, 401);

    let res = await put({ hero: { url: '', modo: 'cheia', zoom: 999, x: -80, y: 10 } });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).imagens, { hero: { url: '', modo: 'cheia', zoom: 300, x: -50, y: 10 } });
    let pagina = await (await fetch(srv.url('/'))).text();
    assert.match(pagina, /"imagens":\{"hero":\{"url":"","modo":"cheia","zoom":300,"x":-50,"y":10\}\}/);
    assert.match(pagina, /<script src="\/imagens-site\.js"><\/script>/);

    res = await enviar('formato:QUADRADO', 1);
    assert.equal(res.status, 200);
    const primeira = await res.json();
    assert.match(primeira.url, /^\/imagens\/[0-9a-f]{32}$/);
    assert.equal(primeira.imagens['formato:QUADRADO'].url, primeira.url);
    assert.equal(primeira.imagens.hero.modo, 'cheia', 'o resto salvo continua');
    assert.equal((await fetch(srv.url(primeira.url))).status, 200);

    // Trocar a foto do lugar apaga a enviada antes
    const segunda = await (await enviar('formato:QUADRADO', 2)).json();
    assert.notEqual(segunda.url, primeira.url);
    assert.equal((await fetch(srv.url(primeira.url))).status, 404);
    assert.equal((await enviar('<b>', 3)).status, 400);

    // Voltar para a automática (tirar do salvo) apaga a enviada
    res = await put({});
    assert.deepEqual((await res.json()).imagens, {});
    assert.equal((await fetch(srv.url(segunda.url))).status, 404);
    // Sem nada salvo, a vitrine só leva o banner padrão da Nix na chamada
    assert.match(await (await fetch(srv.url('/'))).text(), /"imagens":\{"hero":\{"url":"\/banner-trex-nix\.jpg","modo":"cheia","zoom":100,"x":0,"y":0\}\}/);
    assert.equal((await fetch(srv.url('/imagens-site.js'))).status, 200);
    assert.equal((await fetch(srv.url('/fundo-selva.jpg'))).status, 200);
    assert.equal((await fetch(srv.url('/logo-nix-expedicao.png'))).status, 200);
    assert.equal((await fetch(srv.url('/banner-trex-nix.jpg'))).status, 200);
  });
});
