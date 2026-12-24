# Progresso

## Fase 1. Fundação: concluída (falta abrir num celular)

**Pronto**

- Projeto Expo SDK 58 com TypeScript strict e Expo Router. As 5 abas abrem; `/` leva ao Início.
- Temas Midnight Volt (escuro, padrão) e Paper (claro), com Sistema como opção. A escolha persiste.
- Componentes-base em `src/components/ui/`: Screen, Header, TabBar, Button, Card, Chip, StatBlock, Sheet, Toast, Skeleton, EmptyState. Apoio: Text, IconButton, PressableScale, CountUp, Logo, PhoneFrame.
- Catálogo `/dev/ui` com os componentes nos dois temas.
- Moldura de celular no navegador em janelas largas.
- Ícone, splash e favicon gerados por `scripts/generate-icons.mjs`.
- Regras de lint contra botão morto e cor hardcoded.
- Subagentes em `.claude/agents/`.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e geração dos bundles iOS e Android.
**Não verificado:** o app num aparelho real com Expo Go.

## Fase 2. Dados e serviços: concluída

**Pronto**

- Modelos zod em `src/types/models.ts`. Seeds em `src/data/`: 40 pessoas, cerca de 300 treinos em 90 dias, mais de 110 posts dos 7 tipos, 30 eventos, 14 comunidades, 5 desafios, 25 notícias, 8 conversas, 20 notificações e 90 dias de saúde.
- Serviços em `src/services/` (interfaces em `types.ts`, versão simulada em `mock/`, ligação só em `index.ts`), com latência de 300 a 700 ms nas leituras.
- Stores persistidos: `prefs`, `session`, `social`, `plan`. O splash espera todos.
- Hooks React Query em `src/hooks/queries.ts`; kudos e salvar respondem na hora.
- Contrato da demo (7.2) testado em 9 datas, incluindo virada de mês e de ano e dia 29 de fevereiro.
- Todas as rotas de `src/config/routes.ts` abrem; as telas futuras usam `ComingSoon`.
- `/dev/data` (só em desenvolvimento) mostra o contrato ao vivo, com ações e "Restaurar demonstração".

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** persistência num aparelho real; no navegador ela passou.

## Fase 3. Entrada: concluída

**Pronto**

- Boas-vindas com 3 cenários que se alternam, criar conta, entrar e "Ver demonstração" em 1 toque.
- Login e cadastro com validação em linha, mostrar/ocultar senha, aceite de termos com leitura, Apple e Google simulados.
- Onboarding de 6 passos em `src/components/feature/onboarding/`, com retomada de onde parou, passos 4 e 5 puláveis, prova por evento ou data, conexão de dispositivo animada e confete no fim.
- Rotas protegidas: tudo em `app/(app)/` exige conta e onboarding concluído. As URLs não mudaram.
- Componentes novos: Avatar, Checkbox, Confetti, OptionCard, ProgressBar, SportImage, TextField, Wordmark. `Screen` ganhou `footer` e `background`; `Header`, `center`.
- `DeviceList` já serve para `/devices` (fase 10).

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web (incluindo o fluxo do zero ao Início) e bundles iOS e Android.
**Não verificado:** teclado, haptics e gestos num aparelho real.

## Fase 4. Início e feed: concluída

**Pronto**

- Início: saudação, "Seu dia" (recuperação, treino de hoje, sequência, próxima prova), stories, abas Para você, Seguindo e Pulse. Cobre conta sem dispositivo, sem prova e sem ninguém seguido.
- Feed com os 7 tipos de post em `src/components/feature/post/`, rolagem infinita, kudos com animação, reações (segurar), toque duplo na mídia, salvar, compartilhar e menu "…".
- Stories com toque, segurar para pausar, arrastar para o lado ou para baixo e resposta por mensagem.
- Pulse: faixa contínua, manchete, semana em números, provas esgotando, em alta e notícias, tudo marcado como demonstração.
- `/post/[id]` com comentários, respostas e curtidas. `/activity/[id]` com mapa desenhado, métricas, parciais, gráficos, zonas, comparação e quem deu kudos.
- Componentes novos: ActivityMap, AvatarStack, Delta, LineChart, MiniBars, ProBadge, ProGate, RingGauge, SegmentedControl, Ticker e `ListScreen` (tela com lista virtualizada).
- Revisão pelos 4 subagentes, com os achados importantes corrigidos.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, o puxar para atualizar, o teclado nos comentários e nos stories, haptics e gestos.

## Fase 5. Criar: concluída

**Pronto**

- Menu "+" completo: registrar treino, treino ao vivo, post ou foto, conquista, story e, só para founders, criar evento.
- `/activity/new`: campos por esporte, ritmo ou velocidade calculados na hora, validação em linha, dia, fotos, visibilidade e "Importar do relógio". O treino publicado chega ao feed, ao perfil, à sequência e aos pontos das comunidades.
- `/activity/live`: cronômetro gigante, distância, ritmo e batimentos simulados, pausar, retomar, finalizar e descartar. Continua contando com a tela ou o app fechados.
- `/post/new`, `/achievement/new` e `/story/new`. O story próprio aparece primeiro na fila, pode ser apagado e some em 24 horas.
- Sair de um formulário preenchido pede confirmação; falha ao publicar mantém o formulário.
- Componentes novos: IconAction, `TextField` com `multiline` e `suffix`. As peças dos formulários ficam em `src/components/feature/create/`.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, teclado nos formulários e no story, haptics e o cronômetro com o app em segundo plano.

## Fase 6. Eventos: concluída

**Pronto**

- Aba Eventos: cidade, destaques, faixa de dias, esportes, filtros extras (distância, preço, nível, conexões) e lista em Esta semana, Próximos 30 dias e Próximos 3 meses.
- `/event/[id]`: herói, data, local com mapa desenhado, organizador, quem vai, lotes, percurso com altimetria, kit, regras, salvar e compartilhar. O rodapé fixo acompanha a situação: Eu vou, Inscrição (simulada), Fazer check-in, Check-in feito.
- `/event/[id]/checkin`: QR code e localização simulados, animação, pontos, XP e sugestão de post.
- `/agenda`: calendário com pontos nos dias e lista por mês, com confirmados e salvos.
- `/event/new`: criação de evento por quem fundou uma comunidade.
- A presença aparece na agenda e no perfil. Dá para cancelar.
- Componentes novos: DateStrip, PlaceMap, QrCode. As peças da tela ficam em `src/components/feature/event/`; as regras, em `src/lib/events.ts` e `event-form.ts`.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, haptics, o compartilhar nativo e o teclado em Criar evento.

## Fase 7. Pessoas e mensagens: concluída

**Pronto**

- `/people`: Sugestões (com o card "Parceiro de treino" e o motivo), Pedidos com contador (aceitar e recusar com animação; depois de aceitar, "Mandar mensagem") e Minha rede (busca, mensagem, desfazer conexão). Filtros de esporte, distância, nível e horário.
- Entradas: ícone no Início, "Pessoas que você talvez conheça" no Para você, `/profile/me` e as notificações de pedido.
- `/messages`: busca, não lidas em negrito com ponto volt, prévia da última mensagem e "Nova mensagem".
- `/messages/[threadId]`: 1:1 e grupo, "digitando…", "Visto", reações, treinos e eventos como card que abre o conteúdo.
- Respostas simuladas de Juliana, André, Thiago, Camila, Lucas e Marina, em 2 s (`src/lib/replies.ts`).
- Compartilhar post, treino ou evento abre um sheet: enviar para conversas e conexões, ou copiar o link.
- Componentes novos: OptionChips e SendField. As peças das telas ficam em `src/components/feature/people/` e `messages/`; as regras, em `src/lib/people.ts`.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, haptics, o compartilhar nativo e o teclado na conversa.

## Fase 8. Comunidades: concluída

**Pronto**

- `/communities`: Minhas (carrossel com capa, desafios em andamento e próximos eventos), Descobrir (cidade, esporte, entrar no próprio card) e Ranking (pontos por membro ativo, variação, distância para o lugar acima e "Como funciona a pontuação"). `?tab=discover` e `?tab=ranking` abrem direto na aba.
- `/community/[id]`: Feed, Eventos, Desafios, Ranking interno, Membros e Sobre; Entrar, Membro, pedido em comunidade privada; conversa do grupo e convite.
- Founder: editar, criar evento, criar desafio e convidar.
- `/community/new` cria e, com `?edit=<id>`, edita: tipo, esportes, capa, cidade, bairro, regras e privacidade.
- `/challenge/[id]`: progresso pessoal e da comunidade, quanto falta por dia e ranking. `/challenge/new` cria um desafio.
- Concluir um desafio abre a conquista (+200 XP, uma vez por edição), com publicação no feed e oferta do Pro para quem não assina.
- As regras ficam em `src/lib/communities.ts` e `src/lib/community-form.ts`; as peças, em `src/components/feature/community/` e `challenge/`.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android. Os quatro revisores (seção 14.3) rodaram, e o que apontaram de válido foi corrigido.
**Não verificado:** num aparelho real, haptics, o compartilhar nativo e o teclado nos formulários.

## Fase 9. Plano e Coach: concluída

**Pronto**

- Motor em `src/ai/`, em TypeScript puro e com a mesma resposta para a mesma entrada: `generatePlan` (periodização até a prova, volume por nível, esportes da pessoa, dias e horários, ajuste pela recuperação) e `coachReply` (intenções em português com diff do plano). `src/ai/README.md` explica as regras e como trocar por um modelo real através de um backend.
- Plano com quatro abas. Hoje: dias da semana, treino em blocos, começar, marcar como feito, trocar e travar, e o ajuste pela recuperação nas três faixas. Semana: horas por dia, fase do plano e dia a dia. Mês: calendário por esporte e situação. Recuperação: métricas com tendência de 7, 30 e 90 dias, hidratação e sono.
- `/coach`: sugestões, "pensando…" com os passos, "Nova versão do plano" com antes e depois, Aplicar e Desfazer. A conversa e as mudanças sobrevivem ao recarregar.
- Sem Pro: semana-modelo fixa, com `ProGate` no ajuste e no Coach. Com Pro: tudo liberado.
- Componentes novos: BarChart, MonthGrid (também na agenda) e WeekStrip; `SegmentedControl` ganhou `isFitted`.
- `/dev/data` simula recuperação de 52% e 28%, para mostrar o ajuste.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, o teclado no Coach e haptics.

## Fase 10. Perfil e Pro: concluída

**Pronto**

- Perfil `/profile/[userId]`: capa ou gradiente, foto com anel de nível, números, até 3 destaques e as cinco partes (Atividade, Currículo esportivo, Recordes, Conquistas, Recomendações). `?tab=` abre numa delas.
- Editar perfil: foto, capa, nome, headline, bio, cidade, bairro, esportes, links e quem vê cada parte (todos, conexões ou só eu). A foto aparece em todos os avatares da pessoa.
- Cartão do atleta em `/profile/card` e histórico de XP por mês em `/xp`. Salvar e compartilhar são simulados.
- `/insights`: semanal, mensal e anual, com horas, km, esportes, melhor horário, consistência, ritmo, engajamento e "Seu ano no ZELLA". No Pro: carga, recuperação e sono, evolução por esporte e atletas como você.
- `/devices` com última sincronização e recuperação do dia.
- `/pro`: benefícios, preços de demonstração, comparação, assinatura simulada e cancelamento. O selo Pro aparece no perfil, nos posts, nas pessoas e no Início.
- Os quatro gatilhos do paywall abrem uma vez cada: prova-objetivo (onboarding ou página da prova), primeira recuperação (`/devices` ou aba Recuperação), desafio concluído (depois da comemoração) e toque num recurso Pro. "Restaurar demonstração" zera todos.
- Componentes novos: LevelBadge, LevelRing, Donut, HeatMap, DayLine e AvatarPhotos.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web e bundles iOS e Android.
**Não verificado:** num aparelho real, abrir links externos e haptics.

## Fase 11. Acabamento: concluída

**Pronto**

- `/notifications`: Hoje, Esta semana e Antes disso, com ponto nas novas, "Marcar todas como lidas" e aceitar ou recusar pedido ali mesmo.
- `/search`: pessoas, comunidades, eventos e posts enquanto a pessoa digita, histórico que pode ser apagado e sugestões. Acha também pelo esporte; aba vazia aponta para a que tem resultado.
- `/settings`: conta, privacidade, dispositivos, assinatura, tema, unidades (km ou milhas), tipos de notificação, "Simular ZELLA Pro", restaurar a demonstração, ajuda, termos, política e sair.
- `/settings/privacy`: quem vê cada parte do perfil e pessoas silenciadas, com "Voltar a ver".
- Estados de erro com "Tentar de novo" onde faltavam, e uma tela própria se algo quebrar (`ErrorBoundary`).
- `tests/e2e/flows.spec.ts` com os seis fluxos da demo, a partir das boas-vindas.
- README com como rodar, estrutura, decisões e próximos passos.
- Componente novo: SwitchRow.

**Verificado:** typecheck, lint, contraste, Jest, Playwright no build web, bundles iOS e Android. Um toque em cada tipo de botão das rotas depois do onboarding, e uma conta nova em todas elas nos dois temas, sem erro no console.
**Revisão dos subagentes:** copy (3 críticos) e arquitetura (1 crítico: dado salvo corrompido deixava o app em branco) foram corrigidos; design não achou crítico. O de QA cobriu só 9 das 46 rotas; o resto foi varrido por script.
**Não verificado:** o app num aparelho real, com VoiceOver ou TalkBack.
**Deixado para depois:** pessoas, busca e mensagens usam listas sem virtualização, o que basta para os dados da demo, não para um backend real.

## Decisões

- **Tokens extras de cor.** Alguns pares da paleta da seção 5.2 ficam abaixo de 4,5:1 (ex.: `good` no claro, 3,05). A paleta foi mantida para gráficos e ícones; textos usam `goodText`, `warnText`, `badText`, `brandText`, e botões usam `brandFill`, `badFill`. O `muted` claro mudou de `#6B7280` para `#646B79`.
- **Sheet no web não usa `Modal`**, que sairia da moldura de celular. No iOS e Android usa, como na especificação.
- **`app/` na raiz**, como na seção 6.2 (o template atual do Expo usa `src/app/`).
- **`/dev/ui` no build de teste** é liberado por `EXPO_PUBLIC_DEV_UI=1` (definido em `build:web`). Não use esse script para publicar.

- **Seeds e ações separados.** Os seeds são recalculados por dia, com datas relativas a hoje; o que o usuário faz fica nos stores. A junção acontece só em `src/services/mock/world.ts`.
- **Desafio "100 km" em 78% é um valor fixo**, não a soma dos treinos do mês, para valer em qualquer dia. Treinos registrados no app somam a ele. O título usa o mês atual.
- **Ranking:** os pontos do usuário contam para todas as comunidades dele. O Rio Híbrido Club começa em 2º e um check-in o leva a 1º.
- **Escritas são imediatas**, sem latência, para não perder uma ação se o app fechar.
- **Contas:** o aparelho guarda uma por vez. Sair mantém a conta, e só o e-mail dela a reabre (a senha não é guardada nem conferida). Sem conta criada, qualquer e-mail válido, Apple ou Google abrem a demo, com aviso. Abrir a demo ou criar outra conta apaga a atual, depois de confirmar.
- **Grupo `app/(app)/`** não está na seção 6.2; existe para que toda tela nova já nasça protegida.
- **`User.goal`** guarda o objetivo do onboarding, e o motor do plano o usa.
- **Atalhos de desenvolvimento:** cinco toques na versão do app, em Configurações, abrem `/dev/ui`; de lá se vai a `/dev/data`.
- **Testes e2e** começam logados como Gabriel; use `test.use({ signedIn: false })` para testar a entrada.
- **Ritmo, frequência e percurso** são gerados a partir do id do treino e batem com distância, tempo, média e máxima (`src/lib/activity.ts`).
- **Silenciar** tira posts e stories da pessoa. Desfaz-se em Configurações > Privacidade.
- **Navegação:** use `useAppRouter()`, que ignora o toque duplo no mesmo link.
- **Plano da demo começa hoje:** o treino forte cai sempre no dia atual, para valer o contrato (7.2). Nas outras contas a semana começa na segunda.
- **Entrada do app em `index.ts`**, que dá prazo ao `requestIdleCallback` no web; sem isso o feed para de carregar enquanto há animação na tela.
- **Toast depois de fechar um sheet:** use `mutateAsync().then`, porque os callbacks de `mutate` não rodam em componente desmontado.
- **Treino ao vivo** guarda horários, não segundos contados (`src/store/live.ts`); os números simulados saem de `src/lib/live.ts` e são os mesmos depois de recarregar.
- **Origem do treino:** `watch` e `live` só valem enquanto tempo e distância não são editados; depois disso vira `manual`.
- **Fotos** são sementes de imagem (`camera:<esporte>:<n>`, em `src/lib/photos.ts`), não arquivos.
- **Treinos do relógio** são gerados por dia para quem tem dispositivo conectado; os já publicados saem da lista.
- **Check-in e post são separados:** o check-in dá pontos e XP; o post só sai se a pessoa tocar em "Publicar no feed", uma vez.
- **Evento gratuito não tem inscrição:** "Eu vou" basta. Cancelar a presença também desfaz a inscrição.
- **Check-in vale no dia inteiro do evento** e confirma a presença de quem ainda não tinha dito "Eu vou".
- **Evento criado no app** tem um lote só e aparece na lista da cidade da comunidade.
- **Mudanças do Coach** só valem com Pro; sem Pro elas esperam e a semana-modelo volta. Dias travados ou feitos ficam como estão nos dois casos.
- **Desfazer** vale para a última mudança aplicada, uma de cada vez. Só a proposta mais recente pode ser aplicada.
- **Prova nova pelo Coach** troca o objetivo da pessoa e refaz o plano; desfazer traz a prova anterior.
- **Sintoma grave** (dor no peito, falta de ar, desmaio) não vira treino: o Coach manda parar e ligar para o 192.
- **`requirePro`** confere a assinatura nos serviços; nas telas quem bloqueia é o `ProGate`.
- **Distância entre pessoas** é aproximada, entre os centros dos bairros (`src/data/places.ts`). Entre cidades mostra só o bairro.
- **Parceiro de treino** exige mesma cidade e um horário em comum; ritmo parecido é até 5% de diferença nos 10 km. Os dados da Marina mudaram (10 km e horários) para a demo ter esse par.
- **Quem responde** é fixo. Duas mensagens seguidas recebem uma resposta só. Quem recarregar o app antes dos 2 s não recebe a resposta. Responder a um story não gera resposta.
- **Compartilhar** um post de treino ou check-in envia o treino ou o evento; os outros tipos enviam o post.
- **Minha rede** lista só quem tem perfil na demo; o resto das 214 conexões aparece como número.
- **Ranking divide por pelo menos 5 membros ativos**, para um grupo de uma pessoa não liderar a cidade. O sheet da pontuação explica.
- **Ranking interno:** os pontos do usuário vêm dos treinos e check-ins dos últimos 30 dias; os dos outros são gerados em torno da média da comunidade.
- **Feed da comunidade** junta posts dela, check-ins nos eventos dela e treinos dos membros nos esportes dela.
- **Sair de uma comunidade** também tira a pessoa da conversa do grupo e dos desafios. O Founder não sai.
- **Comunidade privada:** entrar vira pedido, que fica pendente (não há quem aprove na demo).
- **Entrar num desafio** entra também na comunidade, se ela for pública.
- **Desafio criado** começa do zero (o que a pessoa já treinou no dia não conta); a meta da comunidade é a meta por pessoa vezes os membros ativos.
- **Toque duplo:** `useOnce` ignora o segundo toque em Entrar e nos botões de publicar.
- **Gatilhos do paywall:** `useDuePaywall` pergunta ao serviço o que está pendente, espera 1,4 s e só abre se a pessoa ainda estiver na tela. Só conta o que foi feito no app: a demo começa com prova e relógio, e isso não abre nada. Um toque em recurso Pro sempre leva a `/pro`.
- **Provas são os eventos pagos.** Só eles mostram "Definir como objetivo".
- **Insights do ano** usam os totais do perfil. O app guarda 90 dias treino a treino; os meses anteriores são distribuídos para somar o total. O ano não tem comparação.
- **Mensal** são 4 semanas inteiras, para comparar os mesmos dias da semana.
- **Privacidade por parte** fica em `User.visibility`, com regras em `src/lib/profile.ts`. Editar perfil e Configurações > Privacidade mudam o mesmo campo.
- **Recomendar** é só para conexões, uma por pessoa, com editar e apagar.
- **Atletas como você:** mesmo nível e esporte principal, na mesma cidade quando há pelo menos 3.
- **Unidades** valem para distância, ritmo e velocidade dos treinos (`useUnits`). Formulário, parciais, totais, provas e desafios ficam em quilômetros.
- **Notificação desligada** some da lista e do sino (`useNotifications`); nada é apagado.

## Problemas conhecidos

- A tela do celular pode apagar durante o treino ao vivo; o tempo não se perde.
- Sem as 12 fotos em `assets/images/sports/`; `SportImage` desenha a arte. Para usar fotos, preencha `src/data/images.ts`.
- `npm audit` aponta vulnerabilidades em dependências transitivas; não foi aplicado `--force`, que quebraria as versões do SDK.

## Próximos passos

O MVP está completo. O que vem depois está no [README](README.md#próximos-passos) e em APP.md, seção 17.
