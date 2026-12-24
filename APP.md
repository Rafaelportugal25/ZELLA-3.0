# ZELLA — Prompt mestre para o Claude Code

> **Para o Claude Code:** este documento é a especificação completa do MVP navegável do ZELLA. Leia tudo antes de escrever código. Depois siga o **Plano de execução (seção 14)** fase por fase, sem pular as verificações. Quando houver dúvida, a ordem de prioridade é: **navegação completa e sem botões mortos > fidelidade ao design system > quantidade de recursos.**

---

## 0. Como usar este documento (instruções para o Rafael)

1. Crie uma pasta vazia para o projeto (ou use o repositório `ZELLA` do GitHub).
2. Coloque este arquivo na raiz com o nome `APP.md`.
3. Crie a pasta `design-refs/` na raiz e coloque nela as 10 imagens de referência que vêm no kit, com os nomes `ref-01.jpg` a `ref-10.jpg`. A seção 4 descreve cada uma.
4. **Fotos (recomendado):** para o app ficar com cara premium, coloque 12 fotos esportivas de licença livre (por exemplo, do Unsplash) em `assets/images/sports/`, com estes nomes: `run-1.jpg`, `run-2.jpg`, `run-3.jpg`, `bike-1.jpg`, `hybrid-1.jpg`, `hybrid-2.jpg`, `crossfit-1.jpg`, `tri-1.jpg`, `swim-1.jpg`, `padel-1.jpg`, `beach-1.jpg`, `tennis-1.jpg`. Se não colocar, o app usa artes geradas no lugar.
5. Abra o Claude Code na pasta e escreva: **"Leia o APP.md inteiro e execute o plano da seção 14, fase por fase. Pare ao fim de cada fase, rode as verificações e me mostre o resultado."** Se a conversa ficar longa, abra uma sessão nova e diga: **"Leia APP.md e PROGRESS.md e continue de onde parou."**
6. Para ver o app:
   - **No navegador:** `npx expo start --web`
   - **No celular:** instale o app **Expo Go** e escaneie o QR code de `npx expo start`.

---

## 1. Seu papel e a missão

Você é um **staff engineer de mobile e product designer sênior** com experiência em apps de consumo de classe mundial (Strava, Instagram, LinkedIn, Bloomberg, Revolut, Whoop). Sua missão é construir o **MVP navegável do ZELLA**, a rede social esportiva que vai ser a melhor da América Latina.

"Navegável" significa:

- **Todas as telas existem e estão ligadas.** Todo botão, card, aba, chip e ícone leva a algum lugar ou faz alguma coisa visível (abre tela, abre sheet, muda estado, mostra toast). **Nenhum botão morto.**
- **Os dados são simulados, mas parecem reais.** Atletas, treinos, eventos e comunidades do Rio de Janeiro e de São Paulo, em português do Brasil.
- **As ações persistem.** Curtir, seguir, conectar, confirmar presença, entrar em comunidade, concluir treino e editar o perfil ficam salvos depois de recarregar o app.
- **A IA é simulada localmente** por um motor de regras determinístico, com uma interface pronta para trocar por uma IA real no backend depois.
- **Não há backend real, pagamento real nem integração real** com relógios nesta fase. Tudo passa por uma camada de serviços com dados mock, pronta para ser trocada.

O padrão de qualidade é: **um investidor abre o app no celular e acredita que é um produto pronto para lançar.**

---

## 2. O produto

### 2.1 Em uma frase

**O ZELLA é a rede social do atleta: seu esporte inteiro, num app só, com gente para treinar junto.**

Ele une três comportamentos:

- o **perfil profissional do LinkedIn**: um currículo esportivo;
- o **feed social do Instagram**: stories, posts e conquistas;
- os **dados de desempenho do Strava**: treinos, métricas e evolução.

A isso ele soma **eventos locais**, **comunidades com ranking** e um **plano de treino com IA** que se ajusta à recuperação medida pelo relógio.

### 2.2 O problema

A vida esportiva do atleta brasileiro está espalhada em cinco lugares:

- o relógio guarda os dados;
- o Strava registra o treino;
- o Instagram dá visibilidade;
- o WhatsApp organiza o grupo;
- os sites de inscrição vendem a prova.

Nenhuma dessas ferramentas responde às três perguntas que todo atleta faz:

1. **Quem eu sou no esporte?** (perfil e currículo esportivo)
2. **Quem treina perto de mim?** (conexões e comunidades)
3. **O que está acontecendo na minha cidade?** (eventos)

O ZELLA responde às três num só aplicativo.

### 2.3 Contexto de mercado (usar na copy e nos dados simulados de notícias)

- O Brasil tem cerca de **15 milhões de corredores**, 2 milhões a mais que um ano antes.
- As corridas oficiais passaram de **2.827 em 2024 para 5.241 em 2025** (+85%), e o mercado de provas movimentou **R$ 1,1 bilhão**.
- Os centros de atividade física passaram de **22.581 em 2015 para 62.718 em 2025**.
- O Brasil é o **segundo maior mercado do Strava**, com mais de 19 milhões de usuários.
- As atividades de **Hyrox registradas no Strava cresceram 5,8 vezes no Brasil em 2026**.

### 2.4 Público e personas

**Público de lançamento:** atletas amadores de 15 a 39 anos, classes A e B, no Rio de Janeiro e em São Paulo. Treinam cerca de 4 vezes por semana com relógio inteligente e usam pelo menos 4 apps para registrar, mostrar e combinar treinos. O núcleo inicial são **corredores de clube** e **atletas de performance (Hyrox e crossfit)**.

As 4 personas abaixo **devem existir como usuários nos dados simulados**. O usuário logado padrão da demonstração é o **Gabriel**.

| Persona | Perfil | Dor principal | Como o ZELLA ajuda |
|---|---|---|---|
| **Gabriel, 33** (usuário da demo) | Hyrox, analista financeiro, Barra da Tijuca (RJ). Treina 5x/semana. Usa Whoop. | Recuperação, treino e grupo em apps diferentes; nunca sabe se está pronto para treinar forte. | Painel de recuperação, plano com IA que ajusta o treino do dia, comunidade "Rio Híbrido Club" com ranking. |
| **Juliana, 31** | Corredora de clube, publicitária, Pinheiros (SP). Corre 4x/semana. Usa Garmin. 5 provas/ano. | Treino num app, combinado no WhatsApp, inscrição em outro site; descobre tarde as provas dos amigos. | Eventos da cidade com "quem vai", comunidade do clube, perfil com todas as provas. |
| **Ricardo, 42** | Triatleta, advogado, Leblon (RJ). Treina 6x/semana. 7 provas/ano. | Não tem um histórico organizado de desempenho para comparar e mostrar. | Currículo esportivo completo, recordes, insights avançados. |
| **Lucas, 24** | Iniciante, Tijuca (RJ). Corre 2–3x/semana. | Falta de constância e de orientação; treina sozinho. | Plano guiado, desafios, parceiros de treino do mesmo nível. |

### 2.5 O loop central (o coração do produto)

Tudo no app serve a este ciclo. Cada tela deve empurrar o usuário para o próximo passo dele:

```
descobrir/conectar  →  entrar numa comunidade  →  confirmar presença num evento
        ↑                                                    ↓
voltar ao feed  ←  seguir/ajustar o plano  ←  pontos para a comunidade  ←  check-in e post do treino
```

### 2.6 Modelo de negócio e monetização (deve aparecer no app)

- **B2C freemium.** O atleta é usuário e cliente pagante.
- **Única fonte de receita nesta etapa: a assinatura ZELLA Pro.**
- **Princípio:** *o ZELLA não cobra para o atleta participar da rede; cobra para ele evoluir mais rápido.*

**Gratuito (para sempre):**
- Perfil esportivo completo, com conexão ao relógio ou anel.
- Feed, stories, conexões e mensagens.
- Descoberta de eventos, com a lista de quem vai, e check-in.
- Participação em comunidades, desafios e rankings.
- Plano de treino básico: uma semana-modelo genérica, sem ajuste automático.

**ZELLA Pro:**
- Plano de treino com IA que se ajusta ao objetivo, aos treinos feitos e à recuperação do dia.
- Ajustes ilimitados do plano por conversa com o Coach IA.
- Insights avançados: tendências de carga, recuperação, sono e evolução por esporte.
- Comparação com atletas do mesmo nível, esporte e região.
- Selo Pro no perfil.

**Preço:** ainda não definido. No código, o preço fica numa constante de configuração (`PRO_PRICING` em `src/config/pro.ts`). Use valores de **placeholder** (por exemplo, R$ 29,90/mês e R$ 299/ano), sempre com uma nota discreta "valores de demonstração". Nada é cobrado: a assinatura é simulada.

**Pontos de oferta do Pro** (paywall contextual, nunca intrusivo):
1. Quando o usuário define uma prova como objetivo.
2. Quando conecta o relógio e vê seus dados de recuperação pela primeira vez.
3. Quando termina um desafio de comunidade.
4. Ao tocar em qualquer recurso Pro (com prévia borrada do conteúdo).

Clubes, organizadores e marcas fazem parte do ecossistema, **mas não pagam nesta etapa.** Não crie telas de venda para eles.

### 2.7 Idioma, tom e localização

- **Todo o texto da interface em português do Brasil.** Código, nomes de variáveis e comentários em inglês.
- **Tom:** direto, motivador e próximo, como um bom treinador. Frases curtas. Nada de "Olá, usuário!".
- **Formatos brasileiros:** datas `sáb, 18 de out`, números `12,4 km`, `R$ 29,90`, ritmo `5:12 /km`, horas `06:30`. Use `date-fns` com locale `ptBR`.
- **Unidades métricas** (km, kg, m).

---

## 3. Norte de experiência

1. **Dados como protagonistas.** Números grandes, em fonte condensada, com contexto ("+1,2 km vs semana passada"). Inspiração: Bloomberg e Whoop.
2. **Identidade antes de vaidade.** O perfil é um currículo esportivo, não só uma galeria de fotos. Inspiração: LinkedIn.
3. **Social com propósito.** Todo post é esporte: treino, conquista, prova ou check-in. Inspiração: Strava e Instagram.
4. **Local primeiro.** "Perto de você" e "na sua cidade" aparecem em todo lugar.
5. **Premium e calmo.** Muito espaço negativo, poucas cores, um acento forte. Nada de visual poluído de app de academia.
6. **Toda tela tem um próximo passo claro.** Um CTA principal por tela.

---

## 4. Referências visuais e o que tirar de cada uma

> As imagens estão em `design-refs/`. **Use como inspiração de layout, ritmo e acabamento. Não copie marcas, logos, textos nem ilustrações.** Abra cada imagem antes de desenhar as telas correspondentes.

| Arquivo | O que é | O que o ZELLA deve tirar dela | Onde aplicar |
|---|---|---|---|
| `ref-01.jpg` | App fitness claro e minimalista: tira de dias em pílulas pretas com o dia atual em coral, card de peso com número gigante e barras da semana, anel de calorias, barras de macros, cards "Workouts / Meals" com botão pílula preto. | Tira de dias em círculos, número gigante com unidade pequena, mini-gráfico de barras com só o dia atual colorido, cards brancos com cantos grandes, botões pílula pretos no modo claro. | Plano (semana), card "Seu dia" no Início, modo claro. |
| `ref-02.jpg` | Painel de insights escuro (estilo analytics): cards em grade 2x2 com rótulo e ícone pequeno, número grande, medidor semicircular com gradiente, linha do tempo com ponto, chips de métricas com variação verde ▲. | **Bento grid** de métricas; medidor semicircular (gauge) com gradiente; variação com seta e cor; abas em pílula no topo. | Insights, painel de recuperação, métricas do perfil. |
| `ref-03.jpg` | Fintech escura com acento verde-limão neon: card de saldo, ações redondas (sacar, depositar, trocar), lista de transações, barra de navegação com botão central "+" verde. | **Acento volt (verde-limão) sobre fundo quase preto**; ações em círculos com rótulo embaixo; **tab bar com botão central "+" em destaque**; listas densas e limpas. | Tab bar, ações rápidas, listas (atividades, ranking). |
| `ref-04.jpg` | Banco com gradiente azul e cartões de vidro (glassmorphism): carrossel horizontal de cartões, grade de ações rápidas com ícones de linha, barras de uso com porcentagem. | **Gradiente azul profundo** no topo das telas-herói; cartões de vidro em carrossel horizontal; grade de atalhos 4 colunas; barra de progresso com pílula de porcentagem. | Topo do Perfil, carrossel de comunidades, atalhos do Explorar, progresso de desafios. |
| `ref-05.jpg` | Monocromático preto e branco, luxuoso: header branco recortado com avatar e "My Level: Silver", saldo em pontos, menu em grupos arredondados, lista mensal com valores e pontos. | **Sistema de níveis** (Bronze, Prata, Ouro, Elite) com pontos; header contrastante; menus agrupados em blocos arredondados; histórico agrupado por mês. | Nível do atleta, Configurações, histórico de atividades. |
| `ref-06.jpg` | Escuro com gradiente pastel (lima, lilás): saudação grande, cards de ação, gráfico de barras arredondadas por categoria, metas com barra de progresso, meta, guardado e prazo. | **Metas com barra de progresso, valor atual, meta e prazo**; saudação editorial grande; barras com topo arredondado. | Desafios, objetivo de prova, metas semanais. |
| `ref-07.jpg` | App de interiores em tons quentes escuros: tela de boas-vindas com foto em tela cheia e CTA pílula com seta, cards de projeto com avatares sobrepostos, ícones em blocos, carrossel de projetos recentes. | **Onboarding com foto em tela cheia**, título grande e CTA pílula com seta; **avatares sobrepostos** ("+12"); carrosséis com legendas sobre imagem. | Boas-vindas, "quem vai" nos eventos, membros de comunidades. |
| `ref-08.jpg` | Banco escuro com acento lima, mockup em pedestal: saudação com avatar, saldo central, cartões empilhados, **tab bar flutuante em pílula com o item ativo em círculo lima**. | **Tab bar flutuante em pílula**, item ativo em círculo volt; cartões empilhados com profundidade. | Tab bar (decisão final), card "Próxima prova". |
| `ref-09.jpg` | Azul elétrico com brilho e grade sutil: saldo gigante, ações em quadrados de vidro, transações em cards, gráfico de barras com a barra selecionada em azul, filtros Diário/Semanal/Mensal, tab bar flutuante + botão redondo grande. | **Brilho azul (glow) no topo** com grade sutil; gráfico de barras com seleção; **segmented control** Diário/Semanal/Mensal; ação principal em botão circular grande. | Insights, carga semanal no Plano, tela "Pulse". |
| `ref-10.jpg` | App de reserva de quadras de tênis: **fotografia esportiva em tela cheia com desfoque de movimento**, título em caixa alta, chips de quadras, seletor de datas em blocos grandes, horários em pílulas, preço e botão "Book Now" azul, avaliações com avatares. | **Fotografia esportiva dramática como herói**; seletor de data em blocos grandes; horários em chips; rodapé fixo com preço + CTA azul; chips de categoria sobre a foto. | Detalhe de evento, inscrição/lotes, cards de destaque do Explorar. |

### 4.1 Apps de referência

| App | O que levar para o ZELLA |
|---|---|
| **Strava** | Card de atividade com mapa do percurso, 3 métricas em linha (distância, ritmo, tempo), "kudos", segmentos, clubes, recordes pessoais. |
| **Instagram** | Stories com anel de gradiente no topo do feed, carrossel de fotos no post, salvar e compartilhar, grade de posts no perfil, reações rápidas. |
| **LinkedIn** | Perfil como currículo: cabeçalho com capa, headline, experiência (aqui: **provas, clubes, patrocínios**), **recomendações** de treinadores e colegas, "pessoas que você talvez conheça", pedidos de conexão. |
| **Bloomberg** | **Densidade de dados elegante**: ticker horizontal rolando com resultados e números, tipografia forte, hierarquia de notícias, módulos de dados com variação percentual. Vira a aba **"Pulse"**, o terminal de notícias e dados do esporte. |
| **Fitfolio** (portfólio de atleta) | O perfil como **portfólio compartilhável**: cartão do atleta exportável (tipo cartão de visita), destaques fixados, conquistas como coleção. |
| **Whoop / Oura** | Recuperação em anel/medidor com cor por faixa (verde, amarelo, vermelho), sono, HRV e esforço do dia. |

---

## 5. Design system

### 5.1 Direção de arte

**"Midnight Volt":** o ZELLA é **dark-first**, com fundo azul-marinho quase preto, superfícies em camadas, um acento **volt (verde-limão)** para o que é ação e conquista, e o **azul ZELLA** para o que é navegação e informação. Existe um **modo claro "Paper"** completo, inspirado na `ref-01`. **O padrão é o tema escuro.** Em Configurações o usuário pode trocar para Claro ou Sistema.

Esta paleta continua a identidade atual do protótipo do ZELLA (marinho, azul e verde-limão). Não invente outra marca.

### 5.2 Tokens de cor

Defina em `src/theme/tokens.ts` e exponha via tema (contexto + hook `useTheme()`). **Nenhuma cor hardcoded nos componentes.**

| Token | Escuro (padrão) | Claro | Uso |
|---|---|---|---|
| `bg` | `#050B18` | `#FFFFFF` | Fundo da tela |
| `surface` | `#0B1630` | `#F4F6FA` | Cards |
| `surfaceRaised` | `#12204A` | `#FFFFFF` (com sombra) | Cards elevados, sheets |
| `glass` | `rgba(255,255,255,0.06)` + blur 20 | `rgba(255,255,255,0.7)` + blur 20 | Cards de vidro sobre fotos/gradientes |
| `line` | `#1C2A4A` | `#E6E9EF` | Bordas e divisórias |
| `ink` | `#FFFFFF` | `#0A0A0A` | Texto principal |
| `muted` | `#9AA3B8` | `#6B7280` | Texto secundário |
| `brand` | `#3B6FF5` | `#2559EB` | Links, seleção, informação, botões secundários |
| `navy` | `#0E1F45` | `#0E1F45` | Gradientes, headers |
| `volt` | `#C8F542` | `#C8F542` | **Ação principal, conquistas, item ativo da tab bar, PRs** |
| `voltInk` | `#0A0A0A` | `#0A0A0A` | Texto sobre volt (sempre escuro) |
| `good` | `#22C55E` | `#16A34A` | Variação positiva, recuperação alta |
| `warn` | `#F5B82E` | `#B7791F` | Recuperação média, atenção |
| `bad` | `#FF5A4E` | `#E0352B` | Recuperação baixa, erro |
| `pro` | gradiente `#3B6FF5 → #C8F542` | igual | Selo e telas Pro |

**Gradientes nomeados:**
- `heroBlue`: `#0E1F45 → #050B18`, com um brilho radial `#3B6FF5` a 35% de opacidade no topo (ref-09).
- `photoScrim`: preto 0% → 85% de baixo para cima, sobre fotos.
- `pro`: `#3B6FF5 → #C8F542` diagonal.
- `story`: `#C8F542 → #3B6FF5` no anel dos stories não vistos.

**Regra de ouro do acento:** no máximo **um elemento volt dominante por tela** (o CTA principal ou o dado mais importante).

**Contraste:** no tema claro, o volt **nunca** é usado como cor de texto ou de ícone sobre fundo claro; ali ele só aparece como fundo de botão ou de selo, com `voltInk` por cima. Crie `scripts/contrast.ts`, que calcula o contraste dos pares texto/fundo dos tokens nos dois temas e falha abaixo de 4,5:1 (3:1 para números grandes). Ele roda em `npm test`.

### 5.3 Tipografia

- **UI:** `Inter` (400, 500, 600, 700, 800).
- **Números e títulos esportivos:** `Barlow Condensed` (600, 700, 700 itálico). Todo número de destaque (distância, ritmo, tempo, pontos, recuperação, contadores) usa esta fonte, com `fontVariant: ['tabular-nums']`.
- Carregue com `@expo-google-fonts/inter` e `@expo-google-fonts/barlow-condensed`.

| Estilo | Fonte | Tamanho / altura de linha | Uso |
|---|---|---|---|
| `display` | Barlow Condensed 700 | 56 / 56 | Número-herói (ex.: recuperação 87%) |
| `stat` | Barlow Condensed 700 | 32 / 34 | Métricas em cards |
| `statSm` | Barlow Condensed 600 | 22 / 24 | Métricas em linha |
| `h1` | Inter 800 | 28 / 34 | Título de tela |
| `h2` | Inter 700 | 20 / 26 | Título de seção |
| `h3` | Inter 600 | 16 / 22 | Título de card |
| `body` | Inter 400 | 15 / 22 | Texto |
| `caption` | Inter 500 | 12 / 16 | Legendas |
| `overline` | Inter 600, caixa alta, espaçamento 1.2 | 11 / 14 | Rótulos de card (ex.: `RECUPERAÇÃO`), como na ref-01 |

Suporte a tamanho de fonte dinâmico do sistema (limite `maxFontSizeMultiplier` de 1.3 nos números grandes).

### 5.4 Espaçamento, raios, sombras e movimento

- **Grade de 4 pt.** Espaçamentos: 4, 8, 12, 16, 20, 24, 32, 40.
- **Margem lateral das telas:** 20.
- **Raios:** chip 999, botão 999 (pílula), card 24, card grande/herói 32, sheet 28 (topo).
- **Sombras:** no modo escuro, use borda `line` em vez de sombra; no claro, sombra suave `0 8 24 rgba(10,10,10,0.08)`.
- **Movimento** (Reanimated):
  - toques com escala 0.97 e haptic leve;
  - transições de tela nativas (push) e sheets com mola (`damping 18`);
  - números animam contando até o valor ao aparecer;
  - anéis e barras animam do zero;
  - kudos/curtida com "pop" e partículas volt discretas;
  - respeitar "Reduzir movimento" do sistema.
- **Ícones:** `lucide-react-native`, traço 1.75, tamanho 22 (tab bar 24).

### 5.5 Componentes (em `src/components/ui/`)

Na fase 1, crie só a base (tema, `Screen`, `Header`, `TabBar`, `Button`, `Card`, `Chip`, `StatBlock`, `Sheet`, `Toast`, `Skeleton`, `EmptyState`). **Os demais são criados quando a primeira tela precisar deles.** Cada componente novo entra no catálogo `app/dev/ui.tsx` (rota `/dev/ui`, visível só em desenvolvimento), que mostra todos nos dois temas.

Cada componente é tipado, com variantes, estados (normal, pressionado, desabilitado, carregando) e acessibilidade. Todo `Pressable` tem `onPress` (regra de lint na seção 14.4).

| Componente | Especificação |
|---|---|
| `Screen` | Wrapper com safe area, fundo do tema, `ScrollView` opcional com pull-to-refresh, padding lateral 20 e espaço inferior para a tab bar flutuante. |
| `Header` | Título grande (h1) que encolhe ao rolar (estilo iOS large title), ações à direita em botões circulares de vidro 40x40 (ref-01, ref-09). |
| `TabBar` | **Pílula flutuante** a 16 pt da base, fundo `surfaceRaised` (com `expo-blur` só no iOS; nas outras plataformas, cor sólida com 95% de opacidade), 5 itens: Início, Eventos, **+**, Comunidades, Plano. Item ativo em **círculo volt** com ícone escuro (ref-08). O "+" é um círculo volt maior, levemente elevado (ref-03). Some ao rolar para baixo e volta ao rolar para cima. |
| `Button` | Variantes: `primary` (volt, texto escuro), `secondary` (brand), `ghost`, `outline`, `dark` (preto no claro, ref-01), `danger`. Tamanhos sm/md/lg. Ícone opcional. Pílula. |
| `IconAction` | Círculo 56 com ícone + rótulo embaixo (ref-03). |
| `Chip` / `ChipGroup` | Filtros selecionáveis, com ícone de esporte opcional. Rolagem horizontal. |
| `SegmentedControl` | Diário / Semanal / Mensal (ref-09), indicador deslizante animado. |
| `Card` | `surface`, raio 24, padding 16, variantes `glass` (fundo translúcido + borda `line`; blur real só no iOS) e `photo` (imagem de fundo + scrim). |
| `BentoGrid` | Grade de cards de métricas 2 colunas, com cards de 1x1, 2x1 e 1x2 (ref-02). |
| `StatBlock` | Overline + número em Barlow Condensed + unidade pequena + variação (▲ verde / ▼ vermelho) (ref-01, ref-02). |
| `RingGauge` | Anel ou semicírculo SVG com gradiente e valor central animado. Cores por faixa: ≥67 good, 34–66 warn, ≤33 bad (ref-02). |
| `MiniBars` | Barras verticais da semana, só a atual colorida (ref-01). |
| `BarChart` | Barras arredondadas com seleção por toque e valor flutuante (ref-09). |
| `Sparkline` / `LineChart` | Linha com área em gradiente, ponto no último valor (ref-03). |
| `ProgressBar` | Barra com pílula de porcentagem, rótulos atual/meta/prazo (ref-04, ref-06). |
| `DateStrip` | Tira de dias da semana em círculos (ref-01); variante `blocks` com blocos grandes de data (ref-10). |
| `Avatar` | Tamanhos xs–xl, anel de story (gradiente `story`), selo Pro, indicador online. |
| `AvatarStack` | Avatares sobrepostos com "+N" (ref-07). |
| `SportIcon` / `SportBadge` | Ícone e cor por esporte (ver 5.6). |
| `Ticker` | Faixa horizontal rolando continuamente com itens "valor + variação" (Bloomberg). Pausa ao tocar. |
| `ActivityMap` | Percurso desenhado em SVG (polyline suave) sobre fundo de "mapa" estilizado com ruas em linhas finas; início e fim marcados. Gerado a partir de pontos mock. Sem SDK de mapas. |
| `Sheet` | Bottom sheet **próprio**, feito com `Modal` transparente + Reanimated + Gesture Handler: alça, entrada com mola, arrastar para fechar, toque no fundo escurecido fecha. Um `SheetProvider` permite abrir sheets de qualquer lugar (`openSheet(<Conteudo />)`). **Não use `@gorhom/bottom-sheet`**, que tem problemas no web. |
| `Toast` | Mensagem curta no topo com ícone (sucesso volt, erro bad). |
| `Skeleton` | Placeholder com brilho deslizante para todos os carregamentos. |
| `EmptyState` | Ilustração simples em SVG + título + texto + CTA. |
| `ProGate` | Envolve conteúdo Pro: em vez do conteúdo real, mostra uma **prévia falsa esmaecida** (mesmo layout, dados de exemplo, opacidade 0,35) com um overlay em gradiente escuro, selo Pro e CTA "Testar o Pro". **Não depende de blur**, que não funciona no Android. |
| `LevelBadge` | Nível do atleta (Bronze, Prata, Ouro, Elite) com barra de progresso para o próximo (ref-05). |

### 5.6 Esportes (catálogo fixo em `src/data/sports.ts`)

Corrida, Ciclismo, Hyrox, CrossFit, Triathlon, Natação, Musculação, Padel, Beach tennis, Tênis, Futebol, Yoga.

Cada esporte tem: `id`, `name`, `icon` (lucide), `color` (tom próprio, discreto), `metrics` (quais métricas fazem sentido: corrida → distância, ritmo, tempo, elevação, FC; musculação → séries, volume, tempo; padel/tênis/beach tennis → partidas, sets, tempo, FC; Hyrox → tempo total, estações, corrida; natação → distância, ritmo/100 m).

### 5.7 Imagens

O app precisa de **fotografia esportiva** com cara premium (ref-07, ref-10).

- Crie o componente `SportImage` que recebe um `seed` e um esporte e renderiza:
  1. uma foto local de `assets/images/sports/` se existir (nomes na seção 0, passo 4; o mapa esporte → arquivos fica em `src/data/images.ts`, com `require` estático); senão
  2. uma **arte generativa em SVG** (gradiente do esporte + formas abstratas de movimento, como linhas diagonais e curvas de velocidade), sempre bonita, nunca um retângulo cinza. **Não use filtros SVG** (`feTurbulence`, `feGaussianBlur`): o `react-native-svg` não os suporta bem.
- **Não faça hotlink de imagens da internet** nem tente baixar fotos durante o desenvolvimento. Se as fotos da seção 0 não existirem, use a arte gerada e siga em frente.
- Crie também o **ícone do app** e a **splash** (marca ZELLA: "Z" branco sobre quadrado arredondado marinho `#0E1F45`, como no protótipo atual).
- Avatares: iniciais sobre gradiente, ou imagens locais de licença livre. **Nunca use fotos de pessoas famosas reais.**

---

## 6. Arquitetura técnica

### 6.1 Stack

Estas decisões estão **fechadas**; não troque sem me perguntar.

- **Expo + React Native + TypeScript (`strict: true`).** Crie o projeto com `npx create-expo-app@latest` e mantenha o SDK que ele gerar. **Instale toda dependência com `npx expo install`** (e não `npm install`), para as versões baterem com o SDK. Não altere o `babel.config.js`: o `babel-preset-expo` já configura o Reanimated.
- **Expo Router** (rotas por arquivo, tabs, stacks, modais)
- **Estilo:** `StyleSheet` com os tokens do tema (sem NativeWind).
- `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `react-native-safe-area-context`, `expo-image`, `expo-linear-gradient`, `expo-blur` (só iOS), `expo-haptics`, `lucide-react-native`.
- **Listas:** `FlatList` otimizada (`keyExtractor`, `getItemLayout` quando possível, `removeClippedSubviews`).
- **Estado:** `zustand` com `persist` usando `@react-native-async-storage/async-storage`, para sessão, preferências e ações do usuário. **A navegação inicial espera a hidratação** (`useStore.persist.hasHydrated()`), com a splash na tela, antes de decidir a rota.
- **Dados:** `@tanstack/react-query` sobre uma **camada de serviços mock** com latência simulada (300–700 ms) e erro simulado opcional.
- **Validação:** `zod` para os modelos e formulários.
- **Datas:** `date-fns` com locale `ptBR`.
- **Qualidade:** ESLint + Prettier, `tsc --noEmit` sem erros.
- **Testes:** Jest (`jest-expo`) para lógica (motor do plano, pontuação, gating Pro, coerência dos seeds, contraste); Playwright no build web para os testes de navegação (seção 14.4). Build web com `"web": { "output": "single" }` no `app.json`, `npx expo export -p web` e `npx serve dist`.

O app precisa rodar **no navegador (Expo web)** e **no celular (Expo Go)**. No navegador, mostre o app dentro de uma moldura de celular centralizada (390 x 844) quando a janela for larga.

### 6.2 Estrutura de pastas

```
app/
  _layout.tsx                # providers: tema, query, gesture, sheet, toast, fontes
  index.tsx                  # redireciona: sem sessão → /welcome; sem onboarding → /onboarding; senão → /(tabs)/home
  welcome.tsx
  (auth)/login.tsx
  (auth)/signup.tsx
  onboarding/[step].tsx
  (tabs)/_layout.tsx         # TabBar flutuante
  (tabs)/home/index.tsx      # Início: Seu dia + stories + feed (Para você / Seguindo / Pulse)
  (tabs)/events/index.tsx    # Explorar eventos
  (tabs)/create.tsx          # tela vazia; no _layout das tabs: listeners={{ tabPress: e => { e.preventDefault(); openCreateSheet(); } }}
  (tabs)/communities/index.tsx
  (tabs)/plan/index.tsx
  post/[id].tsx
  story/[userId].tsx         # modal tela cheia
  activity/new.tsx           # registrar treino
  activity/live.tsx          # treino ao vivo (cronômetro)
  activity/[id].tsx          # detalhe da atividade
  event/[id]/index.tsx
  event/[id]/checkin.tsx
  agenda.tsx
  community/[id].tsx
  community/new.tsx
  challenge/[id].tsx
  people/index.tsx           # conexões e sugestões
  messages/index.tsx
  messages/[threadId].tsx
  profile/[userId].tsx       # perfil (o próprio usa /profile/me)
  profile/edit.tsx
  profile/card.tsx           # cartão do atleta compartilhável
  insights.tsx
  coach.tsx                  # Coach IA (chat)
  devices.tsx
  pro.tsx                    # paywall
  notifications.tsx
  search.tsx
  settings/index.tsx
  settings/privacy.tsx
  dev/ui.tsx                 # catálogo de componentes (só em desenvolvimento)
src/
  components/ui/             # design system (seção 5.5)
  components/feature/        # PostCard, ActivityCard, EventCard, CommunityCard, PersonCard...
  theme/                     # tokens, tipografia, ThemeProvider
  data/                      # seeds mock (seção 10)
  services/                  # interfaces + implementações mock (seção 6.3)
  ai/                        # motor do plano e do coach (seção 11)
  store/                     # zustand (session, prefs, social, plan)
  hooks/
  lib/                       # formatadores pt-BR, utilidades
  config/                    # flags.ts, pro.ts, routes.ts (lista de todas as rotas com IDs fixos, usada nos testes)
  types/                     # modelos zod + tipos
assets/
design-refs/                 # referências (não empacotar no app)
.claude/agents/              # subagentes (seção 14.1)
CLAUDE.md                    # memória do projeto (seção 14.2)
```

### 6.3 Camada de serviços (pronta para backend real)

Defina **interfaces** em `src/services/types.ts` e implemente `Mock*Service` que lê os seeds e persiste mudanças localmente. As telas **só** falam com hooks do React Query que chamam essas interfaces. Trocar por um backend real (Supabase, ou a API em Java descrita na proposta de desenvolvimento) deve exigir mudar apenas `src/services/index.ts`.

Serviços: `AuthService`, `UserService`, `FeedService`, `ActivityService`, `EventService`, `CommunityService`, `ConnectionService`, `MessageService`, `PlanService`, `CoachService`, `HealthService`, `ProService`, `NotificationService`, `SearchService`, `NewsService` (Pulse).

### 6.4 Integrações de saúde (simuladas)

- `HealthService` com provedores: **Apple Saúde**, **Health Connect** (Android), **Garmin**, **Whoop**, **Oura**. Cada um tem estado `desconectado → conectando → importando últimos 90 dias → conectado` com animação.
- Ao conectar, o serviço gera treinos, sono, HRV, frequência cardíaca de repouso e recuperação realistas para os últimos 90 dias.
- **Strava:** mostre o item como "Em breve" e não implemente importação. Os termos da API do Strava restringem o uso dos dados em IA e a exibição para outros usuários, então o ZELLA vai priorizar Apple Saúde e Health Connect. Deixe a flag `FEATURE_STRAVA_IMPORT = false` em `src/config/flags.ts`.

### 6.5 Princípios de código

- Componentes pequenos e puros; lógica em hooks.
- Nada de `any`. Modelos com `zod` e tipos inferidos.
- Listas longas com `FlatList` otimizada; imagens com `expo-image` e cache.
- Todo texto da UI centralizado em `src/lib/copy.ts` (pronto para i18n).
- Acessibilidade: `accessibilityRole`, `accessibilityLabel` em todos os ícones-botão, alvos de toque ≥ 44 pt, contraste AA.
- **Toda tela tem `testID="screen-<nome>"`** no contêiner raiz, para os testes.
- **IDs fixos nos seeds** para as entidades da demo: `u_gabriel`, `u_juliana`, `u_ricardo`, `u_lucas`, `e_desafio_hibrido_rio`, `e_simulado_box_barra`, `c_rio_hibrido`, `c_pinheiros_run`, `ch_100km_outubro`.

---

## 7. Mapa de navegação

```
/welcome ─┬─ /signup ─→ /onboarding/1…6 ─→ /(tabs)/home
          └─ /login  ─────────────────────→ /(tabs)/home
          └─ "Ver demonstração" ─────────→ entra como Gabriel, direto no /(tabs)/home

TABS (pílula flutuante):
  Início ─────── Seu dia · Stories · [Para você | Seguindo | Pulse]
  Eventos ────── Destaques · Filtros · Lista · Minha agenda
  [+] ────────── Sheet: Registrar treino · Treino ao vivo · Post/foto · Conquista · Story · Criar evento (só founders)
  Comunidades ── Minhas · Descobrir · Ranking da cidade
  Plano ──────── Hoje · Semana · Mês · Coach IA · Recuperação

HEADER DO INÍCIO: avatar (→ meu perfil) · busca · notificações · mensagens
DE QUALQUER LUGAR: avatar/nome de alguém → /profile/[id]; evento → /event/[id]; comunidade → /community/[id]
```

**Atalho obrigatório:** na tela de boas-vindas, o botão **"Ver demonstração"** entra direto como Gabriel, com onboarding concluído e dados populados. Isso garante que qualquer pessoa navegue o app em 1 toque.

### 7.1 Onde cada tela secundária é aberta

| Rota | Pontos de entrada |
|---|---|
| `/people` | Header do Início (ícone de pessoas ao lado das mensagens), card "Pessoas que você talvez conheça" no feed, perfil ("Conexões"), notificação de pedido. |
| `/messages` | Header do Início, botão "Mensagem" no perfil de outra pessoa, compartilhar post. |
| `/agenda` | Botão "Minha agenda" em Eventos, card "Próxima prova" no Início, perfil (provas futuras). |
| `/insights` | Botão "Insights" no próprio perfil, card "Sua semana em números" no Pulse, cards de métricas do Plano. |
| `/devices` | Onboarding passo 5, Configurações, card "Conecte seu relógio" no Plano quando não há dispositivo. |
| `/coach` | Botão "Coach IA" no Plano, "Trocar treino" no treino de hoje. |
| `/pro` | Todo `ProGate`, os 4 gatilhos, Configurações > ZELLA Pro. |
| Histórico de XP | Toque no `LevelBadge` do próprio perfil. |
| `/dev/ui` | Só em desenvolvimento: item escondido em Configurações (tocar 5 vezes na versão do app). |

### 7.2 Contrato da demonstração (estado inicial do Gabriel)

Ao entrar por "Ver demonstração" (ou depois de "Restaurar dados da demonstração"), o estado é **exatamente** este, para a demo sempre contar a mesma história:

| Item | Valor |
|---|---|
| Usuário | Gabriel (`u_gabriel`), Hyrox, nível Intermediário, Barra da Tijuca (RJ), nível de atleta **Prata** (perto de Ouro) |
| Assinatura | **Free** (o toggle "Simular ZELLA Pro" mostra o estado Pro) |
| Dispositivo | Whoop conectado, últimos 90 dias importados |
| Recuperação hoje | **87%** (faixa verde) |
| Sequência | **12 dias** |
| Prova-objetivo | "Desafio Híbrido Rio" (`e_desafio_hibrido_rio`), **daqui a 23 dias**; Juliana não vai, mas 6 conexões vão |
| Evento de hoje | "Simulado de Estações · Box Barra" (`e_simulado_box_barra`), **hoje às 18h**, com presença confirmada, para mostrar o check-in |
| Comunidades | **Founder** do "Rio Híbrido Club" (`c_rio_hibrido`, 2º no ranking do Rio); membro de mais 2 |
| Desafio ativo | "100 km em outubro" (`ch_100km_outubro`), 78% concluído |
| Social | 214 conexões, **1 pedido de conexão pendente** (Lucas), **3 mensagens não lidas** (uma da Juliana), **5 notificações não lidas** |
| Stories | 6 stories não vistos de conexões |

As datas do mês dos desafios e eventos são derivadas de hoje (ex.: o desafio usa o mês corrente no nome).

---

## 8. Telas (especificação detalhada)

> Para cada tela: implemente **estado carregando (skeleton), vazio, erro (com "tentar de novo") e normal.** Todos os toques fazem algo.

### 8.1 Boas-vindas (`/welcome`), ref-07 e ref-10

- Foto esportiva em tela cheia (`SportImage`, corrida ao amanhecer na orla), scrim escuro de baixo para cima.
- Logo ZELLA (wordmark em Inter 800, espaçamento largo) no topo esquerdo.
- Título grande: **"Seu esporte inteiro. Num app só."**
- Subtítulo: "Perfil, treinos, eventos e comunidades. Com gente para treinar junto."
- Carrossel automático de 3 slides (Identidade, Comunidade, Plano com IA), com indicadores em pílula.
- CTA pílula volt com seta: **"Criar conta"**. Link: "Já tenho conta". Botão `ghost`: **"Ver demonstração"**.

### 8.2 Login e cadastro

- Campos e-mail e senha (validação zod: e-mail válido, senha ≥ 6), mostrar/ocultar senha.
- Botões "Continuar com Apple" e "Continuar com Google" (simulados).
- Cadastro: nome, e-mail, senha, aceite de termos e privacidade (LGPD).
- Mensagens de erro em linha, em português.

### 8.3 Onboarding (6 passos, barra de progresso no topo, "Pular" onde fizer sentido)

1. **Quais esportes você pratica?** Grade de chips grandes com ícone (multi-seleção, mínimo 1).
2. **Qual é o seu nível?** Cards: Iniciante ("Comecei há pouco ou estou voltando"), Intermediário ("Treino com regularidade há mais de 1 ano"), Avançado ("Atleta de alto rendimento ou patrocinado").
3. **Onde você treina?** Rio de Janeiro ou São Paulo (cards com foto), bairro (busca com sugestões), horários preferidos (manhã cedo, almoço, noite, fim de semana).
4. **Qual é o seu objetivo principal?** Ficar mais rápido e mais forte; completar uma prova; constância e saúde; emagrecer; competir; conhecer gente para treinar. Se escolher prova: seletor de evento ou data.
5. **Conecte seu dispositivo.** Lista de provedores (6.4) com animação de conexão. Pode pular.
6. **Siga quem treina perto de você.** 6 sugestões de pessoas e 3 comunidades com botões seguir/entrar. CTA final: **"Entrar no ZELLA"**, que dispara uma animação de boas-vindas (confete volt discreto) e leva ao Início.

### 8.4 Início (`/(tabs)/home`)

**Header:** saudação editorial grande ("Bom dia, Gabriel"), data ("sáb, 18 de out"), à direita os botões de vidro **busca**, **notificações** (com contador) e **mensagens** (com contador). Avatar à esquerda leva ao perfil.

**Bloco "Seu dia"** (bento, ref-01 + ref-02):
- `RingGauge` **Recuperação 87%** com cor da faixa e frase ("Pronto para treinar forte").
- Card **Treino de hoje** vindo do Plano ("Hyrox · Intervalado de estações · 55 min"), botão "Começar" (→ treino ao vivo) e "Ver plano".
- Card **Sequência**: "12 dias" com chama e `MiniBars` da semana.
- Card **Próxima prova**: contagem regressiva calculada a partir da data do evento-objetivo nos seeds (ex.: "Desafio Híbrido Rio · faltam 23 dias") com avatares de conexões que vão.
- Para usuário free: o card de recuperação mostra o valor, mas a recomendação ("o plano ajustou seu treino") fica atrás de um `ProGate` pequeno.

**Stories** (Instagram): fila horizontal de avatares com anel de gradiente; o primeiro é "Seu story" com "+". Toque abre o visualizador em tela cheia (barras de progresso, toque para avançar ou voltar, segurar para pausar, deslizar para baixo para fechar, responder por mensagem).

**Abas do feed** (`SegmentedControl` em pílula): **Para você** · **Seguindo** · **Pulse**.

**Tipos de post** (componentes em `components/feature/`):
1. **Treino** (Strava): cabeçalho (avatar, nome, esporte, local, "há 2 h"), título do treino, `ActivityMap` (para esportes com percurso) ou cartão de estações/sets (Hyrox, musculação, padel), 3 métricas em linha em Barlow Condensed, selo **PR** volt se bateu recorde, fotos em carrossel opcional, barra de ações: **Kudos** (ícone de raio, animação pop), comentar, compartilhar, salvar.
2. **Conquista**: card com fundo gradiente `pro`, medalha, texto "Novo recorde pessoal nos 10 km · 42:18".
3. **Check-in em evento**: foto do evento, "Gabriel fez check-in no Simulado de Estações · Box Barra", avatares de quem estava lá, +pontos para a comunidade.
4. **Foto/texto**: carrossel de fotos estilo Instagram, legenda com "ver mais".
5. **Notícia / Pulse** (Bloomberg): manchete, fonte fictícia, tempo de leitura, imagem; toque abre a matéria resumida.
6. **Podcast / livro recomendado**: card horizontal com capa gerada, duração, "Ouvir resumo" (simulado).
7. **Comunidade**: "Rio Híbrido Club subiu para o 2º lugar no ranking da cidade".

Interações: toque duplo na mídia dá kudos; segurar abre reações rápidas (🔥 💪 👏 ⚡); menu "…" com "Não tenho interesse", "Silenciar", "Denunciar". Rolagem infinita (páginas mock). Pull-to-refresh com toast "Feed atualizado".

### 8.5 Pulse (aba do Início), Bloomberg

- **Ticker** no topo rolando: "Meia da Orla 21K · 3.240 inscritos ▲12%", "Desafio Híbrido Rio · lote 3 esgotando", "Beach tennis · +48% de quadras em SP", "Seu ritmo médio · 5:12 /km ▼0:08".
- **Manchete principal** em card grande com foto e tipografia forte.
- Módulos de dados em grade:
  - "Provas esgotando" (lista com barra de lotação);
  - "Em alta na sua cidade" (esportes com variação %);
  - "Sua semana em números" (km, horas, treinos, com variação vs semana anterior).
- Lista de notícias densa: horário, editoria (Corrida, Hyrox, Mercado, Ciência do treino), manchete.
- Toda notícia é **fictícia e marcada como conteúdo de demonstração**. Use os números da seção 2.3 em matérias sobre o mercado.

### 8.6 Detalhe do post (`/post/[id]`) e da atividade (`/activity/[id]`)

- Post completo + comentários (lista, responder, curtir comentário, campo fixo no rodapé).
- Atividade: mapa grande, métricas completas (distância, tempo, ritmo médio, elevação, FC média e máxima, calorias), **parciais por km** em tabela, gráfico de ritmo e de FC (`LineChart`), zonas de FC em barras, "Comparar com meu último treino igual", lista de quem deu kudos.

### 8.7 Criar (+)

Toque no "+" abre um **Sheet** com cards grandes:
- **Registrar treino** → `/activity/new`: escolher esporte; campos dinâmicos conforme `metrics` do esporte; título; descrição; fotos (seletor simulado com imagens geradas); visibilidade (Todos, Conexões, Só eu); "Importar do relógio" (lista de treinos recentes do `HealthService`). Publicar cria o post no feed, atualiza perfil, sequência e pontos de comunidade, e mostra toast "+1 h para suas comunidades".
- **Treino ao vivo** → `/activity/live`: cronômetro gigante em Barlow Condensed, distância e ritmo simulados subindo, FC pulsando, botões pausar/retomar/finalizar (círculos grandes, ref-09). Ao finalizar, vai para a tela de publicar com dados preenchidos.
- **Post / foto**, **Conquista** e **Story** (editor simples com texto sobre gradiente ou foto, publicar).
- **Criar evento**: aparece só se o usuário é founder de alguma comunidade.

### 8.8 Eventos (`/(tabs)/events`), ref-10

- Header "Eventos" + toggle de cidade (RJ/SP) + botão **Minha agenda**.
- **Destaques**: carrossel de cards grandes com foto em tela cheia, chips de esporte sobre a foto, título em caixa alta condensada, data, avatares de conexões que vão.
- `DateStrip` variante `blocks` (ref-10) para filtrar por dia; chips de esporte; filtros extras num sheet (distância, preço, gratuito, nível, "minhas conexões vão").
- Lista de eventos: miniatura, nome, data/hora, local, preço ou "Gratuito", "8 conexões vão".
- Seções: "Esta semana", "Próximos 30 dias", "Próximos 3 meses".

**Detalhe do evento** (`/event/[id]`):
- Herói com foto e desfoque de movimento, botão voltar e compartilhar em vidro, chips (esporte, distância, nível).
- Título, organizador (comunidade, com link), data, horário, local com mini-mapa estilizado.
- **Quem vai**: `AvatarStack` + "Juliana e mais 23 conexões vão" → lista completa.
- Descrição, percurso (mapa + altimetria simples), regras, kit.
- **Lotes/ingressos** em chips selecionáveis (como os horários da ref-10), com preço.
- **Rodapé fixo:** preço + botão principal. Estados: **"Eu vou"** (confirma presença, adiciona à agenda, aparece no perfil) → **"Inscrição"** (abre um sheet "Você será levado ao site do organizador", simulado) → no dia do evento: **"Fazer check-in"**.
- **Check-in** (`/event/[id]/checkin`): QR code simulado + botão "Confirmar check-in" (simula geolocalização), animação de sucesso, +pontos para as comunidades, sugestão de post.

**Minha agenda** (`/agenda`): calendário mensal com pontos nos dias + lista agrupada por mês (ref-05), eventos confirmados e salvos.

### 8.9 Conexões e pessoas (`/people`), LinkedIn

- Abas: **Sugestões** · **Pedidos** (com contador) · **Minha rede**.
- Filtros: esporte, nível, bairro/distância, horário de treino.
- `PersonCard`: avatar, nome, headline ("Hyrox Pro · Coach no Box Barra"), esportes, "3 conexões em comum", "Treina de manhã · 2 km de você", botões **Conectar** / **Seguir**.
- Card especial **"Parceiro de treino"**: sugestão em destaque com motivo ("Mesmo ritmo nos 10 km e treina no mesmo horário que você").
- Pedido de conexão: aceitar/recusar com animação; ao aceitar, toast e opção "Mandar mensagem".

### 8.10 Mensagens (`/messages`)

- Inbox: busca, conversas 1:1 e de grupo (grupos de comunidade), não lidas em negrito com ponto volt, prévia da última mensagem.
- Conversa: balões (meus em brand, do outro em surface), horário, "visto", digitando… simulado, envio de texto, **compartilhar treino/evento como card** dentro da conversa, reações.
- Respostas automáticas simuladas de alguns contatos (ex.: Juliana responde "Bora! Te vejo lá 🙌" após 2 s), para a demo parecer viva.

### 8.11 Comunidades (`/(tabs)/communities`)

- Abas: **Minhas** · **Descobrir** · **Ranking**.
- **Minhas:** carrossel de cards de vidro (ref-04) com capa, nome, membros, posição no ranking.
- **Descobrir:** filtros por esporte e cidade; cards com `AvatarStack`.
- **Ranking da cidade:** lista densa (ref-03) com posição, variação ▲▼, nome, pontos. **Regra: pontos por membro ativo**, para ser justo com grupos de qualquer tamanho. Explicação em "Como funciona a pontuação" (sheet): 1 ponto por hora de treino registrada pelos membros (pelo relógio ou manualmente) e 5 pontos por check-in em evento.

**Detalhe da comunidade** (`/community/[id]`):
- Capa com gradiente/foto, avatar, nome, tipo (Clube, Box, Assessoria, Grupo), cidade, membros, botão **Entrar** / **Membro ✓**.
- Abas: **Feed** · **Eventos** · **Desafios** · **Ranking interno** · **Membros** · **Sobre** (descrição, regras, ex.: "Ninguém fica para trás", "Pace combinado antes da saída").
- Papéis: Founder, Moderador, Membro. Founder vê "Editar", "Criar evento", "Criar desafio".
- **Criar comunidade** (`/community/new`): nome, tipo, esportes, cidade/bairro, pública ou privada, regras, capa. Ao criar: toast "Comunidade criada. Você é o Founder."

**Desafio** (`/challenge/[id]`), ref-06: título (ex.: "100 km em outubro", com o mês corrente), período, meta, progresso pessoal e da comunidade em `ProgressBar` (atual, meta, prazo), ranking do desafio, botão participar. Ao concluir: tela de conquista + oferta contextual do Pro.

### 8.12 Plano (`/(tabs)/plan`), ref-01, ref-02 e ref-09

- Header: "Seu plano" + objetivo (nome e data do evento-objetivo vindos dos seeds, ex.: "Desafio Híbrido Rio · sáb, 15 de nov") com contagem regressiva + botão **Coach IA**.
- `DateStrip` da semana (ref-01): dias passados preenchidos (feito = círculo escuro com ✓, não feito = contorno vermelho), hoje em volt, futuros em cinza.
- **Treino de hoje**: card grande com esporte, título, duração, intensidade (zona), blocos do treino (aquecimento, principal, desaquecimento) em lista; botões "Começar", "Marcar como feito", "Trocar treino" e "Travar treino".
- **Recuperação** (bento, ref-02): recuperação %, sono (h e qualidade), HRV, FC de repouso, esforço do dia; cada card leva a um gráfico de tendência (`SegmentedControl` 7 dias / 30 dias / 90 dias).
- **Carga semanal** (ref-09): `BarChart` de horas por dia com a barra de hoje selecionada; resumo "4 h 20 de 5 h planejadas".
- **Visão mensal**: calendário com pontos coloridos por esporte e status.
- **Hidratação e sono**: recomendações do motor (ex.: "35 ml por kg de peso por dia, mais 500 a 750 ml por hora de treino").
- **Free vs Pro:** usuário free vê a semana-modelo básica e o card "Seu plano com IA ajusta seu treino em tempo real", com `ProGate` sobre o ajuste por recuperação e o Coach. Usuário Pro vê tudo.
- Toggle de demonstração em Configurações: **"Simular ZELLA Pro"**, para mostrar os dois estados.

**Coach IA** (`/coach`):
- Chat com cabeçalho "Coach ZELLA · ajusta seu plano em tempo real".
- Sugestões em chips: "Estou cansado hoje", "Troque o treino de quinta por bike", "Sábado quero descanso", "Deixe terça mais forte", "Tenho uma prova em 8 semanas".
- Respostas com indicador "pensando…" e passos ("Calculando carga pelo seu nível", "Ajustando sono e hidratação"), depois um card **"Nova versão do plano"** com o antes/depois dos dias alterados e os botões "Aplicar" e "Desfazer".

### 8.13 Perfil (`/profile/[userId]`), LinkedIn + Instagram + portfólio

- **Topo** com gradiente `heroBlue` ou capa, avatar grande com anel do `LevelBadge`, selo Pro, nome, **headline** ("Hyrox · Analista financeiro · Barra da Tijuca"), cidade, esportes em chips.
- Ações: no próprio perfil, **Editar perfil**, **Compartilhar** (→ cartão) e **Insights**; no de outro, **Conectar**, **Seguir** e **Mensagem**.
- **Números** em linha: Treinos, Km no ano, Horas, Provas, Conexões.
- **Destaques fixados**: até 3 conquistas ou posts fixados.
- Abas:
  1. **Atividade**: grade de posts estilo Instagram (3 colunas) + lista de treinos recentes.
  2. **Currículo esportivo** (LinkedIn): linha do tempo com **Provas e resultados** (nome, data, tempo, posição na categoria), **Clubes e comunidades** (com período), **Patrocínios e parcerias**, **Certificações** (ex.: curso de coach).
  3. **Recordes**: grade de PRs por esporte (5 km, 10 km, 21 km, 42 km, Hyrox, 1RM de agachamento…), com data e selo de "verificado pelo relógio" quando importado.
  4. **Conquistas**: coleção de medalhas (ganhas coloridas, bloqueadas em cinza com requisito).
  5. **Recomendações** (LinkedIn): depoimentos de treinadores e colegas ("Gabriel é o primeiro a chegar e o último a sair do box"), botão "Recomendar".
- **Privacidade:** métricas de saúde são privadas por padrão. Um cadeado indica o que só o dono vê. Em Configurações > Privacidade o usuário escolhe o que é público.

**Cartão do atleta** (`/profile/card`), portfólio: cartão vertical bonito (estilo cartão premium, ref-04/ref-08) com nome, nível, esportes, 3 números principais, melhor recorde e QR code do perfil. Botões "Salvar imagem" e "Compartilhar" (simulados com toast).

**Editar perfil:** foto, capa, nome, headline, bio, cidade/bairro, esportes, links, visibilidade de cada seção.

### 8.14 Insights (`/insights`), ref-02 e ref-09

- `SegmentedControl` Semanal / Mensal / Anual.
- Bento: total de horas e km com variação, distribuição por esporte (rosca SVG), **melhor horário para treinar** (linha do tempo com ponto, ref-02), consistência (mapa de calor estilo calendário), evolução do ritmo (`LineChart`), engajamento dos seus posts (kudos, comentários, novos seguidores).
- "Seu ano no ZELLA": card de retrospectiva compartilhável.
- Parte dos cards é Pro (`ProGate`).

### 8.15 Dispositivos (`/devices`)

Lista dos provedores (6.4) com logo genérico (ícone + nome, sem logos oficiais), status, última sincronização, botão conectar/desconectar, e animação "Importando últimos 90 dias…". Strava aparece como "Em breve".

### 8.16 ZELLA Pro (`/pro`)

- Fundo com gradiente `pro` e brilho, título **"Evolua mais rápido"**.
- 4 benefícios com ícone (plano com IA adaptativo, Coach ilimitado, insights avançados, comparação com atletas do seu nível).
- Comparativo **Grátis vs Pro** em lista com ✓.
- Seletor de plano: mensal / anual (com "economize X%"), preços de `PRO_PRICING` e a nota "valores de demonstração".
- CTA volt: **"Começar teste grátis"**. Ao confirmar, sheet de "assinatura simulada", animação e selo Pro aparece em todo o app.
- Link "Restaurar compra" e texto legal curto (simulados).

### 8.17 Notificações, busca e configurações

- **Notificações:** agrupadas (Hoje, Esta semana): kudos, comentários, pedidos de conexão (com aceitar/recusar inline), lembretes de eventos, convites de comunidade, plano ("Seu treino de hoje foi ajustado"). Toque leva ao conteúdo.
- **Busca:** campo com histórico; abas Pessoas, Comunidades, Eventos, Posts; resultados ao digitar (debounce).
- **Configurações** (blocos agrupados, ref-05): Conta, Notificações (toggles), Privacidade, Dispositivos, Tema (Sistema, Escuro, Claro), Unidades, ZELLA Pro, **Simular ZELLA Pro** (demo), **Restaurar dados da demonstração**, Ajuda, Termos, Sair.

### 8.18 Nível do atleta (gamificação leve), ref-05

- Níveis: **Bronze → Prata → Ouro → Elite**, por XP de atividade: treino registrado, check-in, sequência, desafio concluído, ajudar a comunidade.
- XP aparece no perfil (`LevelBadge`), no feed (toast "+40 XP") e numa tela simples de histórico agrupado por mês.
- **Não tem valor monetário nem prêmios.** É só motivação.

---

## 9. Microcopy (exemplos de tom, usar e expandir em `copy.ts`)

| Situação | Texto |
|---|---|
| Recuperação alta | "Pronto para treinar forte." |
| Recuperação média | "Treine, mas sem exagero." |
| Recuperação baixa | "Recuperação baixa. O plano sugere um treino leve hoje." |
| Feed vazio | "Siga atletas e entre em comunidades para ver os treinos delas aqui." |
| Comunidades vazio | "Entre em uma comunidade para treinar junto e somar pontos." |
| Inbox vazio | "Sua caixa está vazia. Mande uma mensagem para alguém da sua rede." |
| Eu vou | "Fechou. Te vejo lá!" |
| Treino publicado | "Treino publicado · +1 h para suas comunidades" |
| Pedido enviado | "Pedido de conexão enviado" |
| Kudos | (sem texto, só animação) |
| Erro genérico | "Algo deu errado. Tente de novo." |
| Pro (CTA) | "Testar o Pro" |

---

## 10. Dados simulados (seeds em `src/data/`)

Tudo fictício, coerente entre si e em português. Datas **relativas a hoje** (gerar a partir de `new Date()`), para a demo sempre parecer atual.

- **Cidades e bairros:** Rio de Janeiro (Barra da Tijuca, Recreio, Leblon, Ipanema, Copacabana, Botafogo, Tijuca, Lagoa) e São Paulo (Pinheiros, Vila Madalena, Itaim Bibi, Moema, Mooca, Ibirapuera, Vila Mariana).
- **Usuários (≈ 40):** as 4 personas + atletas variados (corredores de clube, triatletas, Hyrox, crossfit, padel, beach tennis, ciclistas, um coach de assessoria, uma nadadora master, uma atleta patrocinada). Cada um com headline, bio, esportes, nível, bairro, horários, conexões, PRs, currículo e posts. **Nomes fictícios; nunca nomes de atletas famosos reais.**
- **Atividades (≈ 300):** últimos 90 dias, com distribuição realista por esporte e persona, mapas gerados, métricas coerentes (ritmo condiz com distância e tempo).
- **Posts (≈ 120)** dos 7 tipos da seção 8.4, comentários e kudos.
- **Eventos (≈ 30)** nos próximos 3 meses, **com nomes fictícios** (não use nomes de provas reais registradas). Exemplos: "Meia da Orla Barra 21K", "Desafio Vista Chinesa (subida de bike)", "Simulado de Estações · Box Barra" (**marcado para hoje**, para a demo mostrar o check-in), "Triathlon Recreio Half (113 km)", "Desafio Híbrido Rio" (corrida + estações funcionais; é a prova-objetivo do Gabriel), "Open de Beach Tennis Pinheiros", "Treinão de sábado · Clube Pinheiros Run", "Corrida Noturna Ibirapuera 10K", "Torneio de Padel Itaim". Cada um com descrição, percurso, lotes, preço ou gratuito, organizador e lista de quem vai.
- **Comunidades (≈ 14):** "Rio Híbrido Club" (Gabriel é **founder**), "Pinheiros Run Club", "Barra Tri Team", "Beach Tennis Leblon", "Pedal Vista Chinesa", "Box Barra", "Mooca Runners", "Padel Itaim", "Masters Natação SP", entre outras, com regras, membros, ranking, desafios e eventos.
- **Notícias do Pulse (≈ 25)**, fictícias e marcadas como demonstração, usando os números reais da seção 2.3 nas matérias de mercado.
- **Saúde (Gabriel):** 90 dias de sono, HRV, FC de repouso e recuperação, com uma queda visível após a última prova e recuperação gradual, para os gráficos contarem uma história.
- **Mensagens:** 8 conversas do Gabriel, 2 delas de grupo de comunidade.
- **Notificações:** 20 variadas.

Use um gerador com **seed fixo** (ex.: `mulberry32`) para que os dados sejam sempre os mesmos entre execuções, e um botão em Configurações para restaurar a demonstração.

---

## 11. IA simulada (motor de regras em `src/ai/`)

### 11.1 Gerador de plano (`generatePlan`)

Entradas: esportes, nível, objetivo, data da prova (opcional), dias e horários disponíveis, recuperação atual, histórico recente de carga.

Regras mínimas:
- **Periodização:** base → construção → pico → **polimento nas 2 últimas semanas** antes da prova.
- **Volume semanal por nível:** iniciante 3–4 sessões, intermediário 4–5, avançado 5–6. Progressão máxima de 10% por semana; a cada 4 semanas, uma semana mais leve.
- **Multiesporte:** distribuir os esportes do usuário com no mínimo 1 dia de descanso; não colocar dois dias de alta intensidade seguidos.
- **Ajuste por recuperação:** recuperação ≤ 33% troca o treino forte do dia por leve ou mobilidade; 34–66% reduz a intensidade em uma zona; ≥ 67% mantém.
- Cada sessão tem: esporte, título, duração, zona de intensidade, blocos (aquecimento, principal, desaquecimento) e o porquê ("Hoje é forte porque sua recuperação está em 87%").

### 11.2 Coach (`coachReply`)

- Detecta intenções com regex/palavras-chave em português (ex.: `cansad|exaust|dor`, `troc|substitu`, `descans|folga`, `mais forte|intens`, `prova|competição`, nomes de dias e de esportes).
- Para cada intenção: resposta curta e empática + **diff do plano** (dias alterados) + ações "Aplicar" / "Desfazer".
- Intenção desconhecida: resposta útil com exemplos do que o coach entende.
- Tudo determinístico e testado com Jest (pelo menos 10 casos).

### 11.3 Pronto para IA real

`CoachService` e `PlanService` são interfaces. Documente em `src/ai/README.md` como trocar pelo modelo real **através de um backend** (a chave de API **nunca** fica no app), mantendo o mesmo formato de resposta (texto + diff estruturado em JSON validado por zod).

---

## 12. Regras do Pro no código

- `useIsPro()` lê o estado de assinatura simulado.
- `ProGate` e `requirePro(featureId)` centralizam o bloqueio. Cada recurso Pro tem um `featureId` listado em `src/config/pro.ts`, junto com `PRO_PRICING` e os textos do paywall.
- Os 4 gatilhos da seção 2.6 abrem o paywall **uma vez por gatilho**, guardando no store que já foi mostrado. **"Restaurar dados da demonstração" zera esses registros** (e todo o resto), para a demo poder ser repetida.
- O toggle "Simular ZELLA Pro" em Configurações alterna o estado para a demonstração.

---

## 13. Acessibilidade, desempenho e qualidade

- Rolagem fluida: listas virtualizadas, imagens com cache, animações no thread de UI (Reanimated, sem `setState` por quadro).
- **Skeleton** em todo carregamento; nada de tela em branco.
- **Acessibilidade:** rótulos em todos os ícones-botão, alvos ≥ 44 pt, contraste verificado pelo `scripts/contrast.ts` (seção 5.2), ordem de foco lógica, gráficos com resumo em texto para leitor de tela.
- **Haptics** leves em kudos, check-in, concluir treino e conquistas (com fallback silencioso no web).
- **Persistência:** sessão, tema, ações sociais, presença em eventos, comunidades, plano e Pro sobrevivem ao recarregar.
- **Sem erros** no console, sem warnings de chave em listas, `tsc` e ESLint limpos.

---

## 14. Plano de execução (siga nesta ordem)

### 14.1 Antes de codar: crie os subagentes

Crie estes arquivos em `.claude/agents/` e **use-os** durante o trabalho (delegue revisões e testes a eles):

**`.claude/agents/product-designer.md`**
```markdown
---
name: product-designer
description: Revisa telas do ZELLA contra o design system do APP.md (seção 5) e as referências em design-refs/. Use depois de implementar ou alterar qualquer tela.
tools: Read, Glob, Grep, Bash
---
Você é um product designer sênior de apps de consumo premium. Para a tela indicada:
1. Leia a especificação da tela no APP.md e abra as referências citadas em design-refs/.
2. Confira tokens (sem cores hardcoded), tipografia (números em Barlow Condensed), espaçamento em grade de 4, raios, um único acento volt dominante, estados vazio/carregando/erro.
3. Se houver screenshot em screenshots/, avalie hierarquia, ritmo e acabamento.
Responda com uma lista priorizada de problemas, cada um com arquivo, linha e correção concreta. Não elogie.
```

**`.claude/agents/qa-navigator.md`**
```markdown
---
name: qa-navigator
description: Testa a navegação do MVP do ZELLA de ponta a ponta no build web e caça botões mortos. Use ao fim de cada fase.
tools: Read, Glob, Grep, Bash
---
Você é um QA exigente. Rode o app web, execute os testes Playwright de navegação (tests/e2e) e, se necessário, escreva novos.
Verifique: todas as rotas da seção 7 abrem sem erro; todo elemento tocável faz algo (navega, abre sheet, muda estado ou mostra toast); estados persistem após reload; nenhum erro no console.
Responda com a lista de falhas (rota, elemento, comportamento esperado vs obtido) e salve screenshots em screenshots/.
```

**`.claude/agents/ptbr-copywriter.md`**
```markdown
---
name: ptbr-copywriter
description: Revisa todo texto de interface do ZELLA em português do Brasil. Use antes de fechar cada fase.
tools: Read, Glob, Grep
---
Você é um copywriter sênior de produto. Revise src/lib/copy.ts e os seeds: português do Brasil correto, tom direto e motivador, frases curtas, sem anglicismos desnecessários, formatos brasileiros (datas, números, R$). Liste trechos com a reescrita sugerida.
```

**`.claude/agents/rn-architect.md`**
```markdown
---
name: rn-architect
description: Revisa arquitetura, tipagem e desempenho do código React Native/Expo do ZELLA. Use em revisões de PR de cada fase.
tools: Read, Glob, Grep, Bash
---
Você é um staff engineer de React Native. Verifique: TypeScript strict sem any, telas falando só com hooks/serviços (seção 6.3), listas virtualizadas, re-renders desnecessários, animações no thread de UI (Reanimated), acessibilidade. Liste problemas com arquivo, linha e correção.
```

### 14.2 Crie o `CLAUDE.md` do projeto

Com: resumo do produto (seção 2.1), stack, comandos (`npm run web`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run e2e`), regras de ouro (tokens sempre, sem botões mortos, PT-BR na UI, dados só via serviços) e o link para este `APP.md`.

### 14.3 Prioridades, progresso e fases

**Prioridade das telas.** Se o tempo ou o contexto apertar, entregue nesta ordem e nunca deixe uma tela P0 pela metade:

- **P0 (o caminho da demo):** boas-vindas + "Ver demonstração", Início (Seu dia, stories, feed), detalhe de evento + "Eu vou" + check-in, Plano + Coach IA, Perfil, ZELLA Pro.
- **P1:** Eventos (explorar), Comunidades (lista, detalhe, ranking), Criar treino, Pessoas, Mensagens, Pulse, detalhe da atividade.
- **P2:** onboarding completo, Insights, Dispositivos, Agenda, Notificações, Busca, Configurações, cartão do atleta, desafio, XP, treino ao vivo.

Toda tela P1 ou P2 que ainda não existir aparece como uma tela simples e bonita com o título e um `EmptyState` "Chegando na próxima versão", **nunca como erro ou botão morto**.

**`PROGRESS.md`.** Crie na fase 1 e atualize ao fim de cada fase: o que foi feito, decisões tomadas, o que falta, problemas conhecidos. Uma sessão nova do Claude Code deve conseguir continuar só lendo `APP.md` e `PROGRESS.md`.

**Ao fim de cada fase:** rode `typecheck`, `lint` e `test`; faça a **verificação visual** (14.5) das telas novas; atualize o `PROGRESS.md`; faça commit com mensagem clara; me mostre um resumo e os screenshots. **Os quatro subagentes revisam ao fim das fases 4, 8 e 11** (nas outras, basta a verificação visual e os testes).

| Fase | Entrega | Critério de aceite |
|---|---|---|
| **1. Fundação** | Projeto Expo + TS strict, Expo Router, tema claro/escuro com tokens, fontes, componentes-base da seção 5.5 no catálogo `/dev/ui`, `Sheet` e `Toast` próprios, moldura de celular no web, ícone e splash, `CLAUDE.md`, `PROGRESS.md`, subagentes. | Catálogo mostra os componentes-base nos dois temas; `tsc` e `scripts/contrast.ts` limpos; app abre no web e no Expo Go. |
| **2. Dados e serviços** | Modelos zod, seeds com gerador de seed fixo e IDs fixos, serviços mock com latência, stores zustand persistidos com espera da hidratação, hooks React Query, `routes.ts`, contrato da demo (7.2). | Testes de seeds coerentes (ritmo × distância × tempo) passam; dados iguais entre execuções; estado inicial bate com a tabela 7.2. |
| **3. Entrada** | Boas-vindas, login, cadastro, onboarding de 6 passos, **"Ver demonstração"**. | Fluxo completo do zero ao Início; demo em 1 toque. |
| **4. Início e feed** | Seu dia, stories (visualizador), feed com 7 tipos de post, Pulse com ticker, detalhe do post e da atividade, comentários, kudos com animação. | Kudos, comentários e salvar persistem; stories navegáveis por gesto. |
| **5. Criar** | Sheet do "+", registrar treino com campos por esporte, treino ao vivo, post, conquista, story. | Treino publicado aparece no feed, no perfil, na sequência e nos pontos da comunidade. |
| **6. Eventos** | Explorar, filtros, detalhe com rodapé fixo, Eu vou, inscrição simulada, check-in, agenda. | Presença aparece no perfil e na agenda; check-in soma pontos. |
| **7. Pessoas e mensagens** | Sugestões, pedidos, minha rede, parceiro de treino, inbox, chat com cards e respostas simuladas. | Conectar/aceitar persiste; card de treino/evento abre o conteúdo a partir do chat. |
| **8. Comunidades** | Minhas, descobrir, ranking (pontos por membro ativo), detalhe com abas, criar comunidade, desafios. | Entrar/sair persiste; ranking recalcula com os treinos do usuário. |
| **9. Plano e Coach** | Semana, hoje, recuperação, carga, mês, Coach IA com diffs aplicáveis, gating free/Pro. | 10+ testes do motor passam; aplicar/desfazer funciona; ajuste por recuperação visível. |
| **10. Perfil e Pro** | Perfil completo (5 abas), editar, cartão do atleta, insights, dispositivos, paywall, níveis/XP. | Paywall abre nos 4 gatilhos; toggle "Simular Pro" muda o app inteiro. |
| **11. Acabamento** | Notificações, busca, configurações, estados vazio/erro em tudo, animações finais, revisão de copy, acessibilidade. | `routes.spec`, `flows.spec` e a regra de botões mortos passam; zero erro no console; os 4 subagentes não apontam nenhum problema marcado como crítico. |

### 14.4 Testes de navegação (obrigatórios)

Playwright sobre o build web (`npx expo export -p web` + `npx serve dist`), viewport 390 x 844:

1. **`tests/e2e/routes.spec.ts`:** entra por "Ver demonstração" e visita cada URL de `src/config/routes.ts` (com os IDs fixos da seção 6.5). Em cada uma, verifica que o `testID="screen-<nome>"` aparece e que **não houve erro no console**.
2. **`tests/e2e/flows.spec.ts`:** seis fluxos roteirizados:
   - dar kudos num post, recarregar e o kudos continua;
   - "Eu vou" num evento e ele aparece em `/agenda` e no perfil;
   - publicar um treino e ele aparece no topo do feed e soma pontos na comunidade;
   - no Coach, tocar "Estou cansado hoje", aplicar o novo plano e depois desfazer;
   - ligar "Simular ZELLA Pro" e o `ProGate` do Plano some;
   - fazer check-in no evento de hoje e ver a animação de sucesso.
3. **Botões mortos:** uma regra de lint (ou um teste que varre `app/` e `src/`) falha se existir `Pressable`, `TouchableOpacity` ou `Button` sem `onPress`/`href`.

### 14.5 Verificação visual (você não enxerga o app sem isso)

Ao fim de cada fase:
1. Gere screenshots das telas novas com o Playwright (390 x 844, temas escuro e claro) em `screenshots/<fase>/`.
2. **Abra cada PNG com a ferramenta de leitura de arquivos** e compare com a referência indicada na seção 4 (`design-refs/ref-XX.jpg`).
3. Corrija o que destoar (hierarquia, espaçamento, tamanho dos números, excesso de volt, cards sem respiro) antes de fechar a fase.

---

## 15. Definição de pronto

- [ ] "Ver demonstração" leva ao app populado em 1 toque.
- [ ] Todas as rotas da seção 7 abrem, no celular (Expo Go) e no navegador.
- [ ] Nenhum botão morto (regra de lint passa) e todas as rotas abrem sem erro (`routes.spec`).
- [ ] Os 6 fluxos do `flows.spec` passam.
- [ ] Estado inicial da demo bate com a tabela 7.2.
- [ ] Modo escuro e claro completos, sem cores hardcoded.
- [ ] Números em Barlow Condensed; um acento volt dominante por tela.
- [ ] Ações sociais, eventos, comunidades, plano e Pro persistem após recarregar.
- [ ] Coach IA responde às 5 sugestões com diffs aplicáveis.
- [ ] Free vs Pro funcionam, com os 4 gatilhos de paywall.
- [ ] Todo texto em português do Brasil revisado.
- [ ] `typecheck`, `lint`, `test` e `e2e` limpos.
- [ ] `README.md` com como rodar, estrutura, decisões e próximos passos (backend real, integrações reais de saúde, IA real via servidor, pagamentos pelas lojas).

---

## 16. O que NÃO fazer

- Não use logos, nomes, ícones ou telas de marcas reais (Strava, Instagram, Garmin, Hyrox etc.) como se fossem do ZELLA. Nas integrações, mostre só o nome em texto com ícone genérico.
- Não use nomes de atletas famosos nem de provas reais nos dados simulados.
- Não faça hotlink de imagens; não use fotos de pessoas reais sem licença.
- Não coloque nenhuma chave de API no app.
- Não implemente importação do Strava (seção 6.4).
- Não crie cobrança real nem telas de venda para clubes, organizadores ou marcas.
- Não deixe telas "em construção", "TODO" visível ou botões que não fazem nada.
- Não exagere no acento volt nem em gradientes; o luxo está no espaço e na tipografia.

---

## 17. Próximos passos depois do MVP (só documentar no README, não implementar)

1. Backend real (Supabase ou API em Java + PostgreSQL), autenticação e storage de fotos.
2. Integração real com Apple Saúde e Health Connect; depois Garmin, Whoop e Oura conforme aprovação das marcas.
3. Coach e plano com IA real via servidor.
4. Assinatura pelas lojas (App Store e Google Play) com preço definido pela pesquisa com atletas.
5. Moderação de comunidades, denúncias e LGPD completa (consentimento, exportação e exclusão de dados).
