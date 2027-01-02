// Visual "expedição" da vitrine (Configurações > Dados da loja > Visual da vitrine):
// a Nix (empresa padrão) começa nele; as outras lojas ficam na vitrine de sempre e só
// mudam se alguém escolher. A folha e o script só vão para a vitrine que está nele.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const h = require('./helpers');
const { montarLoja, renderizarPagina, lerVisual, lojaPadrao } = require('../loja');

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

describe('API: salvar o visual da vitrine', () => {
  let srv;
  let token;
  const limpar = () => h.pool.query(`DELETE FROM configuracoes WHERE chave = 'loja_visual'`);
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
});
