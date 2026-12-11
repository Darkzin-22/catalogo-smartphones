/* Cópia diária: baixa os celulares do Supabase e grava catalogo.json (e as fotos novas em img/),
   para o site continuar funcionando se o Supabase falhar. Roda no GitHub Actions (.github/workflows/copia-diaria.yml)
   e só usa a chave pública: lê o mesmo que qualquer visitante do site. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CAMPOS = ['id', 'nome', 'categoria', 'ordem', 'visivel', 'novidade', 'preco', 'preco_prazo', 'armazenamento', 'ram', 'descricao', 'foto', 'atualizado_em'];
const CAMPOS_CONFIG = ['fundo', 'fundo_cor', 'fundo_intensidade', 'fundo_velocidade', 'vitrine', 'whatsapp', 'taxa_cartao', 'parcelas_cartao', 'parcelas_prazo', 'sem_juros_parcelas', 'sem_juros_minimo', 'atualizado_em'];
const LIMITE_FOTO = 5 * 1024 * 1024;

const prefixoFotos = supabaseUrl => supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/fotos/celulares/';

/* só fotos dos celulares no Supabase, em WebP (o site aceita img/<32 letras>.webp) */
function fotoDoSupabase(src, supabaseUrl) {
  if (typeof src !== 'string' || !supabaseUrl) return false;
  const prefixo = prefixoFotos(supabaseUrl);
  return src.startsWith(prefixo) && /^[A-Za-z0-9_/-]+\.webp$/.test(src.slice(prefixo.length));
}
const nomeLocal = dados => 'img/' + crypto.createHash('md5').update(dados).digest('hex') + '.webp';

function montaCopia(produtos, config, fotosLocais) {
  const cfg = {};
  for (const c of CAMPOS_CONFIG) if (config && config[c] !== undefined && config[c] !== null) cfg[c] = config[c];
  for (const c of ['taxa_cartao', 'fundo_intensidade', 'fundo_velocidade']) if (cfg[c] !== undefined) cfg[c] = Number(cfg[c]);
  const lista = (produtos || []).filter(p => p && p.visivel !== false).sort((a, b) => (a.ordem || 0) - (b.ordem || 0)).map(p => {
    const linha = {};
    for (const c of CAMPOS) linha[c] = p[c] === undefined ? null : p[c];
    if (fotosLocais.has(linha.foto)) linha.foto = fotosLocais.get(linha.foto);
    return linha;
  });
  return { config: cfg, produtos: lista };
}

function leConfigJs(texto) {
  const pega = nome => { const m = new RegExp(nome + "\\s*:\\s*['\"]([^'\"]*)['\"]").exec(texto); return m ? m[1].trim() : ''; };
  return { supabaseUrl: pega('supabaseUrl'), supabaseKey: pega('supabaseKey') };
}

module.exports = { fotoDoSupabase, nomeLocal, montaCopia, leConfigJs };

/* ---------- rodando de verdade: node ferramentas/copia-catalogo.js ---------- */
async function principal() {
  const raizRepo = path.join(__dirname, '..');
  const { supabaseUrl, supabaseKey } = leConfigJs(fs.readFileSync(path.join(raizRepo, 'config.js'), 'utf8'));
  if (!supabaseUrl || !supabaseKey) { console.log('config.js ainda sem Supabase: nada para copiar.'); return; }
  const base = supabaseUrl.replace(/\/+$/, '') + '/rest/v1/';
  const pede = async caminho => {
    const r = await fetch(base + caminho, { headers: { apikey: supabaseKey, Accept: 'application/json' } });
    if (r.status === 404 || r.status === 400) return null;   /* tabelas ainda não criadas */
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status} em ${caminho.split('?')[0]}`);
    return r.json();
  };
  const [produtos, configs] = await Promise.all([
    pede('cel_produtos?select=*&visivel=eq.true&order=ordem.asc,nome.asc'),
    pede('cel_config?select=*&id=eq.1')
  ]);
  if (produtos === null) { console.log('As tabelas dos celulares ainda não existem no Supabase: a cópia atual fica como está.'); return; }
  if (!Array.isArray(produtos) || !produtos.length) { console.log('O Supabase ainda não tem celulares (falta importar no painel): a cópia atual fica como está.'); return; }

  const locais = new Map();
  for (const p of produtos) {
    if (!fotoDoSupabase(p.foto, supabaseUrl) || locais.has(p.foto)) continue;
    try {
      const r = await fetch(p.foto);
      const tipo = r.headers.get('content-type') || '';
      const dados = Buffer.from(await r.arrayBuffer());
      if (!r.ok || tipo !== 'image/webp' || dados.length > LIMITE_FOTO) throw new Error(`resposta ${r.status} ${tipo}`);
      const local = nomeLocal(dados);
      const destino = path.join(raizRepo, local);
      if (!fs.existsSync(destino)) { fs.writeFileSync(destino, dados); console.log('Foto nova:', local); }
      locais.set(p.foto, local);
    } catch (e) {
      console.log('Não baixou', p.foto, '-', e.message, '(fica o endereço do Supabase)');
    }
  }

  const copia = montaCopia(produtos, Array.isArray(configs) ? configs[0] : null, locais);
  fs.writeFileSync(path.join(raizRepo, 'catalogo.json'), JSON.stringify(copia, null, 1) + '\n');
  console.log(`catalogo.json: ${copia.produtos.length} produtos, fundo ${copia.config.fundo || 'original'}.`);
}

if (require.main === module) principal().catch(e => { console.error('Cópia falhou:', e.message); process.exit(1); });
