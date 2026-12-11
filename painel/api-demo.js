/* Versão de demonstração da conversa com o banco, para testar o painel no computador (localhost com ?demo=1).
   Usa os produtos do catalogo.json e números de visita inventados. Nada sai do navegador.
   Com ?demo=1&vazio=1 o banco começa sem produtos (para testar a importação). */
window.criaApiDemo = function () {
  const espera = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const copia = o => JSON.parse(JSON.stringify(o));
  const vazio = new URLSearchParams(location.search).get('vazio') === '1';
  let logado = false;
  let produtos = null;
  let config = null;

  async function carrega() {
    if (produtos) return;
    const r = await fetch('../catalogo.json', { cache: 'no-store' });
    const dados = await r.json();
    produtos = vazio ? [] : (dados.produtos || []).map(p => ({ ...p }));
    config = { id: 1, ...dados.config };
    if (vazio) config.vitrine = [];
  }

  function estatisticasFalsas(desde) {
    const dias = desde ? Math.max(1, Math.round((Date.now() - desde.getTime()) / 86400000)) : 60;
    let semente = 11;
    const sorte = () => (semente = (semente * 9301 + 49297) % 233280) / 233280;
    const n = Math.min(dias, 60);
    const porDia = Array.from({ length: n }, (_, i) => {
      const d = new Date(Date.now() - (n - 1 - i) * 86400000);
      const visitas = Math.round(22 + sorte() * 50 + (d.getDay() === 6 ? 30 : 0));
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return { dia: k, visitas, visitantes: Math.round(visitas * 0.8) };
    });
    const visitas = porDia.reduce((s, d) => s + d.visitas, 0);
    const lista = produtos.map(p => {
      const vistas = Math.round(sorte() * sorte() * visitas * 0.5);
      return { id: p.id, vistas, pessoas: Math.round(vistas * 0.85), pedidos: Math.round(vistas * sorte() * 0.25) };
    }).sort((a, b) => b.vistas - a.vistas).slice(0, 60);
    const marcas = ['Xiaomi', 'Apple', 'Samsung', 'Motorola', 'Realme', 'Honor'].map(m => ({ marca: m, n: Math.round(sorte() * visitas * 0.2) })).sort((a, b) => b.n - a.n);
    return {
      totais: { visitantes: Math.round(visitas * 0.8), visitas, aberturas: lista.reduce((s, p) => s + p.vistas, 0), pedidos: lista.reduce((s, p) => s + p.pedidos, 0), whatsapp: Math.round(lista.reduce((s, p) => s + p.pedidos, 0) * 1.3), tempo_medio_s: 128 },
      por_dia: porDia,
      secoes: [['top', 1], ['novidades', 0.81], ['marcas', 0.7], ['faixas', 0.62], ['catalogo', 0.55], ['pagamento', 0.31], ['rodape', 0.2]].map(([secao, k]) => ({ secao, visitas: Math.round(visitas * k) })),
      produtos: lista,
      marcas,
      origens: [{ origem: 'whatsapp', n: Math.round(visitas * 0.5) }, { origem: 'instagram', n: Math.round(visitas * 0.22) }, { origem: 'direto', n: Math.round(visitas * 0.15) }, { origem: 'facebook', n: Math.round(visitas * 0.08) }, { origem: 'google', n: Math.round(visitas * 0.05) }],
      dispositivos: [{ tipo: 'celular', n: Math.round(visitas * 0.84) }, { tipo: 'computador', n: Math.round(visitas * 0.16) }]
    };
  }

  return {
    demo: true,
    async entrar(email, senha) {
      await espera(300);
      if (senha === 'errada') return { ok: false, erro: 'E-mail ou senha incorretos.' };
      logado = true;
      return { ok: true };
    },
    async sair() { logado = false; },
    async sessao() { return logado ? { email: 'dono@exemplo.com' } : null; },
    async ehAdmin() { return logado; },
    async listaProdutos() { await carrega(); await espera(); return copia(produtos).sort((a, b) => a.ordem - b.ordem); },
    async salvaProduto(p) { await carrega(); await espera(); const i = produtos.findIndex(x => x.id === p.id); if (i < 0) throw new Error('Produto não encontrado.'); produtos[i] = copia(p); },
    async criaProduto(p) { await carrega(); await espera(); if (produtos.some(x => x.id === p.id)) throw new Error('Esse produto já existe.'); produtos.push(copia(p)); },
    async importaProdutos(lista) { await carrega(); await espera(500); for (const p of lista) if (!produtos.some(x => x.id === p.id)) produtos.push(copia(p)); },
    async apagaProduto(id) { await carrega(); await espera(); produtos = produtos.filter(x => x.id !== id); },
    async leConfig() { await carrega(); return copia(config); },
    async salvaConfig(parcial) { await carrega(); await espera(); config = { ...config, ...copia(parcial) }; },
    async estatisticas(desde) { await carrega(); await espera(400); return estatisticasFalsas(desde); },
    async enviaFoto(caminho, arquivo) { await espera(500); return URL.createObjectURL(arquivo); },
    async apagaFoto() { await espera(); },
    _estado: () => ({ produtos: copia(produtos), config: copia(config) })
  };
};
