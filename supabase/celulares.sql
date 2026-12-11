-- Catálogo de celulares · banco do Supabase
-- Usa o MESMO projeto do catálogo de scooters (mesmo login do dono).
-- Cole este texto inteiro no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem estragar nada:
-- o que já existe fica como está (os produtos editados no painel não são sobrescritos).
-- Não mexe em nenhuma tabela das scooters: tudo aqui começa com "cel_".

do $$
begin
  if to_regprocedure('public.eh_admin()') is null or to_regprocedure('public.marca_atualizacao()') is null then
    raise exception 'Rode primeiro o esquema do catálogo de scooters (supabase/esquema.sql). Ele cria o login do dono.';
  end if;
end $$;

-- ===== configuração do site (uma linha só) =====
create table if not exists public.cel_config (
  id int primary key default 1 check (id = 1),
  fundo text not null default 'original' check (fundo ~ '^[a-z0-9-]{1,40}$'),
  fundo_cor text not null default 'vermelho' check (fundo_cor ~ '^[a-z0-9-]{1,20}$'),
  fundo_intensidade numeric(4,2) not null default 1 check (fundo_intensidade between 0.3 and 1.6),
  fundo_velocidade numeric(4,2) not null default 1 check (fundo_velocidade between 0.2 and 2),
  vitrine text[] not null default '{}' check (cardinality(vitrine) <= 12),
  whatsapp text not null default '554298254273' check (whatsapp ~ '^[0-9]{10,15}$'),
  taxa_cartao numeric(6,4) not null default 0.179 check (taxa_cartao >= 0 and taxa_cartao < 1),
  parcelas_cartao int not null default 21 check (parcelas_cartao between 1 and 48),
  parcelas_prazo int not null default 18 check (parcelas_prazo between 1 and 48),
  sem_juros_parcelas int not null default 10 check (sem_juros_parcelas between 0 and 24),
  sem_juros_minimo int not null default 120000 check (sem_juros_minimo >= 0),
  atualizado_em timestamptz not null default now()
);
insert into public.cel_config (id) values (1) on conflict (id) do nothing;

-- ===== produtos =====
create table if not exists public.cel_produtos (
  id text primary key check (id ~ '^[A-Za-z0-9-]{1,80}$'),
  nome text not null check (length(btrim(nome)) between 1 and 120),
  categoria text not null check (categoria in ('Celulares', 'Tablets', 'Notebooks', 'Eletrônicos')),
  ordem int not null default 0,
  visivel boolean not null default true,
  novidade boolean not null default false,
  preco int not null check (preco > 0),
  preco_prazo int check (preco_prazo is null or preco_prazo > 0),
  armazenamento text not null default '' check (length(armazenamento) <= 40),
  ram text not null default '' check (length(ram) <= 40),
  descricao text not null default '' check (length(descricao) <= 6000),
  foto text not null default '' check (
    foto = ''
    or foto ~ '^img/[0-9a-f]{32}\.webp$'
    or foto ~ '^https://[a-z0-9]{20}\.supabase\.co/storage/v1/object/public/fotos/celulares/[A-Za-z0-9_/-]+\.(webp|png|jpe?g)$'),
  atualizado_em timestamptz not null default now()
);
create index if not exists cel_produtos_ordem on public.cel_produtos (ordem);

-- ===== estatísticas anônimas =====
create table if not exists public.cel_eventos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  visitante text not null,
  visita text not null,
  tipo text not null,
  alvo text,
  detalhe jsonb
);
create index if not exists cel_eventos_criado_em on public.cel_eventos (criado_em);
create index if not exists cel_eventos_tipo_criado_em on public.cel_eventos (tipo, criado_em);

-- ===== data da última mudança (função criada pelo esquema das scooters) =====
drop trigger if exists cel_produtos_atualizado on public.cel_produtos;
create trigger cel_produtos_atualizado before update on public.cel_produtos for each row execute function public.marca_atualizacao();
drop trigger if exists cel_config_atualizado on public.cel_config;
create trigger cel_config_atualizado before update on public.cel_config for each row execute function public.marca_atualizacao();

-- ===== regras de acesso =====
alter table public.cel_config enable row level security;
alter table public.cel_produtos enable row level security;
alter table public.cel_eventos enable row level security;

revoke all on public.cel_config, public.cel_produtos, public.cel_eventos from anon, authenticated;
grant select on public.cel_produtos, public.cel_config to anon, authenticated;
grant insert, update, delete on public.cel_produtos to authenticated;
grant update on public.cel_config to authenticated;
grant select on public.cel_eventos to authenticated;

drop policy if exists cel_produtos_ler on public.cel_produtos;
create policy cel_produtos_ler on public.cel_produtos for select to anon, authenticated using (visivel or public.eh_admin());
drop policy if exists cel_produtos_inserir on public.cel_produtos;
create policy cel_produtos_inserir on public.cel_produtos for insert to authenticated with check (public.eh_admin());
drop policy if exists cel_produtos_mudar on public.cel_produtos;
create policy cel_produtos_mudar on public.cel_produtos for update to authenticated using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists cel_produtos_apagar on public.cel_produtos;
create policy cel_produtos_apagar on public.cel_produtos for delete to authenticated using (public.eh_admin());

drop policy if exists cel_config_ler on public.cel_config;
create policy cel_config_ler on public.cel_config for select to anon, authenticated using (true);
drop policy if exists cel_config_mudar on public.cel_config;
create policy cel_config_mudar on public.cel_config for update to authenticated using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists cel_eventos_ler on public.cel_eventos;
create policy cel_eventos_ler on public.cel_eventos for select to authenticated using (public.eh_admin());

-- ===== o site registra eventos só por esta função, que confere tudo o que chega =====
create or replace function public.cel_registrar_eventos(lote jsonb) returns integer
language plpgsql security definer set search_path = public
as $$
declare
  item jsonb;
  n integer := 0;
begin
  if lote is null or jsonb_typeof(lote) <> 'array' then return 0; end if;
  for item in select value from jsonb_array_elements(lote) limit 50 loop
    continue when jsonb_typeof(item) <> 'object';
    continue when coalesce(item->>'tipo', '') not in ('visita', 'secao', 'produto', 'whatsapp', 'marca', 'tempo');
    continue when coalesce(item->>'visitante', '') = '' or coalesce(item->>'visita', '') = '';
    continue when item->'detalhe' is not null and jsonb_typeof(item->'detalhe') <> 'null'
      and (jsonb_typeof(item->'detalhe') <> 'object' or length((item->'detalhe')::text) > 1000);
    insert into public.cel_eventos (visitante, visita, tipo, alvo, detalhe)
    values (left(item->>'visitante', 40), left(item->>'visita', 40), item->>'tipo', left(item->>'alvo', 120),
            case when jsonb_typeof(item->'detalhe') = 'object' then item->'detalhe' end);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===== resumo das estatísticas para o painel (só o dono enxerga os eventos) =====
create or replace function public.cel_painel_estatisticas(desde timestamptz default null) returns jsonb
language sql stable security invoker set search_path = public
as $$
with ev as (
  select * from public.cel_eventos
  where (desde is null or criado_em >= desde) and visitante <> 'teste-seguranca'
)
select jsonb_build_object(
  'totais', jsonb_build_object(
    'visitantes', (select count(distinct visitante) from ev),
    'visitas', (select count(distinct visita) from ev),
    'aberturas', (select count(*) from ev where tipo = 'produto'),
    'pedidos', (select count(*) from ev where tipo = 'whatsapp' and detalhe ? 'produto'),
    'whatsapp', (select count(*) from ev where tipo = 'whatsapp'),
    'tempo_medio_s', (select coalesce(round(avg(least((detalhe->>'segundos')::numeric, 3600))), 0) from ev
                      where tipo = 'tempo' and detalhe->>'segundos' ~ '^[0-9]+(\.[0-9]+)?$')
  ),
  'por_dia', (select coalesce(jsonb_agg(d order by d.dia), '[]'::jsonb) from (
      select to_char(criado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as dia,
             count(distinct visita) as visitas, count(distinct visitante) as visitantes
      from ev group by 1) d),
  'secoes', (select coalesce(jsonb_agg(s), '[]'::jsonb) from (
      select alvo as secao, count(distinct visita) as visitas from ev where tipo = 'secao' group by alvo) s),
  'produtos', (select coalesce(jsonb_agg(p order by p.vistas desc, p.pedidos desc), '[]'::jsonb) from (
      select coalesce(alvo, detalhe->>'produto') as id,
             count(*) filter (where tipo = 'produto') as vistas,
             count(distinct visitante) filter (where tipo = 'produto') as pessoas,
             count(*) filter (where tipo = 'whatsapp') as pedidos
      from ev
      where (tipo = 'produto' and alvo is not null) or (tipo = 'whatsapp' and detalhe ? 'produto')
      group by 1 order by 2 desc, 4 desc limit 60) p),
  'marcas', (select coalesce(jsonb_agg(m order by m.n desc), '[]'::jsonb) from (
      select alvo as marca, count(*) as n from ev where tipo = 'marca' and alvo is not null group by alvo order by 2 desc limit 20) m),
  'origens', (select coalesce(jsonb_agg(o order by o.n desc), '[]'::jsonb) from (
      select coalesce(detalhe->>'origem', 'direto') as origem, count(*) as n from ev where tipo = 'visita' group by 1) o),
  'dispositivos', (select coalesce(jsonb_agg(x order by x.n desc), '[]'::jsonb) from (
      select coalesce(detalhe->>'dispositivo', 'celular') as tipo, count(*) as n from ev where tipo = 'visita' group by 1) x)
)
$$;

revoke all on function public.cel_registrar_eventos(jsonb) from public;
revoke all on function public.cel_painel_estatisticas(timestamptz) from public;
grant execute on function public.cel_registrar_eventos(jsonb) to anon, authenticated;
grant execute on function public.cel_painel_estatisticas(timestamptz) to authenticated;

-- As fotos novas vão para a mesma pasta pública "fotos" das scooters, dentro de "celulares/".
-- As regras dessa pasta (só o dono envia, troca e apaga) já foram criadas pelo esquema das scooters.
-- Os produtos entram pelo painel: no primeiro acesso ele oferece trazer os produtos do site para cá.
