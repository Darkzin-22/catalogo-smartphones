# Instruções para agentes (Codex, Claude e outros)

Site do catálogo de celulares do **Lojão do Queima (Lojas Grupo DC)**, em Palmeira (PR).
No ar em https://smartphones.grupolojaodoqueima.com.br/ (GitHub Pages, ramo `main`, domínio no arquivo `CNAME`).

O dono da loja não é programador. **Responda sempre em português, com palavras simples e sem termos técnicos.**
Explique o que mudou no site, não no código.

## Regras obrigatórias do dono

- Preserve todos os produtos, preços, imagens, especificações e informações existentes.
- Não altere as características reais dos aparelhos.
- Não invente ofertas, descontos ou condições comerciais.
- Preserve as funcionalidades, integrações, links, domínio e contatos existentes
  (WhatsApp da loja: 55 42 9825-4273, o mesmo que já está no site).
- Crie um backup antes de modificar o site (um ramo `backup-...` apontando para o `main` atual).
- Teste as funcionalidades depois das alterações.
- Não use serviços pagos sem autorização.
- Não publique a versão nova antes de validar que ela funciona.

## Segurança

- `config.js` tem só o endereço do Supabase e a chave **pública** (publishable). É assim de propósito.
- **Nunca** coloque no repositório a chave secreta / `service_role` do Supabase, senhas, tokens ou o e-mail do dono.
  O repositório é público e tudo nele aparece no site.
- Se precisar de uma senha ou chave, peça ao dono que a coloque nas configurações do serviço (ex.: segredos do GitHub),
  nunca no chat nem no código.
- O projeto do Supabase é **o mesmo do site das scooters**. Mexa só nas tabelas `cel_...`
  (`cel_config`, `cel_produtos`, `cel_eventos`) e na pasta `fotos/celulares/` do armazenamento.
  Mudança no banco: escreva um arquivo SQL novo em `supabase/` que só acrescente coisas (nada de `drop`/`delete`)
  e peça ao dono para rodar no SQL Editor. Ninguém além do dono tem acesso de escrita ao banco.

## Como o site é feito

Site estático, sem etapa de build e sem dependências. O que está no repositório é o que vai ao ar.

- `index.html`: a página inteira (estilos e uma lista de produtos de reserva dentro dela). **Edite direto nele.**
  Não apague a lista de reserva: ela aparece se o Supabase e o `catalogo.json` falharem.
- `js/regras.js`: cálculo das parcelas (cartão até 21x com a taxa da maquininha, crediário até 18x,
  10x sem juros acima de R$ 1.200,00). Os números vêm da aba "Ajustes" do painel. Não mude as regras sem o dono pedir.
- `js/dados.js`: lê produtos e configurações do Supabase, com o `catalogo.json` de reserva.
- `js/site.js`: liga tudo na página (busca, janela do produto, WhatsApp, fundo).
- `js/produto.js`: tudo o que se mostra de um produto (nome arrumado, marca, link próprio, texto do WhatsApp, parcelas,
  ficha e botão Compartilhar). Usado pelo catálogo e pela página de cada aparelho.
- `js/fichas.js`: ficha técnica dos aparelhos, só com dados confirmados no site do fabricante (com o link da fonte).
  O que não foi confirmado fica em branco. Mostre as mudanças ao dono antes de publicar.
- `produto/<nome>-<memória>-<código>/`: uma página para cada produto (é o link que o botão Compartilhar manda, com foto
  na prévia do WhatsApp e preço para o Google). **Não edite à mão:** são criadas por `node ferramentas/gera-paginas.js`,
  junto com `sitemap.xml` e `img/compartilhar/`. O visual está em `css/produto.css`, e `js/pagina-produto.js` confere o preço
  de agora no banco. Mudou `js/produto.js`, `js/fichas.js`, `js/pagina-produto.js` ou `css/produto.css`? Rode o gerador.
  Só as imagens novas de prévia precisam do pacote `sharp` (a tarefa do GitHub já instala; localmente é opcional).
- `404.html`: link de aparelho novo ou que mudou de nome abre o aparelho dentro do catálogo (`/?p=...`).
- `js/estatisticas.js`: visitas anônimas. Quem tem `localStorage.cat_dono = '1'` não é contado.
- `js/fundos.js`: lista de fundos (original, 20 vídeos em `fundos/`, 15 em alta definição) e as cores.
- `js/fundos-hd.js`: os 15 fundos em alta definição, desenhados ao vivo com WebGL na resolução da tela.
  Só é baixado quando o fundo escolhido é um deles. Para criar um modelo novo, acrescente-o em `MODELOS`
  aqui **e** na lista `HD` de `fundos.js` (os testes conferem que as duas batem). Ids: `^[a-z0-9-]{1,40}$` (regra do banco).
- `painel/`: área do dono (5 toques no logo do rodapé, ou `/painel/`). Login do Supabase do dono.
  Abas: Visitas, Produtos, Novo, Fundo, Ajustes. No celular as abas ficam numa barra embaixo.
- `img/` e `catalogo.json`: **não edite à mão.** A tarefa `.github/workflows/copia-diaria.yml` regrava os dois de hora em hora
  (das 6h43 às 23h43, horário de Brasília) com o que está no Supabase, e refaz as páginas dos produtos.
- `fundos/`: vídeos dos fundos (1080×1350), capas e `fundos/mini/` (miniaturas do painel).

## Testar

```bash
npm test
```

Precisa de Node 22 ou mais novo. Não há nada para instalar.

Para ver no navegador, rode um servidor na pasta do site:

```bash
python3 -m http.server 8000
```

- Site: `http://localhost:8000/` (prévia de um fundo: `?fundo=hd-tunel&cor=vermelho`).
- Painel sem mexer no banco: `http://localhost:8000/painel/?demo=1` (qualquer e-mail e senha entram).

Confira no tamanho de celular (cerca de 390×844) e de computador: sem rolagem para o lado,
fotos carregando, janela do produto abrindo e fechando, botão do WhatsApp com o número certo e nenhum erro no console.

## Publicar

- O que entra no `main` vai ao ar em 1 ou 2 minutos (o navegador pode guardar a versão antiga por até 10 minutos).
- Prefira trabalhar num ramo próprio e abrir um pull request para o dono aprovar.
- Antes de enviar, traga o `main` atualizado (`git pull --rebase origin main`), porque a cópia automática faz commits nele.
- Depois de publicar, abra o site no ar e confira se a mudança apareceu.
