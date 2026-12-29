# 2. Achados

Ataque de 28/12/2026 no código e numa cópia local do servidor, com contas fictícias. **Produção não foi atacada.** Nela, antes da publicação, só leitura. Depois, uma conta simulada conferiu as defesas e foi apagada.

"Médio" pelo CVSS pode ser "Alto" para nós: descobrir a casa de alguém tem nota 6,5, mas é o pior que o ZELLA pode causar. Quando a gravidade foi aumentada por isso, está dito.

## Falhas encontradas agora

| # | Falha | Gravidade | O que causaria | Correção | Teste | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | **Rota compartilhada mostrava a casa.** Os 200 m escondidos no começo e no fim eram um círculo com a casa no centro: com 4 rotas, a conta errava por 2 metros | **Alto** (CVSS 6,5, aumentada) `AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N` | Um perseguidor acha o endereço | Círculo maior, com o centro deslocado e fixo por pessoa. O centro nunca sai do banco | `50_live`, ``tests/real`` | `f058b6b` |
| A2 | **Sinais de perigo que o Coach não reconhecia** (14 frases, como "aperto no peito" e "coração disparado") | **Alto** (dano físico; CVSS não mede) | Sugerir corrida a quem está passando mal | Lista ampliada, com erros de digitação e negação. O perigo vence qualquer outra intenção, antes da IA | `ai.test`, `coach-server.test` | `22e403e` |
| A3 | **Treino nascia público**, com horário e bairro | **Alto** (CVSS 4,3, aumentada) `AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N` | Rotina e lugar de alguém à vista de todos | Nasce para conexões e sem bairro; mostrar é escolha | `create.test`, `40_attacks` | `3bc9941` `699ab17` |
| A4 | **Um pedido sem a duração travava a busca de recorde** por 8 segundos | Médio 6,5 `AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H` | Uma conta sozinha deixaria o app lento para todos | O banco recusa antes de calcular | `40_attacks` | `f058b6b` |
| A5 | **Segundo fator só existia para a equipe**, e só era cobrado na moderação | Médio 6,8 `AV:N/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:N` | Senha vazada abria tudo | Disponível para todos e cobrado em cada pedido: tabelas, funções, fotos, tempo real e funções do servidor | `50_live`, `auth.spec` | `175788c` |
| A6 | **Baixar todos os dados só pedia a sessão aberta** | Médio 4,6 `AV:P/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` | Um celular emprestado bastava para levar tudo | Pede a senha, 5 vezes por dia | `50_live`, `proof.spec` | `175788c` |
| A7 | **Sair de todos os aparelhos demorava até 1 hora** para valer | Médio 5,3 `AV:N/AC:H/PR:L/UI:N/S:U/C:H/I:N/A:N` | Quem roubou o acesso continuava lendo | O banco confere a sessão em cada pedido | `50_live` | `1d5bb58` `175788c` |
| A8 | **A chave cifrada do relógio podia ser trocada de dono** por quem mexesse no banco | Médio 5,9, com acesso ao banco `AV:N/AC:H/PR:H/UI:N/S:U/C:H/I:H/A:N` | Ler o relógio de outra pessoa | Dono, tabela, campo e versão entram na conta | `vault.test` | `1d5bb58` |
| A9 | **Qualquer conta listava os identificadores de todos** e abria perfis sem limite | Médio 4,3 `AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N` | Um concorrente copia a rede numa tarde | A tabela só mostra a própria linha; 300 perfis e 600 buscas por hora | `10_visibility`, `40_attacks` | `ebf4d1e` |
| A10 | **Cópia para usar sem internet guardava horários, rota e batimentos** no navegador | Médio 4,6 `AV:P/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` | Outra pessoa no mesmo computador veria | A cópia não leva esses dados | `offline-copy.test` | `ee11da2` |
| A11 | **Não havia registro de quem entrou** por 6 meses, nem aviso de mudança na equipe ou nas regras do banco | Baixo (lei e detecção) | Sem prova depois de uma invasão | Registro fechado, com 6 meses, e avisos aos admins | `94_access` | `1682062` `ebf4d1e` |
| A12 | **Tirar do ar um treino falso não tirava os pontos** | Médio 4,3 `AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:L/A:N` | Fraude continuava no ranking | Função para anular o treino | `94_access` | `3f255bb` |
| A13 | **A casa no meio do caminho aparecia na rota mostrada.** O ZELLA só escondia onde o treino começa e termina | Médio 5,7 `AV:N/AC:L/PR:L/UI:R/S:U/C:H/I:N/A:N` | Quem passa em frente de casa mostrava a porta, embora sem dizer que é a casa | Botão "Esconder onde estou" em Privacidade; vale para rotas novas e antigas. Uma porta descoberta depois também fecha as antigas | `50_live`, `workout.spec` | `32703c9` |
| A14 | **O Coach não lia "peit0" e "1nfarto"** | Médio (dano físico; CVSS não mede) | Emergência escrita com número no lugar da letra passava | Número vira letra antes da leitura; "10km" e "1hora" continuam iguais | `ai.test` | `32703c9` |
| A15 | **O canal ao vivo não conferia o segundo fator.** A tabela dele é dividida em partes, e a regra e o próprio teste a pulavam | Baixo 3,1 `AV:N/AC:H/PR:L/UI:N/S:U/C:L/I:N/A:N` | Quem tivesse só a senha ouviria "há novidade", sem o conteúdo | A regra e o teste passam a contar esse tipo de tabela. Achado ao conferir a produção antes de publicar | `50_live` | `9639557` |

O ciclo pedido (reproduzir, teste que falha, corrigir, repetir, contornar de duas formas, procurar a mesma falha em outro lugar) foi seguido de A1 a A10, A13 e A14. Os contornos tentados estão em "O que resistiu".

A auditoria de 29/12 (as 14 falhas mais comuns) está em [04](04-AUDITORIA-14-FALHAS.md).

## Os 15 achados iniciais

| # | Situação | Prova |
| --- | --- | --- |
| 1. `.gitignore` | Resolvido | gitleaks em todos os commits: só valores inventados de teste, anotados em `.gitleaksignore` |
| 2. Emergência no Coach | Resolvido | A2 |
| 3. Treino público | Resolvido | A3. Batimentos e calorias: só a própria pessoa, sempre |
| 4. Privados devolvidos ao app | Resolvido | O banco filtra. Varredura: cada função contra cada item privado, como estranho, bloqueado, pendente e visitante |
| 5. `update` aceitava tudo | Resolvido | Lista fechada no tipo e no banco |
| 6. `setPro` e "Simular Pro" | Resolvido | Fora da versão real (`proof.spec`, 10) |
| 7. Senha não conferida | Resolvido | Login real; a demonstração não entra na versão real |
| 8. Check-in | Resolvido | Código, horário, distância, uma vez, vagas |
| 9. Idade | Resolvido em parte | 18+ no servidor. **Ainda é data digitada:** depende de [lgpd/09-idade.md](lgpd/09-idade.md) |
| 10. Bloquear e denunciar | Resolvido | No banco, nos dois sentidos |
| 11. Dados no aparelho | Resolvido em parte | Celular: cofre do sistema. **Navegador: a sessão fica no `localStorage`** (risco aceito abaixo) |
| 12. Senha de 6 | Resolvido no código | 12, com letra e número. **Falta mudar no painel** |
| 13. `npm audit` | Risco proposto para aceite | 8 alertas em produção, 2 altos (`css-select`, `domutils`). São de lentidão ao ler páginas de fora, e o app não lê nenhuma |
| 14. GitHub | Resolvido em parte | Ações fixadas por commit, Dependabot no código. **Falta ligar no painel:** proteção da `main`, correções do Dependabot e aviso privado de falha |
| 15. GitHub Pages | Resolvido | Site real na Cloudflare, com CSP e HSTS |

## Matriz: papéis contra tabelas

Todas as 73 tabelas têm RLS. **Visitante: nada, em nenhuma.** Usuários só mexem direto em 16 tabelas, sempre nas próprias linhas e em poucas colunas; o resto passa por funções. Nenhuma política aberta (`using (true)`) e nenhuma função interna aberta.

Os papéis (visitante, dono da linha, conexão, estranho, bloqueado, membro, pendente, conta sem idade, moderador e admin) são testados linha por linha em `10_visibility` (474 testes), com criar, mudar e apagar.

"—" quer dizer que ninguém mexe direto: só por função.

| Tabela | RLS | Visitante | Dono lê direto | Dono escreve direto |
| --- | --- | --- | --- | --- |
| `public.activities` | sim | nada | — | — |
| `public.activity_routes` | sim | nada | — | — |
| `public.audit_log` | sim | nada | — | — |
| `public.blocks` | sim | nada | — | — |
| `public.challenge_participants` | sim | nada | — | — |
| `public.challenges` | sim | nada | — | — |
| `public.coach_changes` | sim | nada | — | — |
| `public.coach_messages` | sim | nada | — | apaga |
| `public.comment_likes` | sim | nada | — | — |
| `public.comments` | sim | nada | — | — |
| `public.communities` | sim | nada | — | — |
| `public.community_members` | sim | nada | — | — |
| `public.community_rank_snapshots` | sim | nada | — | — |
| `public.connections` | sim | nada | — | — |
| `public.consents` | sim | nada | — | — |
| `public.daily_points` | sim | nada | — | — |
| `public.entitlements` | sim | nada | — | — |
| `public.event_checkins` | sim | nada | — | — |
| `public.event_lots` | sim | nada | — | — |
| `public.event_orders` | sim | nada | — | — |
| `public.event_rsvps` | sim | nada | — | — |
| `public.events` | sim | nada | — | — |
| `public.follows` | sim | nada | — | — |
| `public.hidden_posts` | sim | nada | só as próprias linhas | cria apaga |
| `public.message_reactions` | sim | nada | — | — |
| `public.messages` | sim | nada | — | — |
| `public.moderation_actions` | sim | nada | — | — |
| `public.mutes` | sim | nada | só as próprias linhas | cria apaga |
| `public.news` | sim | nada | — | — |
| `public.notifications` | sim | nada | só as próprias linhas | muda 1 coluna(s) apaga |
| `public.payment_events` | sim | nada | — | — |
| `public.paywall_claims` | sim | nada | só as próprias linhas | cria |
| `public.personal_records` | sim | nada | só as próprias linhas | cria apaga |
| `public.plan_days` | sim | nada | só as próprias linhas | cria, muda 5 coluna(s) apaga |
| `public.post_kudos` | sim | nada | — | — |
| `public.posts` | sim | nada | — | — |
| `public.profile_private` | sim | nada | — | — |
| `public.profile_visibility` | sim | nada | só as próprias linhas | cria, muda 1 coluna(s) |
| `public.profiles` | sim | nada | só as próprias linhas | muda 16 coluna(s) |
| `public.push_tokens` | sim | nada | — | — |
| `public.rate_limits` | sim | nada | — | — |
| `public.recommendations` | sim | nada | — | apaga |
| `public.reports` | sim | nada | — | — |
| `public.resume_items` | sim | nada | só as próprias linhas | cria, muda 6 coluna(s) apaga |
| `public.route_zones` | sim | nada | — | — |
| `public.saved_events` | sim | nada | só as próprias linhas | cria apaga |
| `public.saved_posts` | sim | nada | só as próprias linhas | cria apaga |
| `public.search_history` | sim | nada | só as próprias linhas | apaga |
| `public.story_frames` | sim | nada | — | — |
| `public.story_views` | sim | nada | — | cria |
| `public.thread_members` | sim | nada | — | — |
| `public.threads` | sim | nada | — | — |
| `public.user_medals` | sim | nada | — | — |
| `public.user_prefs` | sim | nada | só as próprias linhas | cria, muda 4 coluna(s) |
| `public.xp_entries` | sim | nada | — | — |
| `health.device_connections` | sim | nada | — | — |
| `health.device_links` | sim | nada | — | — |
| `health.device_tokens` | sim | nada | — | — |
| `health.health_days` | sim | nada | — | — |
| `health.revocations` | sim | nada | — | — |
| `app.checked_files` | sim | nada | — | — |
| `app.checkouts` | sim | nada | — | — |
| `app.client_errors` | sim | nada | — | — |
| `app.coach_usage` | sim | nada | — | — |
| `app.customers` | sim | nada | — | — |
| `app.push_queue` | sim | nada | — | — |
| `app.push_receipts` | sim | nada | — | — |
| `app.secrets` | sim | nada | — | — |
| `app.sellers` | sim | nada | — | — |
| `app.settings` | sim | nada | — | — |
| `app.staff` | sim | nada | — | — |
| `app.underage_attempts` | sim | nada | — | — |
| `app.trials` | sim | nada | — | — |
| `app.access_log` | sim | nada | — | — |


## O que resistiu

- **Conta e sessão:** crachá (JWT) falso, vencido ou com cargo inventado; descobrir quem tem conta pelo cadastro ou recuperação (a resposta é igual; o tempo do login não é: ver [04](04-AUDITORIA-14-FALHAS.md)); link de e-mail usado duas vezes; link que leva a outro site; menor de idade tentando de novo.
- **Dados dos outros:** 4.304 chamadas com números trocados e valores estranhos em todas as funções (parte parou antes, no limite de uso, então não foi fundo em todas); esquemas internos; GraphQL desligado; canal ao vivo de outra pessoa; fotos privadas, listar, sobrescrever, sair da pasta.
- **Regras do jogo:** treino no futuro e corrida de 500 km recusados; pontos, dono e plano enviados pelo app ignorados; 12 treinos ao mesmo tempo dão só os pontos permitidos; o mesmo treino 10 vezes conta uma; check-in adivinhado, de longe, repetido 8 vezes; 2 vagas para 4 pedidos ao mesmo tempo.
- **Dinheiro (Stripe de mentira):** aviso falso, repetido e fora de ordem; preço mandado pelo app; acesso depois de reembolso.
- **Navegador:** código em nome, bio, post, comentário e link; SVG; site dentro de moldura; a CSP não libera `unsafe-eval` e o app funciona. Existem `new Function` e `eval` em bibliotecas, sem uso em produção.
- **Texto feito para travar:** todas as buscas de padrão respondem em menos de 0,1 segundo.
- **Segredos:** nada no código, no site publicado, nem em todo o histórico (gitleaks; os alertas são valores inventados de teste). Nenhum mapa de código publicado.

## Segundo ataque

Feito por um agente que não participou das correções, só com o código e o servidor local. **Nenhuma falha crítica ou alta.** Achou A13 e A14, já corrigidas. Repetido o ataque A13 depois da correção, o ponto visível mais perto da casa ficou a 445 metros; antes, zero.

Resistiu: segundo fator em todas as portas; troca de identificadores entre contas; sessão encerrada; canal ao vivo; Pro e pontos; cargos da equipe; código do check-in.

O agente não testou a conversa do Coach com a IA de verdade, a parte interna de relógios e avisos (só leu), o verificador de fotos nem as telas do navegador. O primeiro ataque cobriu fotos e navegador.

A revisão automática `/security-review`, só de leitura, não achou falha alta ou média nas mudanças. Ela foi feita antes de A13 e **não viu A13**: é um bom lembrete de que uma revisão só não basta. A correção de A13 e A14 não passou por outra revisão independente.

## Riscos que proponho aceitar

**Só valem com o seu "aceito" por escrito.**

| Risco | Gravidade | Por que não corrigir agora |
| --- | --- | --- |
| No navegador, a sessão fica no `localStorage` | Médio | É como a biblioteca do Supabase funciona num site sem servidor próprio. Só um código malicioso dentro do site leria, e a CSP barra. O jeito melhor (cookie protegido) exige um servidor na frente. O app de celular usa o cofre do sistema |
| Saúde e rota legíveis para quem tiver a cópia do banco ou o painel | Médio | Precisa do cofre pago ([03](03-CRIPTOGRAFIA-E-CHAVES.md)). **Não aceite para abrir ao público** |
| Quem conhece bem a cidade ainda pode supor o bairro de saída | Baixo | A rota mostra rua. Nos testes, o ponto visível mais perto da casa ficou a cerca de 300 m |
| Check-in com o GPS dizendo "não sei onde estou" passa se o código estiver certo | Baixo | De propósito: em lugar fechado o GPS falha. A prova é o código, que só quem organiza mostra |
| 14 senhas erradas seguidas na mesma conta não a trancam | Baixo | O Turnstile e o limite por endereço seguram. Trancar a conta deixaria qualquer um bloquear outra pessoa. O limite por conta do Supabase é pago |
| Quem está logado descobre se um e-mail tem conta, ao pedir a troca | Baixo | Resposta do servidor de contas, sem opção de mudar. 3 por dia |
| Mensagem de erro do banco mostra o nome da regra e os dados **da própria pessoa** | Baixo | Não mostra nada de outra pessoa |
| Rota que passa em frente de casa, de quem **não** usou o botão de esconder | Médio | O ZELLA não tem como adivinhar onde a pessoa mora. O menu avisa antes de mostrar a rota, que nasce fechada |
| O código do segundo fator só tem o limite de tentativas por endereço do Supabase | Baixo | Quem tenta já precisa ter a senha, e o código muda a cada 30 segundos |
| Alertas do `npm audit` | Baixo | Achado 13 |
| Perdeu o aplicativo do segundo fator, precisa de ajuda manual | Baixo | O Supabase ainda não oferece códigos de recuperação de forma estável |

## Não testado

App no iPhone e no Android; lojas; Stripe, Whoop, Oura e Anthropic de verdade (tudo com imitações); painéis e contas do fundador; volume grande de gente; a cópia de segurança do próprio Supabase; o site em produção, fora o que a conta simulada conferiu (ver o relatório).
