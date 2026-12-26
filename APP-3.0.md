# ZELLA 3.0: prompt mestre para o Claude Code

> **Para o Claude Code:** este documento é a especificação do **ZELLA 3.0**. Leia o documento inteiro antes de escrever código. Depois execute as **10 fases da seção 13**, uma de cada vez, e pare ao fim de cada uma para mostrar o resultado.
>
> O 3.0 **não começa do zero.** Ele parte do código do **ZELLA 2.0** (`Rafaelportugal25/ZELLA-App-2.0`), que já tem 46 rotas funcionando, dados simulados, regras de negócio e testes. O trabalho do 3.0 tem duas partes:
>
> - **refazer toda a camada visual:** design system azul, preto e branco, fotos reais, nova tipografia e telas redesenhadas;
> - **entregar um produto publicável:** repositório próprio, CI no GitHub e um link de preview no ar desde a fase 1.
>
> Quando duas metas entrarem em conflito, a ordem de prioridade é esta: **nada quebrado e nenhum botão morto > fidelidade ao design deste documento > recursos novos.**

---

## 0. Como usar (instruções para o Rafael)

1. Descompacte o kit numa pasta. Dentro dela ficam este arquivo (`PROMPT.md`), a pasta `design-refs-v3/` com as 11 referências (`ref-01.jpg` a `ref-11.jpg`) e o arquivo `photos.manifest.json`.
2. Confira se o Claude Code consegue usar o seu GitHub: no terminal, `gh auth status` deve dizer que você está logado como `Rafaelportugal25`. Se não estiver, rode `gh auth login` antes.
3. Abra o Claude Code **dentro da pasta do kit** e escreva:
   **"Leia o PROMPT.md inteiro e execute a fase 1 da seção 13. Pare no fim da fase e me mostre o link de preview."**
   A fase 1 cria a pasta `ZELLA-3.0/` ao lado deste arquivo, com o projeto dentro.
4. **Depois da fase 1, feche o Claude Code e abra de novo dentro da pasta `ZELLA-3.0/`.** Isso é necessário para ele carregar os agentes revisores e as regras do projeto. Daí em diante, em cada fase, escreva:
   **"Leia APP-3.0.md e PROGRESS.md e execute a fase N."**
   Use a mesma frase se a conversa ficar longa e você abrir uma sessão nova: ele continua de onde parou.
5. Em dois momentos o Claude Code vai pedir que você faça algo no navegador:
   - **Fase 1:** entrar na Vercel uma vez, com o GitHub, para publicar o link de preview.
   - **Fase 10:** confirmar a publicação final.
6. Para ver o app:
   - **Link de preview (qualquer navegador ou celular):** fica no topo do `README.md` e no `PROGRESS.md` e é atualizado a cada fase.
   - **No celular, como app:** instale o **Expo Go** e escaneie o QR code de `npx expo start --tunnel`.

---

## 1. Seu papel e o padrão de qualidade

Você é, ao mesmo tempo, um **design director** de produtos de consumo premium e um **staff engineer** de React Native. Já trabalhou em produtos como Apple Fitness, Strava, Instagram, LinkedIn, Bloomberg e Revolut.

Trabalhe por **primeiros princípios**:

- **Questione cada elemento.** Se um card, um rótulo, uma borda ou uma cor não ajuda o atleta a decidir ou agir, tire.
- **A melhor peça é a que não existe.** Antes de adicionar um componente, veja se um que já existe resolve.
- **Uma decisão vale para tudo.** Cada escolha visual vira token ou componente e vale no app inteiro, nunca numa tela só.
- **Meça.** Contraste, tempo de carregamento, tamanho das imagens e acerto da navegação são números testados, não opiniões.

O padrão de qualidade: **um investidor abre o link no celular e acha que é um produto da Apple ou da Nike, pronto para lançar.** Se uma tela não passa nesse teste, ela não está pronta.

---

## 2. Ponto de partida: o ZELLA 2.0

### 2.1 O que já existe (preserve)

O repositório `Rafaelportugal25/ZELLA-App-2.0` concluiu 11 fases. Os detalhes estão no `PROGRESS.md` dele; o resumo é este:

- **Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router (`app/` na raiz, grupos `(auth)` e `(app)`), zustand persistido, TanStack Query, zod, Reanimated, Jest e Playwright no build web.
- **Domínio completo:**
  - modelos zod (`src/types`) e seeds com datas relativas a hoje (`src/data`);
  - serviços com interface e versão mock (`src/services`);
  - regras de negócio (`src/lib`) e motor de IA determinístico (`src/ai`);
  - contrato da demo do Gabriel (APP.md 7.2) e gatilhos do paywall.
- **46 rotas** listadas em `src/config/routes.ts`, todas cobertas por `tests/e2e/routes.spec.ts`, mais 6 fluxos em `tests/e2e/flows.spec.ts`.
- **Decisões de produto** registradas no `PROGRESS.md` do 2.0, como a de que provas são os eventos pagos e a de que o check-in é separado do post. **Valem no 3.0**, a menos que este documento diga o contrário.
- **APP.md do 2.0:** é a especificação funcional. Continua valendo para comportamento, dados e regras. **Este documento substitui o APP.md em tudo que é visual:** as seções 4, 5 e 5.7 e o layout das telas da seção 8.

### 2.2 O que muda (diagnóstico do 2.0)

| Problema no 2.0                                                                           | Decisão no 3.0                                                                                                                    |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Acento verde-limão ("volt") e fundo azul-marinho                                          | Só **preto, branco e um azul** (seção 6). Nenhum verde, laranja ou amarelo.                                                       |
| Artes vetoriais geradas no lugar de fotos (`SportImage`, sementes `camera:<esporte>:<n>`) | **Fotos reais** de fotógrafos, com licença livre e crédito (seção 7). Nenhuma imagem de IA.                                       |
| Barlow Condensed nos números, visual "esportivo genérico"                                 | **Inter Tight + Inter + IBM Plex Mono**, com um toque editorial de **Instrument Serif** (seção 6.3).                              |
| Muitos cards empilhados com bordas, informação densa demais                               | Menos caixas, mais respiro. Hierarquia feita com tipo e espaço. Fotos grandes.                                                    |
| Abas com o "+" em verde                                                                   | Tab bar flutuante em pílula, com o "+" central em azul (ref-02, ref-04, ref-07).                                                  |
| Avatares só com iniciais em gradientes coloridos                                          | Fotos reais de atletas com rosto não identificável para os personagens principais (7.1); iniciais em preto e branco para o resto. |
| Sem repositório próprio, sem CI e sem link público                                        | Repositório `ZELLA-3.0`, GitHub Actions, PR por fase e preview na Vercel.                                                         |

### 2.3 Escopo do 3.0

- **Funcional e navegável:** todas as 46 rotas e os 6 fluxos continuam funcionando, agora com o visual novo.
- **Login pendente:** as telas de entrar, criar conta, Apple e Google existem e funcionam na demo, mas a autenticação é simulada. O código fica pronto para plugar o Supabase Auth depois (seção 8.3).
- **Dados pendentes:** tudo continua passando pelos serviços mock. Nenhum backend, pagamento ou integração real com relógios nesta versão. O que falta para ir a produção fica listado em `PENDENCIAS.md`.
- **Fora do escopo:** recursos novos de produto que o 2.0 não tem, exceto os pequenos citados nas telas da seção 9.

---

## 3. O produto (resumo para orientar decisões)

O resumo abaixo sai do business concept e do business plan. O detalhe está no APP.md do 2.0, seção 2.

- **Em uma frase:** o ZELLA é a rede social do atleta amador. É o esporte inteiro dele num app só, com gente para treinar junto.
- **Os três comportamentos que ele une:**
  - o perfil profissional do **LinkedIn** (o currículo esportivo);
  - o feed social do **Instagram** (stories, posts e conquistas);
  - os dados de desempenho do **Strava** (treinos, métricas e evolução).
- **O que ele soma a isso:** eventos locais, comunidades com ranking, um plano de treino com IA que se ajusta à recuperação medida pelo relógio e o **Pulse**, notícias e números do esporte no estilo Bloomberg.
- **Público:** atletas amadores de 22 a 40 anos no Rio de Janeiro e em São Paulo, de corrida, Hyrox, crossfit, triathlon, ciclismo, natação, beach tennis, padel, futevôlei, tênis, muay thai e academia. Muitos usam Whoop, Garmin, Apple Watch, Oura ou Fitbit.
- **Modelo:** B2C freemium. O **ZELLA Pro** é pago pelo atleta e libera o plano adaptativo, o Coach, os insights avançados e a recuperação completa. Preço e período continuam "valores de demonstração" (`src/config/pro.ts`).
- **O loop central:** treinar, registrar, ganhar reconhecimento, encontrar gente e eventos, treinar de novo.
- **Idioma:** português do Brasil, tom direto e caloroso, sem anglicismos desnecessários. Os nomes dos esportes ficam como os atletas falam ("Hyrox", "crossfit", "beach tennis").

---

## 4. Norte de design: as 10 regras do ZELLA 3.0

1. **Três cores e só.** Preto, branco e o Azul ZELLA, com uma escala de cinzas. O azul marca **ação, seleção e dado positivo**; nada mais é azul.
2. **Foto é protagonista.** Cada tela principal tem no máximo **uma** foto grande. A foto é real, tem crédito e recebe o tratamento da seção 7.5.
3. **Tipo faz hierarquia.** Números grandes em Inter Tight, rótulos pequenos em caixa alta espaçada, texto em Inter. Nunca use cor para fazer hierarquia.
4. **Uma ação principal por tela.** Cada tela tem no máximo um `Button` com `variant="primary"`, e ele leva `testID` começando por `cta-primary`. O e2e confere que não há dois numa rota. O "+" da tab bar, os chips selecionados e o kudo ativo também são azuis, mas não contam. As outras ações são secundárias ou ícones.
5. **Respiro antes de caixa.** Separe por espaço primeiro, por fio de 1 px depois e por card só quando o conteúdo é tocável como um todo.
6. **Dados no estilo Bloomberg.** Números tabulares, alinhados à direita nas listas, variação com seta e sinal (`▲ 4,2%`). A seta segue a direção do número; **a cor segue o que é bom para o atleta**, como já faz o `isGood` do componente `Delta`. Ritmo e FC de repouso caindo são bons, então ficam azuis. O que piorou usa a cor do texto, sem vermelho.
7. **Toque redondo.** Botões de ícone são círculos de 44 px (ref-01, ref-03). Ações principais são pílulas. A seta `↗` indica "abrir detalhe" (ref-01, ref-04, ref-06).
8. **Movimento com propósito.** Use transições curtas (180–280 ms), mola leve no toque e números que contam até o valor (`CountUp`). Nada pisca nem gira sem motivo. Respeite "reduzir movimento".
9. **Escuro por padrão, claro impecável.** O tema escuro (preto puro) é o padrão. O claro (branco) precisa ficar tão bom quanto: as duas versões são testadas em toda tela.
10. **Tudo funciona.** Todo elemento tocável faz algo visível. Se um recurso não existe, mostre "Em breve" num sheet, nunca um botão morto.

---

## 5. Referências visuais (`design-refs-v3/`)

Use as referências como **direção**, não como cópia. Tire delas o layout, o ritmo e os padrões de interação. **Não copie** marcas, textos, ícones proprietários nem as imagens delas.

| Arquivo      | O que é                               | O que tirar                                                                                                                                                                                                                                  | Onde usar no ZELLA                                                              |
| ------------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `ref-01.jpg` | App de bike elétrica (claro e escuro) | Botões de ícone redondos no topo, controle segmentado de nível, gráfico de barras finas verticais com marcador, card de foto com métricas por cima e seta `↗`, grade de atalhos 2×2 com um bloco em destaque                                 | Detalhe da atividade, grade de atalhos do Início, seletor de zona e intensidade |
| `ref-02.jpg` | App de reserva de quadras de tênis    | Tab bar flutuante em pílula com a aba ativa expandida, data em círculos, CTA em pílula com seta circular, lista de locais com miniatura à direita                                                                                            | Tab bar, lista de eventos e locais, faixa de datas                              |
| `ref-03.jpg` | Ciclista com foto em duotone azul     | **A referência principal.** Foto heroica com gradiente azul, saudação pequena e nome grande, três números de hoje, dois cards de métrica, linha "Todos os dispositivos conectados", CTA azul de largura total, tab bar mínima com ponto azul | Topo do Início ("Hoje"), boas-vindas, treino ao vivo                            |
| `ref-04.jpg` | App de drone (claro)                  | Card "pronto para" com condições em linha, grade de "missões rápidas de IA" com um bloco preto em destaque, galeria com chips de filtro, botão central elevado na tab bar                                                                    | Coach e plano ("Missões rápidas"), galeria do perfil, botão "+"                 |
| `ref-05.jpg` | App de música monocromático           | Disciplina total de preto e branco, título serifado no onboarding ("Your sound. Your world."), listas limpas, gráfico de barras de audiência, equalizador como curva                                                                         | Onboarding, insights, "Seu ano no ZELLA", listas                                |
| `ref-06.jpg` | Dashboard de logística em vidro fosco | Densidade de dados elegante: números enormes, barras finas, cards de vidro, rótulos pequenos. **Troque o laranja pelo azul.**                                                                                                                | Pulse, insights, carga e recuperação                                            |
| `ref-07.jpg` | App de casa inteligente (escuro)      | Chips de "cenas" com ícone, cards de cômodo com interruptor, cards de automação com linha de consumo, tab bar com botão à parte                                                                                                              | Dispositivos e integrações, preferências, modos de treino                       |
| `ref-08.jpg` | App de banco em azul                  | Saldo enorme com os decimais apagados, carrossel de cartões, ações rápidas em grade, barras de uso com porcentagem                                                                                                                           | ZELLA Score e XP, assinatura Pro, progresso de desafios                         |
| `ref-09.jpg` | App de recompensas monocromático      | Topo do perfil em bloco branco com nível e saldo, menu agrupado em blocos, histórico agrupado por mês com valores à direita                                                                                                                  | Perfil (cabeçalho e nível), configurações, histórico de treinos e XP            |
| `ref-10.jpg` | Reserva de quadra (escuro com azul)   | Foto em movimento desfocada no topo, chips de quadra, blocos de data grandes, horários em pílulas, grade de escolha de quadra, preço com CTA azul, avaliações com avatares                                                                   | Detalhe do evento e inscrição, escolha de lote ou horário                       |
| `ref-11.jpg` | App de saúde (claro com azul-marinho) | Card "próxima consulta" escuro com número grande, "visão de saúde" com três métricas, acesso rápido em ícones redondos. **Atenção:** a imagem original está marcada como "AI modified" no Pinterest. Use só o layout, nunca as imagens.      | "Seu dia" no Início, recuperação no plano, próximo evento                       |

**Apps de referência (comportamento):**

- **Strava:** detalhe de atividade, parciais, kudos.
- **Instagram:** stories, toque duplo, grade do perfil.
- **LinkedIn:** currículo esportivo, conexões e recomendações.
- **Bloomberg:** Pulse, faixa de cotações, densidade tipográfica.
- **Fitfolio:** perfil como portfólio de desempenho.

---

## 6. Design system "ZELLA Mono Blue"

Tudo nesta seção vira código em `src/theme/` (`tokens.ts`, `typography.ts`) e componentes em `src/components/ui/`. **Nenhuma cor, fonte ou espaçamento fica escrito direto numa tela.** A regra de lint do 2.0 contra cor escrita direto continua valendo e passa a bloquear também os nomes antigos (`volt`, `good`, `warn` etc.).

### 6.1 Cores

| Token      | Escuro (padrão)        | Claro              | Uso                                                               |
| ---------- | ---------------------- | ------------------ | ----------------------------------------------------------------- |
| `bg`       | `#000000`              | `#FFFFFF`          | Fundo das telas                                                   |
| `surface`  | `#0E0E10`              | `#F5F5F7`          | Cards e sheets                                                    |
| `surface2` | `#17171A`              | `#ECECEF`          | Campos, chips, card dentro de card                                |
| `line`     | `#26262B`              | `#E4E4E7`          | Fios de 1 px e bordas                                             |
| `ink`      | `#FFFFFF`              | `#0A0A0B`          | Texto principal                                                   |
| `muted`    | `#A1A1AA`              | `#5F5F69`          | Texto secundário                                                  |
| `subtle`   | `#8E8E96`              | `#71717A`          | Rótulos pequenos em caixa alta                                    |
| `blue`     | `#1F4BFF`              | `#1F4BFF`          | Preenchimento: CTA, seleção, barras, anel                         |
| `blueText` | `#6F8CFF`              | `#1F4BFF`          | Texto e ícone azul                                                |
| `blueSoft` | `rgba(31,75,255,0.16)` | `#EEF2FF`          | Fundo de chip selecionado e de destaque                           |
| `onBlue`   | `#FFFFFF`              | `#FFFFFF`          | Texto sobre azul                                                  |
| `danger`   | `#FF453A`              | `#D70015`          | **Só** erro e ação destrutiva (apagar, sair, cancelar assinatura) |
| `scrim`    | `rgba(0,0,0,0.55)`     | `rgba(0,0,0,0.45)` | Sobre fotos e atrás de sheets                                     |

Contrastes já calculados, que o `npm run contrast` deve confirmar:

- branco sobre `blue`: 5,99:1;
- `blueText` escuro sobre preto: 6,87:1 e sobre `surface2`: 5,85:1;
- `blue` sobre branco: 5,99:1;
- `muted` escuro sobre preto: 8,19:1;
- `muted` claro sobre branco: 6,31:1;
- `subtle` escuro sobre `surface2`: 5,5:1.

O `blue` (#1F4BFF) **sobre preto dá só 3,51:1**. Por isso ele nunca é texto no tema escuro; texto azul no escuro sempre usa `blueText`.

**Gráficos:**

- a série principal é `blue`;
- a de comparação é `ink` com 35% de opacidade;
- a grade é `line`.

Escala de intensidade (zonas, mapa de calor, recuperação): `blue` em 5 opacidades (40, 55, 70, 85 e 100%), sempre com o rótulo da zona ou o valor ao lado. Opacidades abaixo de 40% somem sobre o preto. **Recuperação não é semáforo:** o anel é azul em qualquer faixa, e a faixa aparece em texto ("Pronto para treinar forte", "Treine leve", "Descanse").

**Fotos são sempre escuras, nos dois temas.** Sobre foto, o gradiente é preto e o texto é branco, mesmo no tema claro. Um gradiente branco lava a imagem e deixa o texto ilegível.

### 6.1.1 Migração dos tokens do 2.0 (codemod da fase 2)

O 2.0 usa nomes que não existem mais. Faça a troca com um codemod (script em `scripts/codemod-tokens.ts`, rodado uma vez e apagado depois), seguindo esta tabela. Depois, **apague as chaves antigas do tipo `Palette`**: o `typecheck` passa a ser a trava contra nomes antigos. O lint continua bloqueando só cores escritas direto e a palavra "Barlow".

| Cor no 2.0                             | Vira no 3.0                            |
| -------------------------------------- | -------------------------------------- |
| `brand`, `brandFill`, `volt`           | `blue`                                 |
| `brandText`, `goodText`                | `blueText`                             |
| `surfaceRaised`                        | `surface2`                             |
| `onFill`, `voltInk`                    | `onBlue`                               |
| `solid` / `onSolid`                    | `ink` / `bg`                           |
| `good`                                 | `blue`                                 |
| `bad`, `badText` em variação de número | `ink` (ver regra 6); em erro, `danger` |
| `badFill`                              | `danger`                               |
| `warn`, `warnText`                     | `muted`                                |

| Variante de texto no 2.0 | Vira no 3.0             |
| ------------------------ | ----------------------- |
| `h1`                     | `title`                 |
| `h2`, `h3`               | `headline`              |
| `caption`                | `callout`               |
| `overline`               | `label`                 |
| `stat`                   | `metric`                |
| `statSm`                 | `metric` com tamanho 22 |

Os tokens novos usam camelCase (`metricXl`, `blueSoft`). Também saem do código:

- `sportColors`: os esportes passam a ser identificados por ícone e nome;
- `art` e `avatarGradients`;
- `tierColors` (bronze, prata, ouro): o nível aparece como texto ("Prata") e um anel azul parcial;
- os gradientes coloridos de story, Pro e conquista: viram só azul→preto;
- `frame.backdrop`: a moldura do web fica preta.

No `app.json`, troque as cores do splash e do ícone adaptativo do Android (`#050B18`, `#0E1F45`) por `#000000`.

### 6.2 Grade, espaço, raios, sombra

- **Espaço:** grade de 4 (4, 8, 12, 16, 20, 24, 32, 40, 56). Margem lateral de 20. Seções separadas por 32.
- **Raios:**
  - `sm` 10: chips e campos;
  - `md` 16: cards pequenos;
  - `lg` 24: cards grandes e fotos;
  - `xl` 32: sheets e herói;
  - `pill` 999.
- **Sombra:** quase nenhuma.
  - Escuro: cards sem sombra, separados pela superfície.
  - Claro: uma só sombra suave (`0 8 24 rgba(10,10,11,0.06)`) para elementos flutuantes, como a tab bar, sheets e o botão "+".
- **Vidro:** `expo-blur` só na tab bar e nos cabeçalhos sobre foto, no iOS. No Android e no web, o fallback é `surface` com 92% de opacidade.
- **Toque:** área mínima de 44×44. Botões de ícone são círculos de 44 (`surface2`). O botão principal tem 56 de altura.

### 6.3 Tipografia (fontes reais, licença SIL Open Font License)

| Família                            | Pacote                                    | Uso                                                                                               |
| ---------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Inter Tight** 500/600/700        | `@expo-google-fonts/inter-tight`          | Títulos, nomes, números grandes                                                                   |
| **Inter** 400/500/600              | `@expo-google-fonts/inter` (já instalado) | Texto, rótulos, botões                                                                            |
| **IBM Plex Mono** 400/500          | `@expo-google-fonts/ibm-plex-mono`        | Faixa de cotações do Pulse, códigos e ids, tempos de parciais                                     |
| **Instrument Serif** 400 e itálico | `@expo-google-fonts/instrument-serif`     | **Acento editorial, só em 3 lugares:** título das boas-vindas, "Seu ano no ZELLA" e título do Pro |

Os quatro pacotes existem no npm. Importe **só os pesos usados**, um por arquivo (por exemplo `@expo-google-fonts/inter-tight/600SemiBold`), para não inflar o bundle. Onde o 2.0 usa `Inter_700Bold` ou `Inter_800ExtraBold` em títulos e números, passe para Inter Tight 700. **Remova a Barlow Condensed.**

Escala, como tokens em `typography.ts`:

| Token       | Família           | Tamanho/altura | Detalhe                                |
| ----------- | ----------------- | -------------- | -------------------------------------- |
| `display`   | Inter Tight 700   | 44/48          | tracking −1,5%                         |
| `hero`      | Inter Tight 600   | 34/38          | nome no Início e no perfil             |
| `title`     | Inter Tight 600   | 24/28          |                                        |
| `headline`  | Inter 600         | 17/22          |                                        |
| `body`      | Inter 400         | 15/22          |                                        |
| `callout`   | Inter 500         | 13/18          |                                        |
| `label`     | Inter 600         | 11/14          | caixa alta, tracking +8%, cor `subtle` |
| `metric-xl` | Inter Tight 600   | 56/56          | `tabular-nums`                         |
| `metric`    | Inter Tight 600   | 28/32          | `tabular-nums`                         |
| `mono`      | IBM Plex Mono 500 | 13/18          |                                        |
| `serif`     | Instrument Serif  | 40/44          |                                        |

Unidades ficam menores e em `muted` ao lado do número (`138 bpm`). Decimais ou segundos podem vir apagados, como em `5:12`**`/km`** ou no saldo da ref-08.

### 6.4 Ícones

Use **lucide-react-native** (já instalado), com traço de 1,75 e tamanho 22. Os ícones são monocromáticos (`ink` ou `muted`); ficam azuis só quando ativos. Não use emoji na interface, exceto em mensagens e posts dos usuários.

### 6.5 Componentes (refazer os do 2.0, mesma API sempre que possível)

Mantenha os nomes e as props dos componentes do 2.0 para não quebrar as telas. Mude o visual. Os novos e os mais importantes:

- **`TabBar`:** pílula flutuante a 12 px do fundo e 16 px das laterais, com fundo `surface` em vidro. São 4 abas (Início, Eventos, Comunidades, Plano) com ícone, e a ativa mostra também o rótulo (ref-02). O botão "+" central é um círculo azul de 56 com sombra (ref-04). Some com a rolagem para baixo e volta para cima, como já faz `TabBarVisibility`.
- **`Button`:**
  - `primary`: pílula azul de 56, texto branco, seta `→` opcional num círculo branco à direita (ref-02);
  - `secondary`: pílula `surface2`;
  - `ghost`: só texto;
  - `danger`: texto `danger`.
- **`IconButton`:** círculo de 44, `surface2`, ícone 20. A variante `onPhoto` usa vidro escuro sobre foto.
- **`PhotoHero` (novo):**
  - foto real em `expo-image`, com 360–460 de altura;
  - gradiente de baixo (`bg` 100% → 0%) e, opcional, o tom azul da seção 7.5;
  - título e números por cima, alinhados embaixo (ref-03, ref-10);
  - crédito do fotógrafo acessível por toque longo ou pelo ícone `ⓘ`.
- **`PhotoCard` (novo):** foto com raio `lg`, métricas sobre um painel de vidro na parte de baixo e seta `↗` num círculo branco (ref-01, terceira tela).
- **`MetricTile`:** rótulo em caixa alta, número `metric`, unidade, ponto de status opcional em azul (ref-03, cards de frequência e oxigênio; lá o ponto é verde, aqui é azul).
- **`StatRow`:** três números lado a lado, rótulo abaixo, sem caixa (ref-03, "Today's stats").
- **`QuickGrid` (novo):** grade 2×2 de atalhos com ícone, título e `↗`. Um dos blocos pode ser o destaque, em `ink` (o branco no escuro) com o texto invertido (ref-01, ref-04).
- **`DateStrip` e `SlotPicker`:** dias em blocos grandes com número em `metric` e dia da semana em `label`; horários em pílulas. O selecionado fica azul (ref-10, ref-02).
- **`ListRow`:** grupo de linhas num bloco `surface` com fios internos, ícone à esquerda, valor e `›` à direita (ref-09).
- **`Segmented` e `Chip`:** chips em pílula `surface2`; o selecionado é `ink` com texto invertido (ref-04, ref-05). O `Segmented` tem o fundo deslizante animado.
- **Gráficos** (`BarChart`, `MiniBars`, `LineChart`, `RingGauge`, `Donut`, `HeatMap`):
  - barras finas de 2–3 px com espaço entre elas (ref-01, ref-06);
  - marcador do valor atual com rótulo em pílula;
  - eixos mínimos.
- **`Ticker`:** faixa contínua em `mono`, valores com `▲`/`▼` (Pulse).
- **`Avatar`:** para os 8 personagens principais, uma foto real de atleta em que o rosto não é identificável (seção 7.1). Para os demais, as iniciais em Inter Tight sobre `surface2`, em `ink`. O anel azul aparece só quando há story não visto. O selo Pro é um "PRO" mínimo em `label` sobre `ink`.
- **`Sheet`, `Toast`, `Skeleton`, `EmptyState`, `ProGate`:** mesmo comportamento do 2.0, visual novo. O skeleton usa `surface2` com brilho suave. O empty state traz uma foto pequena em preto e branco, uma frase e uma ação.

Atualize `/dev/ui` com cada componente nos dois temas. Esse catálogo é a fonte da verdade visual.

### 6.6 Movimento

- **Entrada de tela:** fade e 8 px de deslocamento, em 220 ms.
- **Toque em card:** escala para 0,98.
- **Números:** contam até o valor ao aparecer (600 ms), só na primeira vez.
- **Anel de recuperação:** desenha em 900 ms.
- **Tab bar:** a pílula da aba ativa desliza.
- **Haptics:** leve na seleção, médio no "publicar" e sucesso no check-in.
- **Reduzir movimento:** com a opção ligada no aparelho, tudo isso vira troca simples.

---

## 7. Fotos reais (regra inegociável)

### 7.1 O que vale e o que não vale

- **Vale:** fotos tiradas por fotógrafos e publicadas sob a **Unsplash License** gratuita (não o Unsplash+) ou a **Pexels License**. As duas permitem uso comercial e edição, sem pagamento.
- **Não vale, em nenhuma hipótese:**
  - imagem gerada ou modificada por IA (Midjourney, DALL·E, Firefly, "AI modified" etc.);
  - render 3D, ilustração ou foto com marca d'água;
  - imagens tiradas das referências de design;
  - fotos de banco pagas.
- **Na dúvida, descarte.** Prefira fotos publicadas antes de 2022 e de fotógrafos com portfólio real. Rejeite qualquer foto cuja página tenha tags ou descrição com "AI", "generated", "render" ou "midjourney".
- **Marcas:** evite fotos em que uma marca esportiva (Nike, Garmin etc.) domine o quadro.
- **Rostos de pessoas reais:** os usuários da demo são fictícios, com posts e números inventados. Pôr o rosto de uma pessoa real nesses perfis cria risco de direito de imagem (art. 20 do Código Civil e LGPD) e fere as cláusulas de Unsplash e Pexels contra sugerir endosso. Por isso:
  - avatares e fotos ligadas a um personagem usam só fotos em que **o rosto não é identificável**: de costas, de longe, de capacete, óculos ou boné que escondam o rosto, ou só mãos, pés, tênis e luvas;
  - personagens sem uma foto assim ficam com as iniciais;
  - fotos com rosto reconhecível só aparecem como imagem de ambiente (multidão numa prova, por exemplo), nunca como o "dono" de um perfil.
- **Prova de que é fotografia:** sempre que a página mostrar, registre no manifesto o EXIF da câmera (por exemplo, "Canon EOS R5") e confira se o fotógrafo tem fotos publicadas antes de 2022. Olhar a imagem com Read confirma o conteúdo, mas não basta para descartar IA.

### 7.2 O manifesto

O arquivo `photos.manifest.json` do kit traz **28 fotos do Unsplash já curadas**: 20 de esportes e cidades e 8 para avatares, todas com rosto não identificável. A página de cada uma foi aberta e conferida: licença gratuita (não Unsplash+), nenhuma menção a IA e, na maioria, EXIF de câmera. Cada item tem:

- `slot`: o uso no app;
- `source`, `id`, `page` e `download` (`https://unsplash.com/photos/<id>/download?force=true`);
- `photographer` e `photographerUrl`;
- `description`, `published` e `camera`;
- `sports`: os ids do `SportId` do 2.0. `tags` marca usos extras: `city`, `avatar`, `surf`, `muaythai`, `beach`, `recovery`;
- `alternate` (quando existe): uma segunda opção verificada para o mesmo slot;
- `mustCheck` (quando existe): o que conferir olhando a foto antes de usar.

**Ninguém olhou as imagens ainda;** a curadoria se baseou nas páginas. Na fase 4, depois de baixar, **abra cada foto com Read** e confira:

- se ela mostra o que a descrição diz;
- se não há marca dominando o quadro;
- nos avatares, se o rosto realmente não aparece (o `mustCheck` aponta os casos duvidosos: `avatar-6`, `avatar-7` e `avatar-8`).

Se uma foto falhar, use o `alternate`; se ele também falhar, busque outra pelos mesmos critérios. O bloco `coverage` do manifesto diz o que falta: **beach tennis não tem foto**, e hyrox, a modalidade principal do Gabriel, tem só a de cordas. Comece a ampliação por essas.

Copie o manifesto para `assets/photos/manifest.json`. O download roda no computador do Rafael, que precisa acessar `unsplash.com` (e `pexels.com`, se usar o Pexels).

**Amplie o manifesto** para o feed não repetir imagem. A meta é cerca de 60 fotos; a **regra mínima** é a mesma foto não aparecer duas vezes em 6 posts seguidos. Use os mesmos critérios e a mesma estrutura e priorize os esportes com mais posts nos seeds.

- Faça a busca com **subagentes, um por grupo de esportes**, para poupar o contexto da sessão principal. Cada um devolve só as linhas do manifesto.
- Para cada foto nova: abra a página, confirme a licença, o fotógrafo e o EXIF (7.1), **olhe a imagem baixada** com Read para confirmar o que ela mostra e só então adicione.
- Se as páginas do Unsplash ou do Pexels não abrirem (bloqueio ou página vazia), não invente ids: fique com as fotos do kit, cumpra a regra mínima distribuindo melhor as fotos e anote em `PENDENCIAS.md` quantas faltam.

### 7.3 O script de fotos

Crie `scripts/fetch-photos.ts` (rodado por `npm run photos`) para:

1. ler o manifesto;
2. baixar cada `download`, seguindo redirecionamentos;
3. abortar o item se a resposta não for imagem;
4. com `sharp` (devDependency), corrigir a rotação EXIF, converter para sRGB e gerar estas versões em JPG de qualidade 80:
   - `assets/photos/<slot>.jpg`: 1290 px no lado maior para heróis e cidades, 1080 px para o resto;
   - `assets/photos/thumb/<slot>.jpg`, com 480 px;
   - `assets/photos/thumb-bw/<slot>.jpg`, a miniatura em preto e branco, para o onboarding e os estados vazios (o `expo-image` não tem filtro de cinza no nativo);
5. calcular o `blurhash` de cada foto com `sharp(arquivo).resize(32, 32, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })`, passando o resultado para `encode(pixels, largura, altura, 4, 3)` do pacote `blurhash`;
6. gerar `src/data/photos.generated.ts`, com o `require` de cada arquivo, o blurhash, o crédito e os esportes. **O manifesto curado não é alterado pelo script;**
7. gerar `CREDITS.md` com uma linha por foto: o que mostra, fotógrafo com link e página com link. A tela "Créditos das fotos" lê o `photos.generated.ts`, porque o `CREDITS.md` não pode ser importado pelo app;
8. falhar com mensagem clara se algum item não baixar, para a foto ser trocada.

As fotos ficam **no repositório** (versionadas), para o app funcionar offline e o preview não depender de sites de terceiros. O peso total deve ficar abaixo de 25 MB.

### 7.4 Onde cada foto aparece

Crie `src/data/photos.ts` como registro tipado sobre o `photos.generated.ts`: `slot → { source, thumb, thumbBw, blurhash, credit, sports }`. Depois substitua as sementes de imagem do 2.0:

- **Migração das sementes:** o 2.0 guarda fotos como `camera:<esporte>:<n>` nos modelos, nos stores persistidos e nos testes (`create.test.ts`, `profile.test.ts`). O 3.0 guarda o slot (`photo:run-03`). Suba a versão do `persist` com uma migração que troca cada `camera:*` por um slot do mesmo esporte e atualize esses testes.
- `SportImage` vira `Photo`, que recebe um `slot` ou um esporte com uma chave estável, como o id do post.
- A escolha da foto é determinística: `hash(chave) % fotosDoEsporte`. O mesmo post mostra sempre a mesma foto.
- **Posts e stories:** fotos do esporte do treino.
- **Eventos:** a foto do esporte, ou a da cidade quando o evento é geral.
- **Comunidades:** uma foto fixa por comunidade, definida no seed.
- **Perfil:** capa com a foto do esporte principal. As fotos `avatar-*` (rosto não identificável, 7.1) vão para os personagens principais (Gabriel, Juliana, Ricardo, Lucas, Marina, Camila, André e Thiago), na medida em que existirem; quem ficar sem foto usa as iniciais.
- **Boas-vindas e herói do Início:** `hero-cycling`, `hero-running`, `rio-city` e `sp-city`.
- **Rolo de câmera simulado** (criar post, story): as fotos do esporte escolhido.
- **Fallback:** se uma foto faltar, use um bloco `surface2` com o ícone do esporte. Nunca volte à arte gerada.
- **Mapas e gráficos:** continuam desenhados em código. Eles são visualização de dados, não fotos.

Apague `SportImage` e as funções de cena geradas (`cameraLook` e afins) quando não houver mais uso.

### 7.5 Tratamento das fotos

- Sem filtros pesados: a foto continua natural.
- **Gradiente de leitura:** de preto 100% embaixo a 0% em 55% da altura, sempre que houver texto sobre a foto, **nos dois temas** (6.1). O texto sobre foto é sempre branco.
- **Tom azul (só nos heróis, ref-03):** uma camada `LinearGradient` de `rgba(31,75,255,0.38)` no topo a `rgba(0,0,0,0)` no meio, por cima da foto. Use no herói do Início, nas boas-vindas e no treino ao vivo, nunca no feed.
- **Feed e grade:** foto sem tom, raio `lg`, proporção 4:5 no feed e 1:1 na grade do perfil.
- **Crédito:** `ⓘ` discreto no canto da foto em heróis e em tela cheia. O toque mostra "Foto: Nome · Unsplash". Em Configurações, "Créditos das fotos" lista o `CREDITS.md`.

---

## 8. Arquitetura

### 8.1 Mantém do 2.0

Mantenha estes pontos sem mudar a arquitetura:

- a stack, a estrutura de pastas e os serviços com interface e mock;
- os stores, os hooks de query, o motor de IA e o contrato da demo;
- os testes e os ids fixos (`DEMO_IDS`).

### 8.2 Muda

- **Fontes:** a seção 6.3, carregada no `_layout.tsx` antes de esconder o splash.
- **Fotos:** a seção 7 traz `sharp` e `blurhash` como devDependencies e o registro `src/data/photos.ts`.
- **Tema:** `tokens.ts` e `typography.ts` novos. `ThemeProvider` mantém escuro, claro e sistema, com o **escuro como padrão**.
- **Ícone, splash e favicon:** gere com `scripts/generate-icons.mjs` no visual novo. O símbolo é o "Z" do 2.0 em branco sobre azul `#1F4BFF`, e o splash é o wordmark ZELLA branco sobre preto.
- **Web:** mantenha a moldura de celular em telas largas. No celular, o app ocupa a tela inteira. Coloque título, descrição e imagem de compartilhamento (Open Graph, 1200×630, foto real com o wordmark), para o link ficar bonito quando enviado no WhatsApp. Como o app usa `web.output: "single"` (o `+html.tsx` só vale para saída estática), rode `npx expo customize public/index.html` e coloque as tags nesse arquivo. A `og:image` precisa de URL absoluta no domínio de produção (`https://<domínio>/og.jpg`). Confira as tags no `dist/index.html` gerado.
- **Marca do build:** grave o SHA do commit numa meta tag (`<meta name="zella-build" content="<sha>">`), injetada no build. Assim dá para conferir se o preview atualizou com `curl -s <link> | grep <sha>`.
- **Node:** fixe `"engines": { "node": "22.x" }` no `package.json`, para a CI e a Vercel usarem a mesma versão.
- **Build de preview:** `npm run build:web:prod` roda `expo export -p web` **sem** `EXPO_PUBLIC_DEV_UI`. O `build:web` com `/dev/ui` continua só para os testes.

### 8.3 Login pendente

- Mantenha as telas e o comportamento de conta do 2.0.
- A interface `AuthService` já existe em `src/services/types.ts`. Confira se ela cobre entrar, criar conta, Apple, Google, sair e usuário atual, e complete o que faltar sem mudar o comportamento. Se a implementação mock estiver misturada com outros serviços, mova-a para `src/services/mock/auth.ts`.
- Crie `src/services/supabase/README.md` explicando como trocar pelo Supabase Auth. **Não instale o Supabase** nem crie chaves.
- Na tela de login, uma linha discreta em `muted`: "Versão de demonstração: o login ainda é simulado."

### 8.4 Dados pendentes

- Todos os dados continuam nos seeds e nos serviços mock.
- Cada ponto do código que dependerá de backend recebe um comentário `// PENDENTE(backend): <o quê>`.
- `PENDENCIAS.md` lista, por área, o que falta para produção, gerado a partir desses comentários: autenticação, banco, upload de fotos, notificações push, pagamentos do Pro, integrações de saúde (Apple Saúde, Health Connect, Garmin, Whoop, Oura), IA real no backend, moderação e LGPD.

---

## 9. Telas: o redesign

Para cada tela, a especificação abaixo diz **o layout novo**. O comportamento continua o do APP.md do 2.0, na seção indicada. "Refs" aponta as referências da seção 5.

### 9.1 Boas-vindas (`/welcome`), refs 03 e 05 (APP 8.1)

- Foto em tela cheia com tom azul.
- Quatro cenas se alternam a cada 4 s com crossfade: `hero-running`, `hero-cycling`, `functional` e `rio-city`.
- Wordmark ZELLA pequeno no topo.
- Embaixo, o título em **Instrument Serif**: "Seu esporte inteiro." e, na linha de baixo, em itálico, "Num app só."
- Subtítulo em `body`/`muted`.
- Indicador de página em traços.
- Botões:
  - `primary` "Criar conta";
  - `secondary` "Já tenho conta";
  - link "Ver demonstração", que leva direto ao Início como Gabriel, em 1 toque.

### 9.2 Entrar e criar conta (APP 8.2)

- Tela preta limpa: título `title`, campos `surface2` com rótulo flutuante e Apple e Google como botões `secondary`. O logo da Apple é monocromático; o do Google é **o "G" oficial colorido**, porque as regras de marca do Google não permitem versão monocromática. É a única exceção de cor do app.
- A linha de demo da seção 8.3.
- O teclado nunca cobre o botão.

### 9.3 Onboarding (6 passos), refs 05 e 04 (APP 8.3)

- Barra de progresso fina e azul no topo.
- Uma pergunta por tela, título `title` e opções como cards `OptionCard` com foto pequena em preto e branco à esquerda. O selecionado ganha borda azul de 2 px e o check.
- Conexão de dispositivo no estilo ref-07: card por dispositivo com interruptor e a linha "Conectado".
- O fim tem uma tela preta com "Tudo pronto, {nome}." em `display` e um confete discreto em azul e branco.

### 9.4 Início (`/home`), refs 03, 11, 01 (APP 8.4)

De cima para baixo:

1. **Herói "Hoje"** (ref-03):
   - `PhotoHero` com a foto do esporte principal, com tom azul;
   - no topo, avatar à esquerda e, à direita, busca, notificações (ponto azul com contador) e mensagens;
   - embaixo, "Bom dia," em `callout` e o nome em `hero`;
   - depois, `label` "HOJE" e um `StatRow` com os números do dia (km, tempo, kcal; ou "—" sem treino).
2. **Seu dia** (ref-11): duas `MetricTile` lado a lado:
   - Recuperação "87%" com anel azul pequeno e a frase da faixa;
   - Próxima prova "23 dias" com o nome da prova.
     Abaixo, a linha "● Whoop conectado", em `callout`/`muted` com o ponto azul.
3. **Treino de hoje:** um card `surface` com o nome do treino, esporte, duração e zona, mais o `primary` "Começar treino" (a única ação azul cheia da tela) e o link "Ver plano".
4. **Atalhos** (`QuickGrid`, ref-01): Evento de hoje às 18h (o bloco em destaque), Desafio 78%, 1 pedido de conexão e Comunidade.
5. **Stories:** círculos de 64 com o avatar e anel azul quando não visto; o seu primeiro, com "+".
6. **Abas "Para você", "Seguindo" e "Pulse"** com o `Segmented` e, abaixo, o feed.

A sequência de 12 dias aparece como selo pequeno ao lado do nome ("🔥" proibido; use o ícone `flame` em `ink` e "12 dias").

### 9.5 Pulse (aba do Início), ref 06 + Bloomberg (APP 8.5)

- `Ticker` contínuo em `mono` no topo, com inscrições, ritmo médio da cidade e provas esgotando.
- **Manchete:** foto grande com título `title`.
- **"A semana em números"** em grade de vidro no estilo ref-06, com números `metric-xl` e barras finas.
- Lista de notícias com hora em `mono`, título e miniatura à direita.
- Tudo marcado com o selo "Demonstração", como no 2.0.

### 9.6 Post, feed e stories (APP 8.4 e 8.6)

- **Post:**
  - cabeçalho com avatar 36, nome em `headline`, esporte · bairro · tempo em `callout`/`muted` e `…`;
  - foto 4:5 de borda a borda com raio `lg` e margem de 20;
  - nos posts de treino, um `PhotoCard` com distância, ritmo e tempo sobre vidro na base da foto;
  - ações (kudos, comentar, compartilhar, salvar) em ícones de 22, com a contagem em `callout`.
  - O kudo ativo fica azul cheio, e o toque duplo na foto mostra o ícone de kudo crescendo.
- **Stories:** tela cheia preta, barras de progresso brancas finas, foto real e resposta em campo de vidro.
- **Detalhe da atividade** (ref-01):
  - foto no topo com `StatRow`;
  - gráfico de ritmo em barras finas com marcador;
  - parciais em tabela `mono` alinhada à direita;
  - zonas como barras de intensidade azul;
  - mapa desenhado em linha branca sobre `surface`, com a linha do percurso em azul.
- **Treino ao vivo:** cronômetro `metric-xl` gigante sobre preto, foto com tom azul atrás em 20% de opacidade, três `MetricTile` e botões redondos grandes de pausar e finalizar.

### 9.7 Eventos (`/events`), refs 02 e 10 (APP 8.8)

- Título "Eventos" em `hero` e cidade em `Segmented` (RJ/SP).
- `DateStrip` em blocos.
- Chips de esporte.
- **Destaques:** carrossel de `PhotoCard` grandes (foto real, nome em `title`, data e "Joana e mais 2 conexões vão" com `AvatarStack`).
- **Lista** (ref-02): linhas com texto à esquerda (nome, data, local, preço em `headline`) e miniatura de foto 88×88 com raio `md` à direita.

### 9.8 Detalhe do evento e inscrição, ref 10 (APP 8.8)

- `PhotoHero` com a foto do esporte. Por cima ficam o nome em `title`, o selo do tipo (Prova, Treino aberto) em pílula azul e, à direita, avaliação e compartilhar em pílulas de vidro.
- Faixa "27 conexões e atletas da sua comunidade vão" com avatares.
- **Escolha:**
  - prova: lotes em cards (`SlotPicker`);
  - treino aberto: horários em pílulas;
  - eventos com baterias ou quadras: grade de escolha como na ref-10.
- Informações em `ListRow`: local com o mapa desenhado, organizador, percurso com altimetria em barras finas, kit e regras.
- **Rodapé fixo:** "PREÇO" em `label`, o valor em `metric` e o `primary` com o estado atual (Eu vou, Inscrever-se, Fazer check-in, Check-in feito). Abaixo, uma linha `callout`/`muted` com as condições, como no rodapé da ref-10.
- **Check-in:** QR em branco sobre preto, animação de anel azul, pontos e XP contando.

### 9.9 Comunidades e desafios, ref 08 (APP 8.11)

- **Minhas:** carrossel de capas com foto.
- **Descobrir:** lista no estilo da 9.7.
- **Ranking:** tabela com posição em `metric`, nome, pontos em `mono` à direita e variação `▲`/`▼`.
- **Comunidade:** capa com foto e abas.
- **Desafio** (ref-08):
  - número grande "78%" com o "%" apagado;
  - barra de progresso pessoal e da comunidade, com a porcentagem em pílula sobre a barra;
  - "faltam 22 km · 3,1 km por dia".

### 9.10 Plano, recuperação e Coach, refs 11, 04 e 01 (APP 8.12)

- **Hoje:** `WeekStrip` e o treino em blocos (aquecimento, principal, volta à calma), com duração e zona em barras azuis por intensidade.
- **Recuperação** (ref-11): card escuro com "87%" grande e três métricas (VFC, sono, FC de repouso) com tendência em barras finas.
- **Coach:**
  - topo com "Missões rápidas" em `QuickGrid` no estilo ref-04: "Ajustar a semana" (o bloco destaque), "Treino de 30 min", "Estou cansado" e "Nova prova";
  - conversa limpa, com as mensagens do Coach sem balão (texto em `body`) e as suas em balão `surface2`;
  - a "Nova versão do plano" com antes e depois em duas colunas.

### 9.11 Perfil (`/profile/[userId]`), refs 09 e 05 + LinkedIn (APP 8.13)

- **Capa:** foto do esporte principal, 220 de altura, com gradiente.
- **Bloco de identidade** sobrepondo a capa (ref-09):
  - avatar 96 com anel de nível;
  - nome em `hero`;
  - headline ("Hyrox · Analista financeiro · Barra da Tijuca");
  - à direita, nível "Prata" em `label` e XP em `metric`.
- `StatRow` com treinos, km no ano, horas, provas e conexões.
- Ações: `primary` "Conectar" ou, no seu perfil, `secondary` "Editar perfil", mais "Compartilhar" e "Insights".
- **Destaques:** três `PhotoCard` pequenos.
- **Abas:**
  - Atividade: grade 1:1 de fotos e, abaixo, o histórico agrupado por mês no estilo ref-09, com os valores à direita;
  - Currículo esportivo: linha do tempo no estilo LinkedIn;
  - Recordes: tabela `mono`;
  - Conquistas e Recomendações.
- **Cartão do atleta:** cartão escuro no estilo dos cartões da ref-08, com o tom azul, para compartilhar.

### 9.12 Pessoas, mensagens, notificações, busca (APP 8.9, 8.10, 8.17)

- **Pessoas:** card "Parceiro de treino" com a foto do esporte da pessoa, avatar, motivo em `callout` e `primary` "Conectar". As outras sugestões ficam em `ListRow`.
- **Mensagens:** lista limpa; não lida em `headline` com ponto azul. Na conversa, os seus balões são azuis com texto branco, os do outro são `surface2`, e os cards de treino ou evento têm miniatura de foto.
- **Notificações:** agrupadas (Hoje, Esta semana, Antes), com ponto azul nas novas e aceitar ou recusar inline.
- **Busca:** campo grande no topo e resultados por tipo em `Segmented`.

### 9.13 Insights, Pro, dispositivos, configurações, refs 05, 06, 08, 07, 09

- **Insights** (refs 05 e 06): número principal gigante, barras finas por dia ou semana, cards de vidro e "Seu ano no ZELLA" com o título em Instrument Serif.
- **Pro** (ref-08):
  - fundo preto com tom azul;
  - título serifado "Treine com quem entende você.";
  - cartão "ZELLA PRO" em vidro azul;
  - benefícios em `ListRow` com ícones;
  - planos mensal e anual como cards selecionáveis, com os preços marcados como "valores de demonstração";
  - `primary` "Começar 7 dias grátis (simulado)".
- **Dispositivos** (ref-07): um card por dispositivo com o logo monocromático em `ink` (do pacote `simple-icons`, usado só para identificar a integração), interruptor, "Última sincronização" e uma linha de dado do dia. Strava continua "Em breve".
- **Configurações** (ref-09): blocos agrupados de `ListRow`; "Sair" e "Restaurar demonstração" em `danger`; "Créditos das fotos" com o conteúdo do `CREDITS.md`.

---

## 10. Microcopy

- **Botões:** use verbos curtos ("Começar treino", "Eu vou", "Conectar", "Publicar").
- **Números com contexto:** "faltam 23 dias", "3 conexões vão".
- **Formato brasileiro:** vírgula decimal ("5,2 km"), ponto de milhar ("1.184 km") e datas como "qua, 24 de dez".
- **Erro:** diga o que aconteceu e o que fazer. Exemplo: "Não deu para publicar. Seu treino ficou salvo; tente de novo."
- **Vazio:** convide. Exemplo: "Nenhum treino esta semana. Que tal 20 minutos hoje?"
- Não use exclamação em excesso, "incrível", "revolucionário" nem jargão em inglês ("check-in" e "kudos" estão liberados porque os atletas usam).

---

## 11. GitHub: repositório, CI e preview

### 11.1 Repositório `ZELLA-3.0`

Na fase 1:

O 3.0 começa com **um commit novo, sem herdar o histórico do 2.0.** O histórico continua guardado no repositório do 2.0, e assim os 54 MB de capturas antigas não entram em todo clone do 3.0.

```bash
gh repo clone Rafaelportugal25/ZELLA-App-2.0 /tmp/zella-2.0
SHA=$(git -C /tmp/zella-2.0 rev-parse --short HEAD)
mkdir ZELLA-3.0 && cd ZELLA-3.0
git -C /tmp/zella-2.0 archive HEAD | tar -x
rm -rf screenshots
echo "screenshots/" >> .gitignore
git init -b main && git add -A && git commit -m "Base: ZELLA 2.0 @$SHA"
gh repo create Rafaelportugal25/ZELLA-3.0 --private --source . --push \
  --description "ZELLA 3.0: a rede social do atleta"
```

Depois, ainda na fase 1:

- copie o `PROMPT.md` do kit para a raiz como `APP-3.0.md`;
- copie `design-refs-v3/` para a raiz e `photos.manifest.json` para `assets/photos/manifest.json`;
- renomeie o `PROGRESS.md` do 2.0 para `PROGRESS-2.0.md` e crie um `PROGRESS.md` novo;
- ajuste `tests/e2e/screenshots.spec.ts`, que grava em `screenshots/fase-1`, para gravar em `/tmp/screens/`. As capturas de cada fase vão como imagens nos PRs; só as finais, comprimidas, ficam em `docs/screens/`.

### 11.2 Fluxo por fase

- Cada fase é um branch `fase-N-<nome>` e termina num **pull request** para `main`, aberto com `gh pr create`.
- O PR leva:
  - o resumo do que mudou;
  - o checklist de aceite da fase;
  - capturas do antes e do depois nos dois temas;
  - o link de preview.
- O merge (`gh pr merge --squash`) só acontece **com a CI verde**. Espere a CI com `gh pr checks --watch`.
- **Testes do 2.0:** um teste que confere cor ou texto antigo (por exemplo, `foundation.spec.ts` e `settings.spec.ts` esperam o fundo `rgb(5, 11, 24)`) é atualizado na mesma fase em que o visual muda. Um teste de comportamento **nunca** é afrouxado nem apagado para a CI passar.
- Crie uma issue por fase com o checklist (`gh issue create`) e feche pelo PR (`Closes #N`).
- Crie as labels `fase`, `design`, `bug` e `pendente`.

### 11.3 CI (`.github/workflows/ci.yml`)

Em `push` e `pull_request`, com Node 22 e cache do npm, rodar:
`npm ci` → `npm run typecheck` → `npm run lint` → `npm test` (inclui o contraste) → `npx playwright install --with-deps chromium` → `npm run e2e`.

Configure o Playwright com os reporters `list` e `html` (hoje só tem `list`) e, em falha, suba a pasta `playwright-report/` como artifact.

### 11.4 Preview na Vercel

- O link de preview existe **desde a fase 1** e é atualizado a cada merge.
- **Caminho principal:** Vercel com integração GitHub.
  1. Peça ao Rafael para entrar em vercel.com com o GitHub e importar o repositório `ZELLA-3.0`, ou rode `npx vercel login` e espere ele confirmar no navegador.
  2. Crie `vercel.json` com:
     - `"buildCommand": "npm run build:web:prod"`;
     - `"outputDirectory": "dist"`;
     - `"framework": null`;
     - rewrite de tudo para `/index.html`, porque o app usa `web.output: "single"`;
     - cache longo para `/_expo/static` e `/assets`.
  3. O `main` vira produção, por exemplo `https://zella-3-0.vercel.app`. **Esse é o link para mostrar a investidores.** A Vercel protege com login os previews de cada PR (Deployment Protection), então eles servem só para revisão. Se o Rafael quiser abrir os previews de PR sem login, ele mesmo desliga essa proteção no painel do projeto.
  4. Depois de cada merge, confira que a produção atualizou com a meta `zella-build` (8.2).
- **Se a Vercel ainda não estiver ligada** (o Rafael não fez o login), termine o resto da fase, registre o link como pendência no `PROGRESS.md` e siga. Isso não trava nenhuma fase.
- **Alternativa**, se a Vercel não for possível: EAS Hosting (`npx eas-cli@latest deploy --prod`, com login Expo do Rafael).
- Coloque o link no topo do `README.md`, no `PROGRESS.md` e na descrição do repositório (`gh repo edit --homepage <link>`).
- Nunca faça commit de tokens; use a integração da Vercel ou um secret do GitHub (`VERCEL_TOKEN`) se publicar pela CI.

### 11.5 Revisão por IA no GitHub (opcional)

Se o Rafael quiser revisão automática em cada PR, explique como instalar o app oficial do Claude no GitHub com `/install-github-app` dentro do Claude Code. Isso **depende da chave dele**; não bloqueie nenhuma fase por isso.

---

## 12. Agentes do Claude Code (`.claude/agents/`)

Atualize os 4 agentes do 2.0 para o design novo e crie 2 novos. Cada arquivo tem frontmatter com `name`, `description` e `tools`, e um corpo curto e objetivo. Cada agente responde com uma **lista priorizada de problemas, com arquivo, linha e correção concreta, sem elogios**.

1. **`design-director`** (substitui `product-designer`; tools: Read, Glob, Grep, Bash):
   - confere cada tela contra a seção 6, as 10 regras da seção 4 e as refs citadas na seção 9;
   - reprova: cor fora dos tokens, mais de uma ação azul cheia por tela, número sem `tabular-nums`, foto sem gradiente sob texto, card desnecessário, desalinhamento fora da grade de 4;
   - avalia as capturas de `docs/screens/` ou `/tmp/screens/`.
2. **`photo-curator`** (novo; tools: Read, Glob, Grep, Bash, WebFetch, WebSearch):
   - confere se toda imagem do app vem do registro `src/data/photos.ts`;
   - confere se cada item do manifesto tem página, licença livre e fotógrafo, e se o `CREDITS.md` está completo;
   - abre cada foto para confirmar que é fotografia real e combina com o slot;
   - aponta repetição excessiva no feed;
   - reprova qualquer sinal de IA e qualquer rosto identificável ligado a um perfil fictício (7.1).
3. **`qa-navigator`** (tools: Read, Glob, Grep, Bash):
   - percorre as rotas de `src/config/routes.ts` no build web com Playwright;
   - toca em cada elemento tocável e procura botão morto, erro no console, texto cortado e sobreposição na moldura de 390×844;
   - roda nos dois temas.
4. **`rn-architect`** (tools: Read, Glob, Grep, Bash):
   - revisa o código: tipos, serviços sem acesso direto a seeds nas telas, listas virtualizadas, imagens com `expo-image` e placeholder, tamanho do bundle web;
   - confere os comentários `PENDENTE(backend)`.
5. **`ptbr-copywriter`** (tools: Read, Glob, Grep): revisa textos contra a seção 10 e o tom do APP.md 2.7.
6. **`a11y-perf`** (novo; tools: Read, Glob, Grep, Bash):
   - acessibilidade: `accessibilityLabel` em ícones, ordem de foco, contraste (`npm run contrast`), áreas de toque e "reduzir movimento";
   - desempenho: Lighthouse do link de produção (Acessibilidade ≥ 90 obrigatória; Performance ≥ 85 como meta), peso das imagens, tempo até a primeira tela.

Atualize o `CLAUDE.md` do projeto com as regras deste documento: as 10 regras da seção 4, os tokens, a regra das fotos, o fluxo de PR e os comandos de verificação.

---

## 13. Plano de execução: 10 fases

**Em toda fase:**

- trabalhe no branch da fase;
- rode `typecheck`, `lint`, `test` e `e2e`;
- tire capturas em 390×844 nos dois temas das telas tocadas (Playwright, salvas em `/tmp/screens/fase-N/`) e **olhe as capturas** com a ferramenta Read antes de dizer que a fase acabou;
- atualize `PROGRESS.md` (Pronto, Verificado, Não verificado, Decisões);
- abra o PR, espere a CI verde, faça o merge e confira que o preview atualizou;
- **pare e mostre ao Rafael:** o link de preview, 3 a 6 capturas e o que ficou pendente.

Se uma fase não couber numa sessão, registre no `PROGRESS.md` exatamente onde parou.

### Fase 1. Base 3.0, GitHub e preview

- Repositório `ZELLA-3.0` (seção 11.1), labels, issues das 10 fases e CI (11.3).
- Rode a suíte do 2.0 e registre o estado inicial. Tudo deve passar antes de mudar o visual.
- Os agentes da seção 12, o `CLAUDE.md` atualizado e o `build:web:prod`.
- Preview na Vercel no ar (11.4), ainda com o visual do 2.0.
- O ZELLA 2.0 fica intacto no repositório dele. O 3.0 nunca faz push para `ZELLA-App-2.0`.
- **Aceite:** CI verde no `main`, link público abrindo o app no celular e o README com o link.

### Fase 2. Cores, fontes e marca

- `tokens.ts` e `typography.ts` novos (6.1 a 6.3) e o codemod da seção 6.1.1 no app inteiro. As chaves antigas saem do tipo `Palette`.
- Fontes da seção 6.3 carregadas por peso; Barlow Condensed removida.
- `app.json`, ícone, splash e favicon no visual novo (8.2).
- Lint contra cor escrita direto e "Barlow"; `npm run contrast` com a paleta nova; testes que conferem as cores antigas atualizados.
- Nesta fase as telas ainda têm o layout do 2.0, já com as cores e as fontes novas.
- **Aceite:** `typecheck` verde sem nenhum nome antigo; nenhuma ocorrência de `volt` ou Barlow no código; nenhum verde, laranja ou amarelo em nenhuma rota (o `qa-navigator` confere pelas capturas).

### Fase 3. Componentes e catálogo

- Todos os componentes de `src/components/ui/` refeitos (6.5), mantendo a API.
- Os novos `PhotoHero`, `PhotoCard`, `QuickGrid`, `MetricTile`, `StatRow`, `ListRow` e `SlotPicker`.
- `TabBar` em pílula flutuante, gráficos com barras finas e o movimento da seção 6.6.
- `/dev/ui` completo nos dois temas.
- **Aceite:** `/dev/ui` aprovado pelo `design-director` nos dois temas; regra de uma ação principal por tela verificada no e2e.

### Fase 4. Fotos reais e entrada

- Manifesto ampliado (7.2), `npm run photos`, `photos.generated.ts`, `CREDITS.md` e o registro `src/data/photos.ts`.
- Troca de `SportImage` por `Photo` em todo o app, com a migração das sementes salvas (7.4) e placeholder blurhash.
- Boas-vindas, entrar, criar conta e onboarding (9.1–9.3), o login pendente (8.3) e o Open Graph do link (8.2).
- O agente `photo-curator` roda e os achados são corrigidos.
- **Aceite:**
  - nenhuma arte gerada visível em nenhuma rota;
  - cada foto com crédito;
  - a mesma foto não aparece duas vezes em 6 posts seguidos;
  - fotos abaixo de 25 MB;
  - o fluxo do zero ao Início passa no e2e e "Ver demonstração" chega ao Início em 1 toque;
  - a captura das boas-vindas passa no teste do investidor (seção 1).

### Fase 5. Início, atividade e treino ao vivo

- Início (9.4), detalhe da atividade, registrar treino e treino ao vivo (9.6).
- **Aceite:** o contrato da demo (APP 7.2) aparece inteiro no Início, só um botão azul cheio na tela e os testes do contrato passando.

### Fase 6. Feed, posts e stories

- Os 7 tipos de post, comentários, stories, criar post, criar story e conquista (9.6), além do Pulse (9.5).
- **Aceite:** kudos, salvar, comentar e responder story funcionando e persistindo; o Pulse no estilo da seção 9.5.

### Fase 7. Eventos, comunidades e desafios

- Eventos, detalhe com escolha de lote ou horário, check-in e agenda (9.7–9.8), além de comunidades, ranking e desafios (9.9).
- **Aceite:** inscrever, fazer check-in e ver no perfil e na agenda; ranking e desafio no estilo ref-08 e ref-10.

### Fase 8. Perfil e rede

- Perfil, editar perfil, cartão do atleta e XP (9.11), além de pessoas, mensagens, notificações e busca (9.12).
- **Aceite:** conectar, mandar mensagem e ver a resposta simulada; perfil com grade de fotos e histórico por mês.

### Fase 9. Plano, Coach, insights e Pro

- Plano, recuperação e Coach (9.10), além de insights, Pro, dispositivos e configurações (9.13).
- Gatilhos do paywall revisados no visual novo.
- **Aceite:** Coach com missões rápidas, aplicar e desfazer; assinatura simulada liberando tudo; "Créditos das fotos" em Configurações.

### Fase 10. Polimento, QA, publicação e entrega

- Os **6 agentes rodam no app inteiro.** Tudo o que for crítico ou importante é corrigido; o resto vai para `PENDENCIAS.md` com a label `pendente`.
- Os 6 fluxos e as 46 rotas no e2e, nos dois temas, sem erro no console.
- Lighthouse no link de produção, perfil mobile (`npx lighthouse`, com o Chromium do Playwright em `CHROME_PATH`):
  - **trava:** Acessibilidade ≥ 90;
  - **meta, sem travar:** Performance ≥ 85. Registre a nota e as 3 maiores melhorias possíveis no `PROGRESS.md`, sem entrar em ciclo de otimização sem fim.
- `PENDENCIAS.md` completo (8.4) e `README.md` refeito com:
  - link de preview no topo;
  - 6 capturas;
  - como rodar;
  - estrutura, decisões e créditos.
- Tag e release `v3.0.0` no GitHub (`gh release create v3.0.0`) com as notas.
- **Entrega ao Rafael:** o link do repositório, o link de preview, o roteiro de 2 minutos para mostrar o app a um investidor (os 6 fluxos em ordem) e as 5 pendências mais importantes.

---

## 14. Definição de pronto (3.0)

- [ ] As 46 rotas abrem nos dois temas, sem erro no console e sem botão morto.
- [ ] Só preto, branco, cinzas e o Azul ZELLA na interface; `danger` aparece só em erro ou ação destrutiva.
- [ ] Toda imagem é uma foto real do manifesto, com crédito, ou é um gráfico desenhado. Nenhuma imagem de IA.
- [ ] As fontes são Inter Tight, Inter, IBM Plex Mono e Instrument Serif, esta só nos 3 lugares definidos.
- [ ] Uma ação azul cheia por tela, no máximo.
- [ ] Contraste AA em todo texto (testado) e área de toque ≥ 44.
- [ ] CI verde, 10 PRs com merge, release `v3.0.0`.
- [ ] Link de preview público funcionando no celular, com Open Graph.
- [ ] `PENDENCIAS.md`, `CREDITS.md`, `README.md` e `PROGRESS.md` atualizados.

## 15. O que não fazer

- Não use imagens de IA, ilustrações no lugar de fotos ou imagens das referências.
- Não crie cor, fonte ou espaçamento fora dos tokens, nem traga de volta o verde-limão.
- Não reescreva regra de negócio que já funciona no 2.0 só para "limpar". Se mudar comportamento, registre no `PROGRESS.md`.
- Não implemente backend, login real, pagamento ou integração real; deixe marcado como `PENDENTE(backend)`.
- Não faça commit de chaves, tokens ou `.env`.
- Não use nomes de marcas registradas como nomes de eventos ou comunidades. Continue com "Desafio Híbrido Rio", "Rio Híbrido Club" e os demais do 2.0.
- Não diga que uma tela está pronta sem ter olhado a captura dela.
- Não faça merge com a CI vermelha.

## 16. Depois do 3.0 (só documentar no README)

- Login real com Supabase Auth e banco Postgres com regras por linha.
- Upload de fotos e vídeos com moderação.
- Integrações: Apple Saúde, Health Connect, Garmin e Whoop; o Strava, conforme os termos da API.
- Pagamento do Pro: App Store, Google Play e Pix no web.
- Coach com IA real pelo backend.
- Build nativa com EAS e TestFlight para o beta fechado no Rio e em São Paulo.
