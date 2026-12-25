# Privacidade: que dados existem, por quê e até quando

Retrato do que o código faz. **Minuta técnica, falta revisão de advogado** (bases legais e prazos marcados com ⚖️).

## Inventário

| Dado                                                                 | Onde                                         | Para quê                              | Quem vê                                                             | Base legal ⚖️                       | Até quando                                        |
| -------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------- |
| E-mail, senha (só o resumo criptográfico), datas de acesso           | `auth.users`                                 | Entrar                                | Só a pessoa                                                         | Contrato                            | Exclusão da conta                                 |
| Data de nascimento                                                   | `profile_private`                            | Garantir 18 anos                      | Só a pessoa                                                         | Obrigação legal                     | Exclusão da conta                                 |
| Tentativa de cadastro de menor (resumo irreversível do e-mail)       | `app.underage_attempts`                      | Impedir nova tentativa com outra data | Ninguém                                                             | Obrigação legal                     | Dia em que completa 18 anos                       |
| Nome, foto, capa, texto, cidade, bairro, esportes, nível, objetivo   | `profiles`                                   | Perfil                                | Conforme a privacidade de cada parte                                | Contrato                            | Exclusão da conta                                 |
| Treinos (duração, distância, ritmo)                                  | `activities`                                 | Histórico, ranking, XP                | Público, conexões ou só a pessoa                                    | Contrato                            | Até apagar o treino ou a conta                    |
| Rota do GPS                                                          | `activity_routes`                            | Mapa do treino                        | Só a pessoa. Se ela mostrar: sem os 200 m do começo e do fim        | Contrato                            | Até apagar o treino ou a conta                    |
| Posts, fotos, comentários, stories                                   | `posts`, `comments`, `story_frames`, Storage | Rede social                           | Conforme a visibilidade; fotos por link que vale 1 hora             | Contrato                            | Até apagar. Story: 24 h. Foto sem uso: 1 dia      |
| Mensagens                                                            | `messages`                                   | Conversas                             | Quem está na conversa. A equipe só vê a mensagem denunciada         | Contrato                            | Exclusão da conta de quem escreveu                |
| Conexões, quem segue, bloqueios, silenciados                         | `connections`, `follows`, `blocks`, `mutes`  | Rede e segurança                      | Bloqueio e silêncio: só a pessoa                                    | Contrato                            | Até desfazer ou excluir                           |
| Presença e check-in em evento                                        | `event_rsvps`, `event_checkins`              | Eventos e pontos                      | Conexões e quem organiza. A posição é conferida e **não é gravada** | Contrato                            | Exclusão da conta                                 |
| **Saúde**: sono, recuperação, batimentos (sensível)                  | esquema `health`, fora da API                | Recuperação e plano                   | Só a pessoa                                                         | **Consentimento separado**          | Até revogar: apaga na hora                        |
| Conversa com o Coach                                                 | `coach_messages`                             | Responder e lembrar                   | Só a pessoa                                                         | Contrato                            | Até limpar a conversa ou excluir                  |
| Consentimentos: qual, versão do texto, quando deu e retirou          | `consents`                                   | Provar a autorização                  | Só a pessoa                                                         | Obrigação legal                     | Exclusão da conta                                 |
| Buscas recentes                                                      | `search_history`                             | Repetir uma busca                     | Só a pessoa                                                         | Legítimo interesse                  | As 8 últimas                                      |
| Avisos                                                               | `notifications`                              | Contar o que aconteceu                | Só a pessoa                                                         | Contrato                            | 90 dias                                           |
| Denúncias, decisões e contestações                                   | `reports`, `moderation_actions`, `audit_log` | Segurança                             | Equipe, com segundo fator. Quem denunciou não é revelado            | Legítimo interesse, obrigação legal | ⚖️ prazo a definir. Sem a conta, ficam sem o nome |
| Falhas do app: tela, versão, mensagem sem nomes, números e endereços | `app.client_errors`                          | Consertar                             | Equipe. **Não guarda de quem foi**                                  | Não é dado pessoal                  | 30 dias                                           |
| Contadores de limite de uso                                          | `rate_limits`                                | Impedir abuso                         | Ninguém                                                             | Legítimo interesse                  | 2 dias (pedido de mensagem: 31)                   |

No aparelho: a sessão (no celular, cofre criptografado do sistema), preferências e uma cópia do último conteúdo para abrir sem internet. Essa cópia **não** inclui mensagens, saúde nem códigos, e some ao sair da conta.

## O que não existe

- Anúncio, venda de dados, rastreador de terceiros ou ferramenta de análise de uso.
- Dado de saúde ou posição exata em feed, busca, aviso ou registro de falha.
- Local e câmera dentro das fotos: o app redesenha a imagem antes de enviar.

## Quem trata os dados pelo ZELLA

| Empresa            | O que faz                                   | Onde                                                                        | Situação                            |
| ------------------ | ------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------- |
| Supabase           | Banco, contas, fotos, funções               | Dados em São Paulo (AWS `sa-east-1`). A empresa é dos EUA: ⚖️ transferência | Em uso                              |
| Cloudflare         | Entrega o site                              | Rede mundial. Recebe o endereço IP de quem abre o site                      | Quando o site for publicado         |
| Provedor de e-mail | Confirmação e senha                         | A definir                                                                   | Falta escolher (`BLOQUEIOS.md`)     |
| Stripe             | Pagamento                                   | EUA e outros                                                                | Só modo de teste                    |
| Anthropic          | Resposta do Coach                           | EUA                                                                         | Desligado até existir a chave       |
| Google, Apple      | Entrar com a conta deles, avisos no celular | EUA                                                                         | Desligados até existir a credencial |

## Direitos da pessoa (LGPD, art. 18)

| Direito                 | Como                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ver e levar os dados    | Configurações › Baixar meus dados: arquivo JSON feito na hora, direto do banco para o aparelho. Não fica cópia em servidor, por isso não há link |
| Corrigir                | Editar perfil                                                                                                                                    |
| Retirar o consentimento | Privacidade › dados de saúde. Apaga na hora. A tela chega com os relógios: hoje nenhum dado de saúde entra                                       |
| Excluir                 | Configurações › Excluir conta: pede a senha, apaga fotos, dados e acesso na hora                                                                 |
| Contestar uma decisão   | Configurações › Decisões da moderação                                                                                                            |

## Depois da exclusão

- O que a pessoa escreveu some: posts, comentários, mensagens, fotos. A conversa fica para o outro lado como "Conta excluída", sem as mensagens dela.
- Uma comunidade passa para quem modera ou para quem entrou primeiro; se não há mais ninguém, some.
- Cópias de segurança do Supabase somem no prazo do plano (`docs/operacao.md`).

## Falta uma pessoa decidir

Encarregado de dados (nome e contato), prazos marcados com ⚖️, método de verificação de idade e revisão dos Termos e da Política. Tudo em `BLOQUEIOS.md`.
