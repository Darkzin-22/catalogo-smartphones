-- Teste das regras de acesso num Postgres local (com uma imitação mínima do Supabase).
-- Rode depois de: imitação do Supabase + esquema das scooters + supabase/celulares.sql.
-- Cada bloco para com erro se algo estiver errado; no fim aparece "TUDO CERTO".
\set ON_ERROR_STOP 1
begin;
insert into auth.users values ('00000000-0000-0000-0000-00000000d0d0', 'dono@teste'), ('00000000-0000-0000-0000-0000000000aa', 'outro@teste');
insert into public.admins values ('00000000-0000-0000-0000-00000000d0d0') on conflict do nothing;

-- o dono cria produtos
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000d0d0', true);
insert into public.cel_produtos (id, nome, categoria, ordem, preco, preco_prazo, foto)
values ('teste-a', 'Celular A', 'Celulares', 0, 129999, 159999, 'img/28b6ad7cee948459374b468f563d42d2.webp'),
       ('teste-b', 'Celular B', 'Celulares', 10, 99999, 129999, ''),
       ('teste-escondido', 'Escondido', 'Tablets', 20, 50000, null, '');
update public.cel_produtos set visivel = false where id = 'teste-escondido';
update public.cel_config set fundo = 'obsidian-flow', vitrine = array['teste-a'] where id = 1;
do $$ begin
  if (select count(*) from public.cel_produtos) <> 3 then raise exception 'dono deveria ver os 3 produtos'; end if;
  if (select atualizado_em from public.cel_config) is null then raise exception 'sem data'; end if;
end $$;

-- foto de fora e categoria inventada são recusadas pelo banco
do $$ begin
  begin
    update public.cel_produtos set foto = 'https://malicioso.com/x.webp' where id = 'teste-a';
    raise exception 'FOTO DE FORA ACEITA';
  exception when check_violation then null; end;
  begin
    insert into public.cel_produtos (id, nome, categoria, preco) values ('x', 'x', 'Carros', 1);
    raise exception 'CATEGORIA INVENTADA ACEITA';
  exception when check_violation then null; end;
  update public.cel_produtos set foto = 'https://fntmadcezfzfgjusfsns.supabase.co/storage/v1/object/public/fotos/celulares/teste-a/1765.webp' where id = 'teste-a';
end $$;

-- visitante (sem login)
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  if (select count(*) from public.cel_produtos) <> 2 then raise exception 'visitante deveria ver só os 2 visíveis'; end if;
  if (select fundo from public.cel_config) <> 'obsidian-flow' then raise exception 'visitante deveria ler o fundo'; end if;
  if public.cel_registrar_eventos('[{"tipo":"visita","visitante":"v1","visita":"s1","detalhe":{"origem":"whatsapp","dispositivo":"celular"}},
      {"tipo":"produto","visitante":"v1","visita":"s1","alvo":"teste-a"},
      {"tipo":"whatsapp","visitante":"v1","visita":"s1","alvo":"teste-a","detalhe":{"produto":"teste-a"}},
      {"tipo":"marca","visitante":"v1","visita":"s1","alvo":"Samsung"},
      {"tipo":"inventado","visitante":"v1","visita":"s1"},
      {"tipo":"visita","visitante":"","visita":"s1"},
      {"tipo":"tempo","visitante":"v1","visita":"s1","detalhe":{"segundos":95}}]'::jsonb) <> 5 then
    raise exception 'deveria aceitar 5 eventos e recusar 2';
  end if;
end $$;
do $$ begin
  begin update public.cel_produtos set preco = 1 where id = 'teste-a'; raise exception 'VISITANTE MUDOU PREÇO';
  exception when insufficient_privilege then null; end;
  begin delete from public.cel_produtos where id = 'teste-a'; raise exception 'VISITANTE APAGOU';
  exception when insufficient_privilege then null; end;
  begin update public.cel_config set fundo = 'invasor'; raise exception 'VISITANTE MUDOU O FUNDO';
  exception when insufficient_privilege then null; end;
end $$;
do $$ begin
  begin insert into public.cel_produtos (id, nome, categoria, preco) values ('invasor', 'x', 'Celulares', 1); raise exception 'VISITANTE CRIOU';
  exception when insufficient_privilege then null; end;
  begin perform count(*) from public.cel_eventos; raise exception 'VISITANTE LEU EVENTOS';
  exception when insufficient_privilege then null; end;
  begin perform public.cel_painel_estatisticas(null); raise exception 'VISITANTE LEU ESTATÍSTICAS';
  exception when insufficient_privilege then null; end;
end $$;

-- outra pessoa com login, mas que não é o dono
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000aa', true);
do $$ begin
  begin insert into public.cel_produtos (id, nome, categoria, preco) values ('intruso', 'x', 'Celulares', 1); raise exception 'NÃO-DONO CRIOU';
  exception when insufficient_privilege then null; end;
  update public.cel_produtos set preco = 1 where id = 'teste-a';
  if found then raise exception 'NÃO-DONO MUDOU PREÇO'; end if;
  if (select count(*) from public.cel_eventos) <> 0 then raise exception 'NÃO-DONO LEU EVENTOS'; end if;
  if (select count(*) from public.cel_produtos) <> 2 then raise exception 'não-dono não deveria ver o escondido'; end if;
end $$;

-- o dono vê o resumo das estatísticas
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000d0d0', true);
do $$
declare r jsonb := public.cel_painel_estatisticas(null);
begin
  if (r->'totais'->>'visitantes')::int <> 1 or (r->'totais'->>'visitas')::int <> 1 then raise exception 'totais errados: %', r->'totais'; end if;
  if (r->'totais'->>'aberturas')::int <> 1 or (r->'totais'->>'pedidos')::int <> 1 or (r->'totais'->>'tempo_medio_s')::int <> 95 then raise exception 'totais errados: %', r->'totais'; end if;
  if r->'produtos'->0->>'id' <> 'teste-a' or (r->'produtos'->0->>'vistas')::int <> 1 or (r->'produtos'->0->>'pedidos')::int <> 1 then raise exception 'produtos errados: %', r->'produtos'; end if;
  if r->'marcas'->0->>'marca' <> 'Samsung' then raise exception 'marcas erradas: %', r->'marcas'; end if;
  if r->'origens'->0->>'origem' <> 'whatsapp' then raise exception 'origens erradas: %', r->'origens'; end if;
  if jsonb_array_length(r->'por_dia') <> 1 then raise exception 'por dia errado'; end if;
end $$;
delete from public.cel_produtos where id = 'teste-b';
do $$ begin if found is false and (select count(*) from public.cel_produtos where id = 'teste-b') <> 0 then raise exception 'dono não apagou'; end if; end $$;
reset role;
-- as tabelas das scooters continuam intactas
do $$ begin if (select count(*) from public.produtos) <> 8 then raise exception 'mexeu nas scooters'; end if; end $$;
select 'TUDO CERTO' as resultado;
rollback;
