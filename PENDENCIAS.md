# Pendências

Situação em 26/12/2026. **FEITO**: real e testado. **AGUARDANDO**: pronto, falta algo de fora; o passo está em [BLOQUEIOS.md](BLOQUEIOS.md). A evidência de cada fase está em [PROGRESS-BACKEND.md](PROGRESS-BACKEND.md).

"Testado" aqui quer dizer contra um Supabase de verdade no computador e na CI. **O site está no ar e o cadastro por e-mail funciona com contas reais. O app não rodou num celular.**

| Item                                                        | Situação   | Evidência ou o que falta                                                                                                                                                |
| ----------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conta por e-mail, confirmar, recuperar senha, sair de todos | FEITO      | `tests/real/auth.spec.ts`. Funciona no site publicado, com e-mail de verdade, desde 26/12/2026                                                                          |
| Entrar com Apple e Google                                   | AGUARDANDO | Credenciais. O botão não aparece em conta real até lá                                                                                                                   |
| Excluir a conta e baixar os dados                           | FEITO      | `auth.spec.ts`, `proof.spec.ts`                                                                                                                                         |
| Pessoas, posts, comentários, eventos, comunidades, desafios | FEITO      | `social.spec.ts`, `supabase/tests/`                                                                                                                                     |
| Mensagens e avisos em tempo real                            | FEITO      | `social.spec.ts`, `proof.spec.ts`                                                                                                                                       |
| Check-in com código e posição, conferido no servidor        | FEITO      | `20_actions.test.sql`, `social.spec.ts`                                                                                                                                 |
| Fotos da galeria e da câmera, em depósito fechado           | FEITO      | `social.spec.ts`, `70_storage.test.sql`. Câmera do celular: falta um aparelho                                                                                           |
| Vídeo                                                       | Não existe | O app só aceita foto                                                                                                                                                    |
| Imagem de "Compartilhar" (cartão do atleta, ano, treino)    | FEITO      | Imagem gerada no aparelho. No celular, falta um aparelho                                                                                                                |
| Avisos no celular                                           | AGUARDANDO | Conta Expo. Servidor e fila testados com serviço de mentira                                                                                                             |
| ZELLA Pro e eventos pagos no site                           | AGUARDANDO | Chaves de teste do Stripe. Testados com Stripe de mentira                                                                                                               |
| Pro no iPhone e no Android                                  | AGUARDANDO | Contas das lojas e RevenueCat. Falta também a tela de compra (`PENDENTE(backend)` em `pro.ts`)                                                                          |
| GPS com a tela apagada                                      | AGUARDANDO | Um celular                                                                                                                                                              |
| Apple Saúde e Health Connect                                | AGUARDANDO | Um celular                                                                                                                                                              |
| Whoop e Oura                                                | AGUARDANDO | Credenciais. Testados com fabricantes de mentira                                                                                                                        |
| Garmin                                                      | AGUARDANDO | Aprovação do programa, que pede empresa. Não há código                                                                                                                  |
| Coach com IA                                                | AGUARDANDO | Chave da Anthropic e revisão profissional. Sem ela, responde pelas regras e avisa                                                                                       |
| Denunciar, bloquear, fila da equipe, contestação            | FEITO      | `moderation.spec.ts`, `80_moderation.test.sql`. Falta dizer quem é a equipe                                                                                             |
| Termos, política e prazos                                   | AGUARDANDO | Advogado. A minuta está no app                                                                                                                                          |
| Idade mínima de 18 anos                                     | FEITO      | Conferida no servidor pela data digitada. O método que a lei pede falta escolher                                                                                        |
| Autoria das fotos                                           | AGUARDANDO | 69 de 85 sem nome confirmado: lista em `BLOQUEIOS.md`                                                                                                                   |
| Pessoas reconhecíveis nas fotos                             | FEITO      | 9 marcadas no manifesto e em [CREDITS.md](CREDITS.md): fora de anúncio e das lojas                                                                                      |
| Mais fotos de beach tennis e futevôlei                      | AGUARDANDO | Os sites de foto não abriram deste ambiente                                                                                                                             |
| Marcas                                                      | FEITO      | O símbolo só aparece quando dá para conectar. Strava saiu das contas reais                                                                                              |
| Site no ar                                                  | FEITO      | https://zellasports.com (e https://zella.usezella.workers.dev). Roteiro no site publicado: 10 testes passaram; o check-in foi pulado porque precisa do relógio do banco |
| Lojas                                                       | AGUARDANDO | Textos, respostas e imagens em `docs/lojas.md`. Contas e autorização para enviar                                                                                        |

## Pontas pequenas, conhecidas

- Evento criado no app não tem ponto no mapa: o check-in dele usa só o código, sem conferir a distância.
- Links do site abrem no navegador, não direto no app, até existir o endereço definitivo e as contas das lojas.
- Depois de registrar um treino, o app anuncia o XP previsto. Se o limite do dia já foi atingido, o servidor credita menos, e a tela de XP mostra o valor certo.
