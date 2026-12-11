/* Conversa com o Supabase pelo painel (login do dono, produtos, parcelas, fundo, estatísticas e fotos).
   Usa o mesmo projeto e o mesmo login do painel das scooters, mas tabelas próprias (cel_...).
   Quem garante que só o dono altera são as regras de acesso do banco; aqui só se usa a chave pública. */
window.criaApiSupabase = function (cfg) {
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cat_painel_sessao' }
  });
  const prefixoFotos = cfg.supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/fotos/';
  const NUMEROS = ['taxa_cartao', 'fundo_intensidade', 'fundo_velocidade'];

  function falha(error, texto) {
    const e = new Error(texto || 'Não foi possível salvar. Confira a internet e tente de novo.');
    e.detalhe = error;
    return e;
  }
  /* tabela ainda não criada no banco: avisa o que fazer */
  const semTabela = error => error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message || ''));
  const TEXTO_SEM_TABELA = 'O banco ainda não tem as tabelas dos celulares. Rode o arquivo supabase/celulares.sql no Supabase (SQL Editor).';

  return {
    async entrar(email, senha) {
      try {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (!error) return { ok: true };
        const credencial = error.status === 400 || /invalid/i.test(error.message || '');
        return { ok: false, erro: credencial ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar agora. Confira a internet e tente de novo.' };
      } catch (e) {
        return { ok: false, erro: 'Não foi possível entrar agora. Confira a internet e tente de novo.' };
      }
    },
    async sair() { await sb.auth.signOut(); },
    async sessao() {
      const { data } = await sb.auth.getSession();
      return data && data.session ? { email: data.session.user.email } : null;
    },
    async ehAdmin() {
      const { data, error } = await sb.from('admins').select('user_id').limit(1);
      return !error && Array.isArray(data) && data.length > 0;
    },
    async listaProdutos() {
      const { data, error } = await sb.from('cel_produtos').select('*').order('ordem').order('nome');
      if (error) throw falha(error, semTabela(error) ? TEXTO_SEM_TABELA : 'Não foi possível carregar os produtos.');
      return data;
    },
    async salvaProduto(p) {
      const { id, atualizado_em, ...resto } = p;
      const { data, error } = await sb.from('cel_produtos').update(resto).eq('id', id).select('id');
      if (error) throw falha(error);
      if (!data || !data.length) throw falha(null, 'O banco recusou a mudança. Saia e entre de novo no painel.');
    },
    async criaProduto(p) {
      const { atualizado_em, ...resto } = p;
      const { error } = await sb.from('cel_produtos').insert(resto);
      if (error) throw falha(error, error.code === '23505' ? 'Esse produto já existe.' : undefined);
    },
    /* primeira vez: traz os produtos do site para o banco, de 50 em 50 */
    async importaProdutos(lista) {
      for (let i = 0; i < lista.length; i += 50) {
        const lote = lista.slice(i, i + 50).map(({ atualizado_em, ...resto }) => resto);
        const { error } = await sb.from('cel_produtos').upsert(lote, { onConflict: 'id', ignoreDuplicates: true });
        if (error) throw falha(error, semTabela(error) ? TEXTO_SEM_TABELA : 'Não foi possível trazer os produtos. Tente de novo.');
      }
    },
    async apagaProduto(id) {
      const { error } = await sb.from('cel_produtos').delete().eq('id', id);
      if (error) throw falha(error, 'Não foi possível apagar.');
    },
    async leConfig() {
      const { data, error } = await sb.from('cel_config').select('*').eq('id', 1).single();
      if (error) throw falha(error, semTabela(error) ? TEXTO_SEM_TABELA : 'Não foi possível carregar a configuração.');
      const c = { ...data };
      for (const k of NUMEROS) if (c[k] != null) c[k] = Number(c[k]);
      return c;
    },
    async salvaConfig(parcial) {
      const { data, error } = await sb.from('cel_config').update(parcial).eq('id', 1).select('id');
      if (error) throw falha(error);
      if (!data || !data.length) throw falha(null, 'O banco recusou a mudança. Saia e entre de novo no painel.');
    },
    async estatisticas(desde) {
      const { data, error } = await sb.rpc('cel_painel_estatisticas', { desde: desde ? desde.toISOString() : null });
      if (error) throw falha(error, semTabela(error) ? TEXTO_SEM_TABELA : 'Não foi possível carregar as visualizações.');
      return data;
    },
    async enviaFoto(caminho, arquivo) {
      const { error } = await sb.storage.from('fotos').upload(caminho, arquivo, { contentType: arquivo.type || 'image/webp', cacheControl: '31536000', upsert: false });
      if (error) throw falha(error, 'Não foi possível enviar a foto.');
      return sb.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
    },
    async apagaFoto(url) {
      /* só apaga fotos dos celulares guardadas no Supabase; as antigas (img/ no GitHub) e as das scooters ficam onde estão */
      if (!url || !url.startsWith(prefixoFotos + 'celulares/')) return;
      const caminho = decodeURIComponent(url.slice(prefixoFotos.length).split('?')[0]);
      const { error } = await sb.storage.from('fotos').remove([caminho]);
      if (error) throw falha(error, 'Não foi possível apagar a foto.');
    }
  };
};
