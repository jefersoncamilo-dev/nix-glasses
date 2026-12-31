// Captação de lojistas pela landing page da raiz (temcatalogo.com.br).
//
// Quem chega pelo anúncio preenche um formulário curto (nome da loja, WhatsApp, segmento
// e e-mail). O lead vai para a tabela leads_cadastro no banco da plataforma (o mesmo do
// cadastro das lojas, ver master.js) e aparece no painel /master/ para o dono do serviço
// liberar a loja à mão. Nenhuma loja é criada sozinha aqui.
//
// Proteção contra robôs, sem serviço de fora:
//   - honeypot: um campo escondido ("site") que pessoa nenhuma preenche. Preenchido, a
//     resposta é a mesma de sucesso, mas nada é gravado (o robô não aprende a desviar);
//   - limite por IP: poucos envios por hora de cada endereço (memória do processo; o
//     serviço roda numa instância só, como o freio de login).

const SEGMENTOS = ['roupas', 'geral', 'oculos'];
// Como o lojista quer entrar: teste grátis de 7 dias (faça você mesmo, depois R$ 39,90/mês)
// ou Setup VIP (taxa única de R$ 147 + 1º mês grátis: a equipe monta a vitrine).
const MODALIDADES = ['TESTE_GRATIS', 'SETUP_VIP'];
const STATUS_LEAD = ['NOVO', 'CONTATADO', 'LIBERADO', 'DESCARTADO'];
const CAMPO_HONEYPOT = 'site';

// Endereços da landing: os do env LANDING_DOMINIOS (separados por vírgula) ou a raiz do
// temcatalogo. A landing só abre quando nenhuma loja é dona do endereço.
const LANDING_PADRAO = ['temcatalogo.com.br', 'www.temcatalogo.com.br'];
function lerDominiosLanding(v) {
  const lista = String(v || '')
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/\.$/, ''))
    .filter(Boolean);
  return lista.length ? lista : [...LANDING_PADRAO];
}

async function criarTabelaLeads(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads_cadastro (
      id SERIAL PRIMARY KEY,
      nome_loja VARCHAR(100) NOT NULL,
      whatsapp VARCHAR(20) NOT NULL,
      segmento VARCHAR(20) NOT NULL,
      modalidade VARCHAR(20) NOT NULL DEFAULT 'TESTE_GRATIS',
      email VARCHAR(254) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'NOVO',
      origem TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query("ALTER TABLE leads_cadastro ADD COLUMN IF NOT EXISTS modalidade VARCHAR(20) NOT NULL DEFAULT 'TESTE_GRATIS'");
}

function textoLimpo(v, max) {
  return typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

// WhatsApp brasileiro: só dígitos, com DDD (10 ou 11 dígitos) e o 55 na frente.
function lerWhatsapp(v) {
  let d = String(v ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (/^0/.test(d)) return null;
  return '55' + d;
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

// Lê o formulário. Devolve { spam: true } (honeypot), { erro } ou { lead }.
function lerLead(body) {
  const b = body && typeof body === 'object' ? body : {};
  if (typeof b[CAMPO_HONEYPOT] === 'string' && b[CAMPO_HONEYPOT].trim()) return { spam: true };
  const nome = textoLimpo(b.nome_loja, 100);
  if (nome.length < 2) return { erro: 'Informe o nome da loja' };
  const whatsapp = lerWhatsapp(b.whatsapp);
  if (!whatsapp) return { erro: 'Informe o WhatsApp com DDD (ex.: 11 98888-7777)' };
  const segmento = SEGMENTOS.includes(b.segmento) ? b.segmento : null;
  if (!segmento) return { erro: 'Escolha o segmento da loja' };
  const modalidade = MODALIDADES.includes(b.modalidade) ? b.modalidade : null;
  if (!modalidade) return { erro: 'Escolha como quer começar: teste grátis ou Setup VIP' };
  const email = textoLimpo(b.email, 254).toLowerCase();
  if (!EMAIL_VALIDO.test(email)) return { erro: 'Informe um e-mail válido' };
  // De onde veio (UTMs do anúncio), só para o dono saber qual campanha trouxe o lead
  const origem = b.origem && typeof b.origem === 'object'
    ? Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
      .map((k) => [k, textoLimpo(b.origem[k], 100)])
      .filter(([, v]) => v))
    : {};
  return { lead: { nome_loja: nome, whatsapp, segmento, modalidade, email, origem } };
}

function lerStatusLead(v) {
  return STATUS_LEAD.includes(v) ? v : null;
}

// Limite de envios por chave (IP) numa janela de tempo. Devolve uma função que responde
// true quando ainda pode e conta o envio.
function criarLimitador({ max = 5, janelaMs = 60 * 60 * 1000, agora = () => Date.now() } = {}) {
  const contagem = new Map();
  return function permitir(chave) {
    const t = agora();
    if (contagem.size > 10000) {
      for (const [k, v] of contagem) if (t - v.inicio > janelaMs) contagem.delete(k);
    }
    let c = contagem.get(chave);
    if (!c || t - c.inicio > janelaMs) {
      c = { inicio: t, n: 0 };
      contagem.set(chave, c);
    }
    if (c.n >= max) return false;
    c.n += 1;
    return true;
  };
}

// IP de quem enviou. No Render há um proxy na frente, que acrescenta o IP real no FIM do
// X-Forwarded-For (o começo pode ter sido escrito pelo próprio cliente).
function ipDaRequisicao(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : (req.socket && req.socket.remoteAddress) || '';
}

module.exports = {
  SEGMENTOS,
  MODALIDADES,
  STATUS_LEAD,
  CAMPO_HONEYPOT,
  LANDING_PADRAO,
  lerDominiosLanding,
  criarTabelaLeads,
  lerWhatsapp,
  lerLead,
  lerStatusLead,
  criarLimitador,
  ipDaRequisicao,
};
