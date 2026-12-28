# Relatório final de segurança

28/12/2026 · publicado em zellasports.com no mesmo dia, com a autorização do fundador.

## 1. Resumo para o fundador

Atacamos o ZELLA como atacaria um perseguidor, um golpista, um concorrente e um robô. Tudo numa cópia, com pessoas inventadas.

**O pior que apareceu:** com quatro treinos mostrados, dava para calcular a casa de alguém com erro de 2 metros. E o Coach não reconhecia algumas formas de dizer que a pessoa está passando mal. Os dois foram corrigidos e têm teste que impede de voltar. As correções já estão no ar.

**O que mudou para quem usa:**

- O treino nasce visível só para as conexões e sem o bairro.
- Dá para esconder das rotas a sua casa, o trabalho ou a escola.
- Qualquer pessoa pode ligar a verificação em duas etapas.
- Baixar os próprios dados pede a senha.
- "Sair de todos os aparelhos" vale na hora.
- Senha nova precisa de 12 letras ou mais.

**O que ainda preocupa, do maior para o menor:**

1. A idade é só digitada, e a lei parece pedir mais que isso.
2. Saúde e rotas estão legíveis para quem conseguir uma cópia do banco ou entrar no seu painel.
3. Quem invadir o **seu** e-mail ou os seus painéis leva tudo. Só você resolve, com chave física.
4. O banco tem cópia diária desde o plano Pro (28/12/2026), mas nenhuma foi restaurada ainda, e as fotos não têm cópia.
5. Ninguém de fora testou ainda.

**Veredito: lançar beta fechado**, com adultos convidados. **Não abra ao público com dados reais de saúde** antes de um teste de invasão feito por pessoas independentes. Nenhum app é impossível de invadir; o objetivo é ser difícil, limitar o estrago e perceber rápido.

## 2. Falhas

Tabela completa, com impacto, correção, teste e commit, em [02-ACHADOS.md](02-ACHADOS.md).

| Gravidade | Achadas                                                 | Corrigidas | No ar |
| --------- | ------------------------------------------------------- | ---------- | ----- |
| Crítica   | 0                                                       | –          | –     |
| Alta      | 3 (casa pela rota, emergência no Coach, treino público) | 3          | sim   |
| Média     | 10                                                      | 10         | sim   |
| Baixa     | 2                                                       | 2          | sim   |

O Coach está desligado no ar, então a falha dele não atinge ninguém hoje.

Não testado: app no iPhone e no Android, lojas, Stripe, Whoop, Oura e IA de verdade, muita gente ao mesmo tempo e os seus painéis e contas. No site no ar foi testada só uma parte, com uma conta simulada (ver "Provas"). Os riscos que sobram e que dependem do seu aceite estão no fim de [02](02-ACHADOS.md).

## 3. Provas

| O que rodou                                   | Resultado                                                                                                                                                                                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras do app (Jest)                          | 590 passaram                                                                                                                                                                                                                                                     |
| Banco: papéis, ataques e prazos (pgTAP)       | 1.261 passaram                                                                                                                                                                                                                                                   |
| Site com contas reais, no servidor local      | 68 de 68 passaram                                                                                                                                                                                                                                                |
| Demonstração no navegador                     | 234 passaram; 128 não se aplicam à versão e são puladas de propósito                                                                                                                                                                                             |
| Cópia do banco aberta em outro banco          | 112 tabelas iguais, cerca de 8 segundos                                                                                                                                                                                                                          |
| Segredos em todo o histórico                  | Nenhum. Os alertas eram valores inventados de teste                                                                                                                                                                                                              |
| `/security-review`                            | Nenhuma falha alta ou média. Só leitura, e feita antes das três últimas correções (A13, A14 e A15)                                                                                                                                                               |
| No ar: banco igual ao testado                 | 477 funções e 153 regras de acesso idênticas; 358 arquivos do site idênticos                                                                                                                                                                                     |
| No ar, com uma conta simulada, apagada no fim | Com a senha e sem o código: tabela, função, relógios e canal ao vivo recusados. Com o código: tabela e canal abrem. Canal de outra pessoa, lista de perfis, treino sem duração e chave antiga depois de "sair de todos": recusados. Baixar os dados pede a senha |

## 4. BLA: não aplicar

Testado o pacote 3.15.0, sem internet, numa cópia do site.

| Pergunta                     | Resposta                                                                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| O pacote é perigoso?         | Nada estranho encontrado. Os arquivos `SECURITY.md` e `docs/cli-and-mcp.md` não vêm no pacote                                            |
| O alerta `lane-independence` | Era palpite sobre código de bibliotecas. Nesta versão não apareceu mais, mas ele só lê os primeiros 400 mil de 2,9 milhões de caracteres |
| Funcionou?                   | Sim, em 64 arquivos                                                                                                                      |
| Tamanho                      | Na cópia testada, **de 1,3 MB para 6,9 MB comprimidos. O limite era crescer 10%**                                                        |

Com mais de 5 vezes o tamanho, o app ficaria lento no 4G. E ele não protegeria nada de importante: pontos, Pro, ranking e regras já estão no servidor. Por isso não testamos 4G nem a CSP com ele.

## 5. Pronto? A lista da missão

- [ ] **Os 15 achados resolvidos ou aceitos.** Faltam: o seu aceite por escrito dos riscos, a senha de 12 no painel, as opções do GitHub e a idade
- [x] Demonstração, "Simular Pro" e `/dev` fora da versão real: `proof.spec`, teste 10
- [x] Travas de emergência do Coach com frases variadas: testes do Coach
- [x] Nenhuma falha crítica ou alta em aberto no código e no ar
- [x] Tabelas com RLS e teste para cada papel: 73 de 73, `10_visibility`
- [x] Visitante e A não leem nem mudam o que é de B: `10_visibility`, `40_attacks`, `93_sweep`
- [x] Nenhum segredo no código, no site ou no histórico. Nenhuma chave exposta foi encontrada, então nada precisou ser trocado
- [ ] **Cópia do banco sem o cofre não revela nada.** Só as chaves dos relógios estão cifradas. Saúde e rotas, não: precisa do KMS
- [ ] **Troca e recuperação de chaves.** A troca da chave dos relógios foi provada. Com o cofre, ainda não existe
- [ ] **Contas de admin com chave física e reserva.** Só você pode fazer
- [ ] **Decisão sobre ponta a ponta.** Proposta escrita ([03](03-CRIPTOGRAFIA-E-CHAVES.md)), falta o seu sim. O app não promete isso em lugar nenhum
- [x] Pro, pontos, ranking e selo não podem ser forjados pelo app: `40_attacks`, `money.spec`
- [x] Baixar e excluir testados do começo ao fim: `proof.spec`, teste 8
- [x] Autorização de saúde separada, registrada e com volta: `95_privacy`, `health.spec`
- [ ] **Menores.** Só 18+, decidido e feito, mas por data digitada
- [ ] **Testes barrando o merge.** Eles rodam na CI, mas a `main` não está protegida: hoje dá para passar por cima
- [ ] **Cópia de segurança restaurada.** Provado no computador; falta com uma cópia feita pelo Supabase (plano Pro desde 28/12/2026)
- [x] Segundo ataque concluído: nenhuma crítica ou alta; duas médias, corrigidas. A correção delas foi testada, mas não passou por outra revisão independente

## 6. O que só você pode fazer

**Hoje (uns 30 minutos)**

1. **Senha de 12:** Supabase › Authentication › Sign In / Providers › Email › _Minimum password length_ = 12. O site novo já está no ar, então pode ligar.
2. **Proteger a `main`:** GitHub › repositório › Settings › Branches › _Add rule_ › `main` › marque _Require status checks_ e escolha `check`, `e2e (1)`, `e2e (2)`, `e2e (3)`, `secrets`, `database` e `real`.
3. **Avisos do GitHub:** Settings › Advanced Security › ligue _Dependabot security updates_ e _Private vulnerability reporting_. Sem o segundo, o endereço do `security.txt` não funciona.
4. **SSL do banco:** Supabase › Project Settings › Database › _Enforce SSL_.
5. **Verificação em duas etapas** em e-mail, GitHub, Supabase, Cloudflare, Hostinger, Stripe e Resend, por aplicativo. Nunca SMS.
6. **Repositório antigo `ZELLA`:** Settings › Danger Zone › _Change visibility_ › privado. Ele mostra o plano de negócio.

**Este mês**

7. Duas chaves físicas FIDO2, uma guardada em outro lugar.
8. Plano Pro do Supabase (a partir de US$ 25 por mês): cópia diária, senhas vazadas barradas e registros por mais tempo.
9. Decidir o cofre KMS (cerca de US$ 1 a 6 por mês).
10. Advogado: os textos de [lgpd/](lgpd/README.md), a idade e quem é o encarregado.

**Antes de abrir para todos**

11. Teste de invasão feito por uma empresa ou pessoa independente.
12. Educador físico e médico revisando o Coach.

## 7. Rotina

| Quando         | O quê                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| Cada mudança   | A CI roda tudo. Não junte com vermelho                                                         |
| Toda semana    | Fila da moderação; Supabase › Logs › Auth (muitos erros de senha?); pedidos do Dependabot      |
| Todo mês       | Supabase › Advisors; quem está na equipe; gasto do Coach; quem tem acesso a cada painel        |
| A cada 3 meses | Abrir uma cópia do banco; ensaiar o [manual de crise](MANUAL-DE-CRISE.md); repetir este ataque |
| Todo ano       | Trocar as chaves; revisar os textos; teste externo                                             |
