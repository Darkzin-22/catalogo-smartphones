# Catálogo de smartphones · Lojão do Queima

Site do catálogo de celulares do Lojão do Queima (Lojas Grupo DC).
Endereço: https://smartphones.grupolojaodoqueima.com.br/

## Como funciona

- `index.html`: a página do catálogo. Ela busca os produtos no Supabase (o mesmo projeto do catálogo das scooters).
  Se o Supabase falhar, usa a cópia `catalogo.json`; se até ela falhar, usa a lista que já vem dentro da página.
- `painel/`: a área do dono. Abre com **5 toques rápidos no logo da loja no rodapé** (ou em `/painel/`)
  e pede o mesmo e-mail e senha do painel das scooters. Nele dá para:
  - incluir, editar, esconder, reordenar e apagar produtos, trocar fotos, preços e descrições;
  - ver as parcelas calculadas sozinhas: cartão em até 21x sobre o valor à vista com a taxa da maquininha (17,90%),
    crediário em até 18x sobre o valor a prazo e 10x sem juros nos celulares acima de R$ 1.200,00
    (esses números mudam na aba "Ajustes", junto com o WhatsApp e a vitrine do topo);
  - ver as visitas: clientes, aparelhos mais vistos e mais pedidos no WhatsApp, marcas, origem das visitas;
  - escolher o fundo do site (15 em alta definição, 20 vídeos e o original), a cor do brilho, a intensidade e a velocidade.
  - No celular, as partes do painel (Visitas, Produtos, Novo, Fundo, Ajustes) ficam numa barra embaixo da tela.
- `fundos/`: os 20 fundos em vídeo (1080×1350, qualidade original) e as capas; `fundos/mini/` são as miniaturas do painel.
- `js/`: regras de preço (`regras.js`), leitura dos dados (`dados.js`), fundos animados (`fundos.js`),
  estatísticas anônimas (`estatisticas.js`) e a ligação com a página (`site.js`).
  `fundos-hd.js` desenha os fundos em alta definição na hora, na resolução da tela.
- `img/`: fotos dos produtos. As fotos novas enviadas pelo painel ficam no Supabase (pasta `fotos/celulares/`)
  e a cópia diária guarda uma cópia aqui.
- `produto/`: uma página para cada produto, com link próprio para mandar no WhatsApp ou no Instagram (botão Compartilhar).
  São criadas sozinhas; não edite à mão.
- `.github/workflows/copia-diaria.yml`: de hora em hora copia o catálogo do Supabase para `catalogo.json` e refaz as páginas.

## Primeira vez

1. No Supabase (mesmo projeto das scooters), abra o **SQL Editor**, cole o conteúdo de `supabase/celulares.sql` e rode.
   Ele só cria tabelas novas (`cel_...`); não mexe em nada das scooters.
2. Abra o site, toque 5 vezes rápido no logo do rodapé, entre com o e-mail e a senha do painel das scooters
   e, na aba **Produtos**, toque em **Trazer os produtos do site**.

## Para quem for editar (pessoa ou IA)

Leia o `AGENTS.md`: regras do dono, segurança, onde fica cada coisa, como testar e publicar.

## Testes

```bash
npm test
```

Para testar o painel no computador sem mexer no banco: rode um servidor local na pasta do site
(por exemplo `python3 -m http.server 8000`) e abra `http://localhost:8000/painel/?demo=1`.
