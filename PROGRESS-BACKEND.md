# Progresso do backend

Um item é **FEITO** (real, testado, com evidência), **PRONTO, AGUARDANDO** (atrás de flag, com o passo em `BLOQUEIOS.md`) ou **FORA DO CÓDIGO**.

## Decisões do Rafael (25/12/2026)

- Banco novo em São Paulo (`sa-east-1`), plano gratuito. O projeto antigo, nos EUA, fica intocado.
- Idade mínima no lançamento: 18 anos.
- Pro a R$ 29,90 por mês ou R$ 299 por ano, 7 dias grátis; taxa de 10% em eventos pagos. Só em modo de teste.
- Identificador do app: `app.zella.mobile`.

## Fase 0. Terreno seguro

- `.gitignore` corrigido antes de existir qualquer `.env`.
- `.env.example` só com nomes.
- Verificação de segredos na CI, no repositório e no histórico.
- Supabase local com um comando: `npm run db:start`. Precisa do Docker.
- Revisores novos: `security-reviewer`, `db-reviewer`, `payments-reviewer`.

## Fase 1. Banco

FEITO. Evidência: `npm run db:test` (719 testes), assessores do Supabase sem aviso.

- Tabelas em `public`, corpos das funções em `rpc`, ajudas em `app` e saúde em `health`. Só `public` fica exposto.
- **Duas travas.** As tabelas são fechadas para o app, que lê por funções; as regras por linha (RLS) continuam valendo por baixo. `supabase/tests/00_rules.test.sql` lista as únicas 13 tabelas lidas direto.
- XP, pontos, recordes conferidos, vagas, Pro e check-in só mudam em função do servidor. O app nunca envia esses valores.
- Toda criação recebe o id do aparelho: repetir o envio não cria duas vezes.
- Testes por tabela como visitante, dono, estranho, conexão, bloqueado, fundador e moderador, com as negações (`10_visibility`), ações (`20`), leituras (`30`), ataques (`40`), tempo real, rota, exportação e exclusão (`50`) e achados das revisões (`60`).
- Revisão de segurança: 16 achados corrigidos. Revisão de banco: 15 achados corrigidos, entre eles entradas simultâneas numa comunidade que travavam e um feed que acabava cedo demais.
- Medido com 10 mil perfis e 100 mil posts, só no banco de teste: ranking da cidade de 691 para 91 ms.

### Regras decididas aqui

- Check-in pede o código de quem organiza (QR ou 6 números). A localização é a segunda prova, e só o resultado é guardado.
- Check-in no próprio evento não dá XP. Um check-in por dia dá XP.
- Treino com menos de 10 minutos não dá XP nem conta em desafio de número de treinos.
- Quem não é conexão manda até 3 mensagens, que ficam como pedido até a resposta.
- Quem criou uma comunidade e excluiu a conta: ela passa para um moderador ou para o membro mais antigo. Vazia, é apagada.
- O recorde digitado e o do treino ficam em linhas separadas, e aparece o melhor.

### No projeto remoto

As 8 migrações da fase 1 foram aplicadas no projeto novo, a partir dos arquivos do commit e com conferência do conteúdo. São 54 tabelas em `public` e 2 rotinas agendadas. Assessor de segurança: só avisos de informação, "RLS ligada sem política", em 7 tabelas internas de `app` e `health`. É de propósito: esses schemas não são expostos e ninguém lê essas tabelas direto.

## Fases 2 a 5. Contas, fotos, social e tempo real

FEITO, contra o Supabase local. Evidência: `npm run e2e:real`, que abre o app com contas reais e roda na CI.

As quatro fases saíram num PR só. As telas dependem umas das outras (a foto do post precisa da conta, o aviso precisa do tempo real) e separar deixaria botões mortos no meio do caminho.

- **Conta:** cadastro com confirmação por e-mail (o link abre em outro aparelho e vale uma vez), recuperar e trocar senha, sair de todos os aparelhos, 18 anos com bloqueio de nova tentativa, exportar os dados e excluir a conta.
- **Demonstração e conta real:** as mesmas telas; a sessão escolhe o serviço. Trocar de conta limpa o cache, as fotos e a cópia do aparelho.
- **Fotos:** redimensionadas, sem localização nem dados da câmera, com progresso e nova tentativa. Posts e stories ficam em área privada, abertos por link de 1 hora; o teste confirma que sem o link o arquivo não abre.
- **Imagem de verdade** para o cartão do atleta e "Seu ano no ZELLA".
- **Social:** conexão, feed por páginas, kudos, comentários, stories, comunidades com pedidos de entrada e moderadores, eventos, desafios, posts salvos, preferências que acompanham a conta.
- **Tempo real:** mensagem, "digitando", lida, reações e pedidos, num canal privado por pessoa. Quem escreve sem ser conexão cai em pedido, que se aceita ou recusa.
- **Check-in:** QR e código que mudam sozinhos na tela de quem organiza. Código errado não entra.
- **Denunciar e bloquear** no perfil, post, treino, comentário, story, mensagem, comunidade e evento.
- **Sem internet:** abre com o último conteúdo e avisa. Mensagens, saúde e códigos nunca ficam nessa cópia. O que foi apagado ou fechado some assim que o servidor responde.
- **Textos:** `tests/unit/copy-real.test.ts` lista, um por um, os textos que só a demonstração pode dizer.

### Ainda não testado aqui

- GPS, câmera do QR e salvar na galeria em celular de verdade: precisam do app instalado (Marco C).
- Eventos criados no app não têm coordenada, então o check-in deles confere só o código.

## Fase 6. Moderação, privacidade e operação

FEITO contra o Supabase local. Evidência: `npm run db:test` (910 testes) e `tests/real/moderation.spec.ts`.

- **Painel da equipe** (`/admin`): fila por gravidade, tirar do ar, avisar, suspender, contestações, histórico e notícias. Só abre com segundo fator, e quem recusa é o servidor. Quem recebeu a decisão vê o motivo e contesta uma vez.
- **Bloqueio em todas as superfícies**, pela API: `95_privacy` abre 24 leituras como cada um dos dois, depois de provar que antes do bloqueio eles se encontravam.
- **Baixar meus dados:** o teste compara cada tabela da cópia com o banco, linha a linha, e falha se uma tabela nova com pessoa ficar de fora. Incluiu 10 tabelas que faltavam.
- **Idade:** um só lugar decide (`app.age_ok`). Trocar o método não mexe nas telas nem nas outras regras.
- **Falhas do app** chegam à equipe só com o tipo, o lugar no código e a tela: nunca o texto nem de quem foi. Página de saúde, pergunta de hora em hora pela CI e aviso no app.
- **Cópia do banco:** `scripts/restore-test.sh` copia, abre em outro banco e compara 101 tabelas. Roda na CI.
- **Site:** cabeçalhos de segurança (CSP, HSTS e outros), cache longo e rotas. Os testes com conta real passaram com o site servido pelo simulador do Cloudflare, com esses cabeçalhos.
- `docs/privacidade.md` e `docs/operacao.md`.

- **Revisão de segurança:** 11 achados, todos corrigidos. Os mais sérios: a foto de um treino denunciado não chegava à equipe, o autor podia apagar a prova, uma suspensão curta encurtava a definitiva e batimentos apareciam para outras pessoas.

No ar desde 26/12/2026: https://zella.usezella.workers.dev (todos os arquivos conferidos byte a byte). A primeira publicação mostrou um defeito que o simulador não mostra: nomes com `@`, `+` ou `[` entravam num redirecionamento sem fim. `scripts/build-web.ts` agora dá nomes simples.

Produção (Supabase em São Paulo): 18 migrações aplicadas a partir do commit da `main`, com conferência do conteúdo, e as 10 funções publicadas. A página de saúde responde tudo certo. O site ainda não está no ar.

## Fase 7. Pagamentos

FEITO em teste local, com as funções de verdade e um Stripe de mentira que assina os avisos. Evidência: `tests/real/money.spec.ts` (9 cenários pela API) e `tests/real/pay.spec.ts` (as telas). Regras e decisões em `docs/pagamentos.md`.

- 50 pessoas ao mesmo tempo e 1 vaga: 1 inscrição. O mesmo aviso três vezes: 1 efeito. Aviso sem assinatura ou mentiroso: nenhum.
- Cancelar, falhar, devolver e contestar mudam o acesso certo, no Pro e nos eventos.
- Quem organiza se cadastra no Stripe pela tela "Receber por eventos". Sem aprovação, o servidor não deixa criar evento pago.
- Excluir a conta encerra a assinatura e devolve o que ainda pode ser devolvido.

PRONTO, AGUARDANDO (`BLOQUEIOS.md`): as chaves de teste, para pagar com o cartão de teste na página do próprio Stripe; e as lojas, para o Pro no celular.

No Stripe de teste foram criados o produto "ZELLA Pro" e os preços de R$ 29,90 e R$ 299, e conferidas as duas páginas de pagamento.

**Revisão de pagamentos:** 19 achados. Corrigidos 18, com 7 testes novos. Os três mais sérios: o repasse não voltava se o Stripe recusasse na primeira vez, evento removido pela moderação pagava quem organizou, e uma falha na devolução travava a exclusão da conta. Fica aberto um caso raro: tentar pagar por dois endereços do site ao mesmo tempo depois de um erro (a pessoa vê "tente de novo" até a reserva acabar).

## Fase 8. Coach com IA

FEITO em teste local, com a função de verdade e uma IA de mentira. Evidência: `tests/unit/coach-server.test.ts` (298 frases de perigo, 129 inofensivas), `supabase/tests/85_coach.test.sql` e `tests/real/coach.spec.ts`.

- **Emergência:** todas as 298 frases de perigo da lista recebem a resposta fixa, sem chamar o modelo, para qualquer pessoa e até sem internet. Nenhuma lista cobre tudo o que alguém pode escrever. Por isso há uma segunda rede: o modelo também levanta a mão, e aí sai o texto fixo, nunca o dele. Essa segunda rede só se mede com a chave (`npm run coach:eval`).
- **Regras do plano:** 500 pedidos sorteados, nenhum que passou quebrou dia feito ou travado, descanso, dias fortes seguidos ou carga.
- **Privacidade:** só com autorização, que se desliga em Privacidade e apaga a conversa. O teste lê o que saiu do servidor e confirma que não há nome, e-mail, bairro nem número da conta.
- **Limites:** 6 por minuto, 60 por dia, US$ 0,50 por pessoa e US$ 20 no total por mês. Passou disso, as regras respondem.
- **Comparar atletas** agora usa médias do servidor, só para Pro, com 20 pessoas ou mais no grupo, arredondadas, e só com o que cada uma mostra a todos.

**Revisão de segurança:** 2 achados críticos, 6 importantes e 8 médios, todos corrigidos. Os críticos: 93 de 158 frases de perigo escritas pela revisão passavam pela lista, e um alerta do próprio modelo era ignorado. Também: 10% de carga somava a cada mudança aplicada, dor contada na mensagem anterior era esquecida, e a média de atletas podia revelar treinos privados.

PRONTO, AGUARDANDO (`BLOQUEIOS.md`): a chave da Anthropic, para avaliar o modelo de verdade e **medir** o custo por conversa; e a revisão do educador físico e do médico.

## Fase 9. Celular: avisos, GPS e relógios

| Parte                                                                             | Estado                                                  | Evidência                                                                                |
| --------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Avisos: fila no servidor, silêncio, bloqueio, horário da noite, aparelho que some | FEITO no servidor, com um serviço de mentira            | `supabase/tests/97_push.test.sql`, `tests/real/push.spec.ts`                             |
| Aviso chegando num celular                                                        | PRONTO, AGUARDANDO conta Expo                           | `BLOQUEIOS.md`                                                                           |
| GPS com a tela apagada, pausa, subida, pontos ruins fora                          | PRONTO, AGUARDANDO um celular                           | Conta testada em `tests/unit/track.test.ts`                                              |
| Whoop e Oura                                                                      | FEITO com fabricantes de mentira; AGUARDANDO credencial | `tests/real/health.spec.ts`, `supabase/tests/98_health.test.sql`                         |
| Apple Saúde e Health Connect                                                      | PRONTO, AGUARDANDO um celular                           | Conta testada em `tests/unit/health.test.ts`; permissões conferidas nos projetos nativos |
| Garmin                                                                            | FORA DO CÓDIGO: depende de aprovação                    | "Em breve" no app                                                                        |

- A tela apagada não mostra mensagem nem dado de saúde, a não ser que a pessoa escolha.
- O que o relógio não mede aparece vazio. A recuperação calculada aqui se chama estimativa e só aparece depois de 7 noites.
- O app do iPhone e o do Android compilam o código (`expo export`) e os projetos nativos são gerados sem erro. **Nenhum dos dois rodou num aparelho.**
- O Android deixou de pedir acesso à galeria inteira, a músicas e a "desenhar sobre outros apps".

**Revisão do celular:** 13 achados, todos corrigidos. Os mais sérios: o registro dos avisos podia entrar num laço sem fim, e o GPS parava ao fechar a tela no Android.

**Revisão de segurança e banco:** 11 achados, 1 crítico, todos corrigidos. O crítico: desconectar o relógio no meio de uma busca deixava dados de saúde para trás. Também: retirar a autorização pela API não apagava nada, uma chave estragada parava a busca de todos, e um aviso atrasado podia tocar à noite. Testes novos em `97_push.test.sql`, `98_health.test.sql` e `health.spec.ts`. Um ponto só se confirma com o Whoop de verdade: se devolver a chave antiga derruba a conexão nova feita logo em seguida.

## Fase 10. Lojas

PRONTO, AGUARDANDO as contas e a sua autorização para enviar.

- `docs/lojas.md`: textos, respostas de privacidade conferidas com o código, classificação, notas para o revisor e a lista da Apple para conteúdo de usuários.
- Páginas públicas `/legal/terms`, `/legal/privacy` e `/legal/delete`, que as lojas exigem.
- `npm run store:shots` gera as capturas, sem rosto reconhecível, e a imagem de destaque do Google.
- Marcas: o símbolo só aparece quando dá para conectar. Strava saiu das contas reais.
- Fotos: 9 com pessoa reconhecível, marcadas. 69 sem autoria confirmada, listadas em `BLOQUEIOS.md`. Nenhum crédito inventado.
- Falta: o e-mail de suporte.

## Provas finais (seção 6), no computador

| Passo                                                | Evidência                                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------------ |
| 1. Cadastro, e-mail, boas-vindas                     | `auth.spec.ts`, `proof.spec.ts`                                          |
| 2. Foto, reação, comentário e aviso sem recarregar   | `proof.spec.ts`                                                          |
| 3. Conversa; Carla tenta ler pela API e não consegue | `proof.spec.ts`                                                          |
| 4. Comunidade, evento, check-in que conta uma vez    | `social.spec.ts`, `proof.spec.ts` (5 pedidos juntos, 1 efeito)           |
| 5. Denúncia, remoção, aviso, contestação             | `moderation.spec.ts`                                                     |
| 6. Bloqueio: somem em perfil, busca, feed, conversas | `proof.spec.ts`                                                          |
| 7. Senha nova em outro aparelho, tudo lá             | `proof.spec.ts`                                                          |
| 8. Baixar dados e excluir; perfil e fotos somem      | `proof.spec.ts`                                                          |
| 9. Pro, Coach, inscrição e devolução                 | `pay.spec.ts`, `money.spec.ts`, `coach.spec.ts`, com serviços de mentira |
| 10. Demonstração igual e sem chamar o servidor       | `tests/e2e/`, `proof.spec.ts` (nenhum pedido ao servidor)                |

**Repetido no link publicado em 26/12/2026:** 10 testes passaram com três contas, apagadas no fim. O check-in foi pulado, porque precisa do relógio do banco; ele passa no banco local.

**Velocidade** (`npm run db:perf`: 10 mil pessoas, 100 mil posts, 200 mil conexões, num banco separado que é apagado no fim). Limite: 300 ms em 95% dos pedidos.

| Tela              | 95% em até |
| ----------------- | ---------- |
| Feed              | 225 ms     |
| Comunidades       | 207 ms     |
| Ranking da cidade | 170 ms     |
| Busca             | 132 ms     |
| Eventos           | 104 ms     |

É o tempo do banco neste computador, sem a internet no meio.

**Segurança:** troca de identificador, campo proibido, arquivo disfarçado de foto, texto com HTML e link malicioso têm teste (`40_attacks`, `70_storage`, `proof.spec.ts`). Nenhum segredo nos arquivos do site. `npm audit`: 8 alertas (2 altos), todos trazidos pelo Expo e pelo `react-native-svg`. Os 2 altos (`css-select`, `domutils`) só leem CSS dentro de desenhos, e o app não abre desenho de ninguém. `npm audit fix --force` voltaria o Expo seis versões, então não foi usado.
