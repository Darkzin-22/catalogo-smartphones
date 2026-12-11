/* Carrega o catálogo de celulares: primeiro do Supabase (o que o dono muda no painel aparece na hora);
   se ele falhar, demorar ou ainda não tiver produtos, usa a cópia catalogo.json guardada no GitHub;
   e, por último, a lista que já vem dentro da página. Devolve tudo no formato que a página desenha. */
(function (raiz) {
  const Regras = raiz && raiz.Regras ? raiz.Regras : require('./regras.js');
  const WA_PADRAO = '554298254273';
  const FUNDO_PADRAO = { id: 'original', cor: 'vermelho', intensidade: 1, velocidade: 1 };
  const CATEGORIAS = ['Celulares', 'Tablets', 'Notebooks', 'Eletrônicos'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  /* só fotos do próprio site ou da pasta de fotos do Supabase */
  function fotoSegura(src, supabaseUrl) {
    if (typeof src !== 'string' || !src) return '';
    if (/^img\/[0-9a-f]{32}\.webp$/.test(src)) return src;
    const m = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/storage\/v1\/object\/public\/fotos\/celulares\/[A-Za-z0-9_/-]+\.(webp|png|jpe?g)$/.exec(src);
    if (!m) return '';
    if (supabaseUrl && !src.startsWith(supabaseUrl.replace(/\/+$/, '') + '/')) return '';
    return src;
  }

  /* "2026-12-11T15:20:00Z" → "11 de dezembro de 2026" (horário de Brasília) */
  function dataPorExtenso(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    const d = new Date(t - 3 * 3600 * 1000);
    return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
  }

  const texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const num = (v, a, b, padrao) => { const n = Number(v); return Number.isFinite(n) && n >= a && n <= b ? n : padrao; };

  function fundoDaConfig(c) {
    const ok = s => typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s);
    return {
      id: ok(c && c.fundo) ? c.fundo : FUNDO_PADRAO.id,
      cor: ok(c && c.fundo_cor) ? c.fundo_cor : FUNDO_PADRAO.cor,
      intensidade: num(c && c.fundo_intensidade, 0.3, 1.6, 1),
      velocidade: num(c && c.fundo_velocidade, 0.2, 2, 1)
    };
  }

  /* linhas do banco (ou da cópia) → catálogo no formato da página */
  function monta(linhas, config, origem, supabaseUrl) {
    const cfg = config || {};
    const produtos = (Array.isArray(linhas) ? linhas : [])
      .filter(p => p && p.visivel !== false && typeof p.id === 'string' && Number.isSafeInteger(p.preco) && p.preco > 0 && CATEGORIAS.includes(p.categoria))
      .map((p, i) => ({ p, i }))
      .sort((a, b) => ((a.p.ordem ?? 0) - (b.p.ordem ?? 0)) || (a.i - b.i))
      .map(({ p }) => p);
    if (!produtos.length) return null;
    const items = produtos.map(p => {
      const it = {
        id: p.id.slice(0, 80),
        name: texto(p.nome, 120),
        category: p.categoria,
        price: p.preco,
        price_term: Number.isSafeInteger(p.preco_prazo) && p.preco_prazo > 0 ? p.preco_prazo : null,
        description: texto(p.descricao, 6000),
        storage_info: texto(p.armazenamento, 40),
        ram_info: texto(p.ram, 40),
        img: fotoSegura(p.foto, supabaseUrl)
      };
      if (p.novidade) it.nw = true;
      return it;
    });
    const ids = new Set(items.map(i => i.id));
    const datas = [...produtos.map(p => p.atualizado_em), cfg.atualizado_em].map(d => Date.parse(d)).filter(Number.isFinite);
    const wa = typeof cfg.whatsapp === 'string' && /^\d{10,15}$/.test(cfg.whatsapp) ? cfg.whatsapp : WA_PADRAO;
    return {
      origem,
      pagina: {
        v: 1,
        rev: datas.length ? Math.max(...datas) : 0,
        stamp: datas.length ? dataPorExtenso(new Date(Math.max(...datas)).toISOString()) : '',
        wa,
        featured: (Array.isArray(cfg.vitrine) ? cfg.vitrine : []).filter(id => ids.has(id)).slice(0, 12),
        items,
        log: []
      },
      regras: Regras.normalizaConfig(cfg),
      fundo: fundoDaConfig(cfg)
    };
  }

  function comTempoLimite(promessa, ms) {
    let timer;
    const limite = new Promise((_, rejeita) => { timer = setTimeout(() => rejeita(new Error('tempo esgotado')), ms); });
    return Promise.race([promessa, limite]).finally(() => clearTimeout(timer));
  }

  async function lerJson(fetch, url, opcoes) {
    const r = await fetch(url, opcoes);
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
    return r.json();
  }

  async function doSupabase(fetch, cfg, tempoLimite) {
    const base = cfg.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/';
    const opcoes = { headers: { apikey: cfg.supabaseKey }, cache: 'no-store' };
    const [produtos, config] = await comTempoLimite(Promise.all([
      lerJson(fetch, base + 'cel_produtos?select=*&visivel=eq.true&order=ordem.asc,nome.asc', opcoes),
      lerJson(fetch, base + 'cel_config?select=*&id=eq.1', opcoes)
    ]), tempoLimite);
    const r = monta(produtos, Array.isArray(config) ? config[0] : null, 'supabase', cfg.supabaseUrl);
    if (!r) throw new Error('Supabase ainda sem produtos');
    return r;
  }

  async function daCopia(fetch, base, cfg, tempoLimite) {
    const dados = await comTempoLimite(lerJson(fetch, base + 'catalogo.json', { cache: 'no-cache' }), tempoLimite);
    const r = monta(dados && dados.produtos, dados && dados.config, 'copia', cfg && cfg.supabaseUrl);
    if (!r) throw new Error('cópia vazia');
    return r;
  }

  /* devolve null se nada der certo: aí a página usa a lista que já vem dentro dela */
  async function carregaCatalogo({ fetch = raiz && raiz.fetch ? raiz.fetch.bind(raiz) : globalThis.fetch, cfg = raiz && raiz.CATALOGO_CONFIG, tempoLimite = 3000, base = '' } = {}) {
    if (cfg && cfg.supabaseUrl && cfg.supabaseKey) {
      try { return await doSupabase(fetch, cfg, tempoLimite); } catch (e) { /* cai para a cópia */ }
    }
    try { return await daCopia(fetch, base, cfg, 2500); } catch (e) { return null; }
  }

  /* o catálogo que já vem na página (formato antigo) com as regras padrão */
  function doEmbutido(pagina) {
    return { origem: 'embutido', pagina, regras: Regras.normalizaConfig(null), fundo: { ...FUNDO_PADRAO } };
  }

  /* catálogo da página → linhas no formato do banco (para a cópia e para trazer os produtos ao painel) */
  function paraLinhas(pagina, atualizadoEm) {
    return (pagina.items || []).map((i, k) => ({
      id: i.id,
      nome: i.name,
      categoria: i.category,
      ordem: k * 10,
      visivel: true,
      novidade: !!i.nw,
      preco: i.price,
      preco_prazo: Number.isSafeInteger(i.price_term) && i.price_term > 0 ? i.price_term : null,
      armazenamento: i.storage_info || '',
      ram: i.ram_info || '',
      descricao: i.description || '',
      foto: i.img || '',
      atualizado_em: atualizadoEm
    }));
  }

  const Dados = { carregaCatalogo, monta, doEmbutido, paraLinhas, fotoSegura, dataPorExtenso, fundoDaConfig, FUNDO_PADRAO, WA_PADRAO, CATEGORIAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Dados;
  if (raiz) {
    raiz.Dados = Dados;
    /* começa a buscar o quanto antes; o site.js espera por isto antes de desenhar a página */
    if (raiz.document) raiz.__catalogoPronto = carregaCatalogo();
  }
})(typeof window !== 'undefined' ? window : null);
