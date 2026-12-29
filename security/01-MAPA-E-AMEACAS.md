# 1. Mapa e ameaças

Retrato de 28/12/2026, branch `security/hardening`. O texto da missão dizia que não havia backend. **Isso mudou:** existe um backend de verdade no Supabase, em uso no site. Este documento segue o código.

## Arquitetura

```
Pessoa ── navegador (site) ou app Expo
   │
   ├── Cloudflare Worker "zella": só entrega arquivos, com CSP e HSTS. Nenhum dado passa por ele
   │
   └── Supabase (EUA)
         ├── Auth        e-mail e senha (hash bcrypt), segundo fator, Turnstile contra robôs
         ├── API         só funções escolhidas (esquema `public`), que chamam `rpc`
         ├── Postgres    `public` com RLS; `app`, `rpc` e `health` fora da API
         ├── Storage     fotos de perfil (abertas), de posts e stories (link de 1 hora)
         ├── Realtime    um canal particular por pessoa e por conversa
         ├── Functions   pagamentos, coach, relógios, avisos, excluir conta, limpeza
         └── Cron        rotinas de hora em hora
                 │
                 ├── Resend (e-mail)
                 └── Cloudflare Worker "zella-chaves": confere a senha das funções, põe a chave e chama
                     Anthropic · Stripe (teste) · RevenueCat, Expo, Whoop, Oura (desligados)
```

- **Quem decide é o servidor.** O app pede; o banco confere quem é, o que pode ver, limites, pontos e plano.
- **Antes de cada pedido** o banco confere se a sessão ainda existe e se o segundo fator foi cumprido (`app.before_request`).
- **Demonstração:** versão separada, no GitHub Pages, sem servidor e com pessoas fictícias. O código dela não entra na versão real (há teste).

## Inventário

**Telas:** `/achievement/new` `/activity/[id]` `/activity/live` `/activity/new` `/admin` `/agenda` `/auth/callback` `/birth-date` `/challenge/[id]` `/challenge/new` `/coach` `/code` `/communities` `/community/[id]` `/community/new` `/confirm` `/create` `/decisions` `/dev/data` `/dev/ui` `/devices` `/event/[id]` `/event/[id]/checkin` `/event/new` `/events` `/forgot` `/home` `/index` `/insights` `/legal/[page]` `/login` `/messages` `/messages/[threadId]` `/new-password` `/notifications` `/onboarding/[step]` `/people` `/plan` `/post/[id]` `/post/new` `/pro` `/profile/[userId]` `/profile/card` `/profile/edit` `/saved` `/search` `/sell` `/settings` `/settings/blocked` `/settings/credits` `/settings/delete` `/settings/email` `/settings/export` `/settings/factor` `/settings/password` `/settings/privacy` `/signup` `/story/[userId]` `/story/new` `/welcome` `/xp`

**Tabelas:** 73, todas com RLS. 55 em `public`, 5 em `health`, 13 em `app`. A lista completa, com quem lê e escreve, está na matriz de [02-ACHADOS.md](02-ACHADOS.md).

**Funções que o app pode chamar (114):** `activities` `add_comment` `add_story` `answer_appeal` `answer_connection` `answer_member` `answer_message_request` `app_errors` `appeal` `appeals` `ask_refund` `block` `cancel_event` `challenges` `check_in` `check_session` `checkin_code` `city_ranking` `claim_due_paywall` `coach_apply` `coach_ask` `coach_clear` `coach_messages` `coach_undo` `comments` `communities` `community_people` `complete_onboarding` `connect_health` `create_challenge` `create_community` `create_event` `delete_activity` `delete_comment` `delete_message` `delete_post` `disconnect_health` `edit_comment` `edit_post` `event_people` `events` `export_data` `feed` `forget_push` `get_activity` `get_challenge` `get_community` `get_event` `get_news` `get_post` `get_thread` `get_user` `has_consent` `health_history` `is_pro` `mark_story_seen` `mark_thread_read` `messages` `moderate` `moderation_log` `moderation_queue` `my_decisions` `my_devices` `my_followers` `my_network` `my_streak` `my_subscription` `my_xp` `notifications` `pay_door` `peers` `posts_by` `pro_offer` `publish_activity` `publish_post` `pulse` `react_to_message` `recommend` `register_free` `register_push` `remember_search` `remove_connection` `remove_news` `remove_story` `report` `report_error` `request_connection` `reserve_seat` `save_health` `save_news` `save_route` `search` `selling` `send_message` `set_birth_date` `set_challenge_joined` `set_comment_like` `set_consent` `set_following` `set_going` `set_kudos` `set_member` `set_moderator` `set_prefs` `set_route_shared` `set_section_visibility` `share_checkin` `stories` `suggestions` `tell_typing` `thread_with` `threads` `unblock` `update_community`

**Funções do servidor:** `coach`, `payments`, `wearables`, `delete-account` (pedem login); `stripe-webhook`, `revenuecat-webhook` (conferem a assinatura ou a chave do remetente); `push`, `payments-chores`, `clean-files` (só o relógio do banco, com chave interna); `health` (pública, só diz se está tudo de pé).

**Arquivos:** `avatars` e `covers` abertos para quem tem o endereço; `posts` e `stories` fechados. Só JPEG, de 1 a 3 MB.

**Chaves** (nomes, nunca valores):

| Chave                                                                                     | Onde fica                                                       | Se vazar                               |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| Chave pública do Supabase, chave de site do Turnstile                                     | No site, de propósito                                           | Nada: são públicas                     |
| Chave secreta do Supabase                                                                 | Só nas Edge Functions                                           | Acesso a tudo. Trocar na hora          |
| `HEALTH_TOKEN_KEY`                                                                        | Secrets das funções                                             | Só é útil junto com uma cópia do banco |
| `STRIPE_*`, `ANTHROPIC_API_KEY`, `WHOOP_*`, `OURA_*`, `REVENUECAT_*`, `EXPO_ACCESS_TOKEN` | Secrets Store da Cloudflare, lido só pelo Worker `zella-chaves` | Trocar no painel de cada serviço       |
| `functions.cron`                                                                          | Tabela `app.secrets`                                            | Alguém roda as rotinas fora de hora    |
| Tokens de publicação                                                                      | GitHub › Environments                                           | Alguém publica no lugar da equipe      |

**Dependências de produção (56):** @expo-google-fonts/ibm-plex-mono, @expo-google-fonts/instrument-serif, @expo-google-fonts/inter, @expo-google-fonts/inter-tight, @kingstinct/react-native-healthkit, @react-native-async-storage/async-storage, @supabase/supabase-js, @tanstack/react-query, @tanstack/react-query-persist-client, date-fns, expo, expo-apple-authentication, expo-blur, expo-build-properties, expo-camera, expo-constants, expo-crypto, expo-dev-client, expo-file-system, expo-font, expo-haptics, expo-image, expo-image-manipulator, expo-image-picker, expo-keep-awake, expo-linear-gradient, expo-linking, expo-location, expo-media-library, expo-notifications, expo-router, expo-secure-store, expo-sharing, expo-splash-screen, expo-status-bar, expo-system-ui, expo-task-manager, expo-web-browser, html2canvas-pro, lucide-react-native, qrcode-generator, react, react-dom, react-native, react-native-gesture-handler, react-native-health-connect, react-native-nitro-modules, react-native-reanimated, react-native-safe-area-context, react-native-screens, react-native-svg, react-native-view-shot, react-native-web, react-native-worklets, zod, zustand

## Dados pessoais

O mapa completo (o que é, onde fica, quem vê, quando some) está em [docs/privacidade.md](../docs/privacidade.md), e o registro formal em [lgpd/01-registro-de-operacoes.md](lgpd/01-registro-de-operacoes.md). Os que mais doem se vazarem:

| Dado                   | Entra por                 | Fica em                           | Quem lê                                                     | Sai para                                 | Some quando                     |
| ---------------------- | ------------------------- | --------------------------------- | ----------------------------------------------------------- | ---------------------------------------- | ------------------------------- |
| Rota do GPS            | Gravação do treino        | `activity_routes.points`          | Só a pessoa. Os outros veem uma versão sem a região de casa | Ninguém                                  | Apagar treino ou conta          |
| Sono, HRV, recuperação | Relógio autorizado        | `health.health_days`              | Só a pessoa                                                 | Anthropic, só com autorização e sem nome | Desconectar, revogar ou excluir |
| Chaves dos relógios    | Autorização no fabricante | `health.device_tokens`, cifradas  | Só a função do servidor                                     | Fabricante                               | Desconectar                     |
| Mensagens              | Conversa                  | `messages`                        | Quem está na conversa. Equipe só vê a denunciada            | Ninguém                                  | Excluir a conta                 |
| Conversa com o Coach   | Tela do Coach             | `coach_messages`                  | Só a pessoa                                                 | Anthropic, com autorização               | Limpar ou excluir               |
| E-mail, nascimento     | Cadastro                  | `auth.users`, `profile_private`   | Só a pessoa                                                 | Resend (só o e-mail)                     | Excluir a conta                 |
| IP e hora de acesso    | Entrar                    | `auth.sessions`, `app.access_log` | Ninguém no app; a própria pessoa na cópia dos dados         | Autoridade com ordem judicial            | 6 meses                         |

## Quem pode atacar, e o que segura

Letras do STRIDE: **S** fingir ser outro, **T** alterar, **R** negar o que fez, **I** ver o que não deve, **D** derrubar, **E** ganhar poder.

| Atacante                       | O que tentaria                                                                                                               | O que segura                                                                                                                                                                           | O que sobra                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Visitante sem conta**        | (I) Ler o banco com a chave pública. (S) Adivinhar senha. (D) Encher o cadastro                                              | Zero tabela e zero função aberta a visitante. Turnstile. Mesma resposta para e-mail que existe ou não, no cadastro e na recuperação                                                                                  | Fotos de perfil abertas para quem tem o endereço                                    |
| **Usuário mal-intencionado**   | (E) Dar a si mesmo Pro, pontos ou cargo. (I) Trocar o número para ver dados de outro. (T) Mudar o que não é dele             | Listas fechadas de campos, pontos e plano só no servidor, RLS em tudo, limites por hora                                                                                                | Treino digitado à mão pode ser mentira plausível                                    |
| **Ex-parceiro que persegue**   | (I) Descobrir a casa pelas rotas, a rotina pelos horários, continuar vendo depois do bloqueio. (S) Entrar com a senha antiga | Treino nasce só para conexões e sem bairro. Região de casa escondida em círculo que não tem a casa no centro. Bloqueio vale no banco. Segundo fator. Trocar a senha derruba as sessões | Quem conhece a pessoa sabe onde ela treina. Uma conta nova pode ver o que é público |
| **Dono de comunidade abusivo** | (I) Ler dados dos membros. (E) Cobrar por fora, punir quem saiu                                                              | Só vê nome e papel dos membros. Quem sai perde o acesso na hora, e ele também perde o acesso à pessoa. Denúncia chega à equipe do ZELLA, não a ele                                     | Pode remover quem quiser da própria comunidade                                      |
| **Concorrente raspando**       | (I) Copiar a rede inteira                                                                                                    | Ninguém lista pessoas pela tabela; 300 perfis e 600 buscas por hora por conta                                                                                                          | Várias contas juntas ainda copiam o que é público, devagar                          |
| **Robô criando contas**        | (D) Spam, pontos falsos, custo de e-mail                                                                                     | Turnstile, e-mail confirmado, limites por conta                                                                                                                                        | O app de celular ainda não tem Turnstile                                            |
| **Dependência comprometida**   | (T) Código malicioso no app ou na publicação                                                                                 | Versões travadas, ações do GitHub fixadas por commit, busca de segredo na CI, CSP impede mandar dado para outro site                                                                   | Uma biblioteca do Expo comprometida rodaria dentro do app                           |
| **Pessoa interna**             | (I) Moderador curioso. (E) Moderador vira admin                                                                              | Segundo fator obrigatório, só vê o que foi denunciado, tudo no histórico, admins avisados quando a equipe muda                                                                         | **Quem tem o painel do Supabase vê tudo.** Só chave física e pouca gente resolvem   |
