# Arquitetura

## O caminho de um toque

```
tela (app/)  →  hook (src/hooks/)  →  Services (src/services/types.ts)
                                         ├─ mock/      demonstração, sem rede
                                         └─ supabase/  conta real
                                                ├─ função do banco (rpc)  →  Postgres com RLS
                                                └─ Edge Function          →  Worker zella-chaves  →  Stripe, Anthropic, Expo, RevenueCat, Whoop, Oura
```

- `src/services/index.ts` escolhe a cada chamada, pela sessão: conta real nunca vê dado da demonstração, e a demonstração nunca chama o servidor.
- As telas não sabem qual dos dois está ligado.

## Quem decide

O aparelho pede, o servidor decide: XP, pontos, recordes, vaga, preço, check-in, Pro, idade e quem pode ver o quê. O app não consegue escrever nesses campos nem chamando a API direto (`supabase/tests/40_attacks.test.sql`, `tests/real/proof.spec.ts`).

## Banco

| Esquema  | O que tem                                                   | Quem alcança                       |
| -------- | ----------------------------------------------------------- | ---------------------------------- |
| `public` | Tabelas com RLS e as funções que o app chama (só repassam)  | App, com as regras de cada linha   |
| `rpc`    | O corpo dessas funções. Conferem quem pede antes de tudo    | Só por meio de `public`            |
| `app`    | Regras internas, equipe, segredos, filas                    | Ninguém de fora                    |
| `health` | Sono, recuperação e as chaves dos relógios (criptografadas) | Só a própria pessoa, pelas funções |

- Mudança no banco é sempre um arquivo novo em `supabase/migrations/`, testado do zero. Nunca à mão no painel.
- Toda migração que cria função em `rpc` termina com `select app.expose();`.
- Tabela nova com dado de pessoa entra na exportação (`rpc.export_data`) e na exclusão. `95_privacy.test.sql` falha se alguém esquecer.

## Funções do servidor (`supabase/functions/`)

| Função                                          | Para quê                                          | Quem chama              |
| ----------------------------------------------- | ------------------------------------------------- | ----------------------- |
| `payments`, `stripe-webhook`, `payments-chores` | Assinatura, inscrição, devolução, repasse         | App, Stripe, relógio    |
| `revenuecat-webhook`                            | Pro comprado nas lojas                            | RevenueCat              |
| `coach`                                         | Coach com IA, com travas antes e depois do modelo | App                     |
| `push`                                          | Avisos no celular                                 | Banco                   |
| `wearables`                                     | Whoop e Oura                                      | App, relógio            |
| `delete-account`, `clean-files`                 | Exclusão da conta e fotos soltas                  | App, relógio            |
| `health`                                        | Diz se tudo está de pé                            | GitHub, de hora em hora |

"Relógio" é o agendamento do próprio banco (`pg_cron`), que se identifica com uma chave guardada só lá.

## As chaves dos serviços de fora (`workers/keys/`)

Ficam no Secrets Store da Cloudflare, que só um Worker lê. A função pede ao Worker `zella-chaves` com a senha dos dois; ele confere, põe a chave e chama o serviço. Só alcança os endereços da lista em `src/index.ts`, e anota só serviço, resultado e tempo.

`KEYS_SERVICES`, no Supabase, diz quais serviços passam por ele. Um serviço fora da lista é chamado direto, com a chave nos Secrets do Supabase: é também o jeito de voltar atrás.

## Fotos

O app redesenha a imagem (some o local da câmera) e envia para um depósito fechado. Cada foto abre por um link que vale 1 hora, dado só a quem pode ver o post.

## Tempo real

Mensagens e avisos chegam por canais do Supabase, cada um com regra de acesso. Se o canal cair, a tela busca de novo ao voltar.

## Testes

| O quê                                           | Comando                   |
| ----------------------------------------------- | ------------------------- |
| Regras do app e o Worker das chaves             | `npm test`                |
| Banco: acesso, ataques, pagamentos, privacidade | `npm run db:test`         |
| Demonstração, todas as telas                    | `npm run e2e`             |
| Conta real contra um Supabase no computador     | `npm run e2e:real`        |
| A história inteira de três pessoas              | `npm run e2e:proof`       |
| Velocidade com 10 mil pessoas e 100 mil posts   | `npm run db:perf`         |
| Cópia do banco abre e confere                   | `scripts/restore-test.sh` |

Stripe, Claude, Expo, Whoop e Oura são substituídos por servidores de mentira em `tests/real/fake-*.mjs`. O que só se prova com o serviço de verdade está em `BLOQUEIOS.md`.
