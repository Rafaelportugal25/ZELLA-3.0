# 3. Criptografia e chaves

Criptografia segura o dado quando outra proteção falha. Ela não substitui login nem regra de acesso: quem entra com a conta certa recebe o dado aberto.

## Resumo honesto

| Dado | Hoje | Um ladrão com a cópia do banco lê? |
| --- | --- | --- |
| Senha | Hash bcrypt com sal, feito pelo Supabase Auth ([documentação](https://supabase.com/docs/guides/auth/password-security)) | Não |
| Chaves do Whoop e do Oura | Cifradas por nós, AES-256-GCM, chave fora do banco | **Não. Provado** |
| Sono, HRV, batimentos | Só o disco do Supabase é cifrado | **Sim** |
| Rota bruta do GPS | Só o disco | **Sim** |
| Conversa com o Coach, mensagens | Só o disco | **Sim** |
| Arquivo "Baixar meus dados" | Não fica guardado em lugar nenhum | Não existe cópia |
| Lesões e questionário de saúde | O app não pergunta nem guarda isso | Não existe |

As linhas com "Sim" precisam de uma chave mestra em cofre (KMS), que custa dinheiro e mexe em dado que já existe. As duas coisas dependem da sua aprovação. **Por isso o item do checklist fica desmarcado.**

## Em trânsito

- Site: TLS 1.2 no mínimo, 1.3 preferido, HSTS. Conferido no domínio em 27/12/2026.
- Supabase: HTTPS obrigatório na API. **Falta você ligar** _Enforce SSL_ para a conexão direta ao banco (Project Settings › Database).

## O que já está cifrado, e como

Arquivo: `supabase/functions/_shared/vault.ts`. Biblioteca: Web Crypto, a do próprio ambiente. Nenhum algoritmo nosso.

1. Cada valor ganha uma chave aleatória só dele.
2. O valor é fechado com essa chave (AES-256-GCM, número aleatório novo a cada vez).
3. A chave é fechada com a chave mestra `HEALTH_TOKEN_KEY`, que fica nos Secrets do Supabase, fora do banco.
4. Vai junto, conferido na abertura: de quem é, de qual tabela, qual campo, versão do formato e identificador da chave mestra.

**Diferença para o que a missão pedia:** a missão pede uma chave por usuário e um KMS com HSM. Aqui é uma chave por valor (mais separado ainda) e a mestra fica num cofre de software. É bom contra cópia do banco. Não protege se alguém entrar no painel do Supabase.

### Provado (testes em `tests/unit/vault.test.ts` e `tests/real/health.spec.ts`)

| Ataque | Resultado |
| --- | --- |
| Ler a chave do relógio direto do banco | Só bytes sem sentido |
| Copiar o cifrado de A para B, ou para outro campo ou tabela | Não abre |
| Mudar qualquer byte, um por um; cortar; esvaziar | Não abre |
| Usar formato antigo ou chave mestra desconhecida | Não abre |
| Motivo do erro | Sempre a mesma resposta: "fechado" |
| Trocar a chave mestra com a antiga ainda cadastrada | Abre, e grava de novo com a nova |
| Retirar a antiga depois | O que já foi regravado segue abrindo |
| Chave mestra com tamanho errado | Recusa e avisa a equipe, sem gravar aberto |

## Proposta: cofre com HSM

| Item | Proposta |
| --- | --- |
| Serviço | AWS KMS, região São Paulo, chave que não pode ser exportada |
| Hardware | [AWS diz](https://docs.aws.amazon.com/kms/latest/developerguide/data-protection.html) usar HSM validado em FIPS 140-3 nível 3 em todas as regiões, menos China. O [certificado 4884 do NIST](https://csrc.nist.gov/projects/cryptographic-module-validation-program/certificate/4884) aparecia com fim em 17/11/2026: **conferir se foi renovado antes de contratar** |
| Preço | [US$ 1 por chave por mês](https://aws.amazon.com/kms/pricing/), mais US$ 0,03 a cada 10 mil pedidos, com 20 mil grátis. Preço exato de São Paulo não confirmado |
| Estimativa | 100 pessoas: US$ 1. Mil: US$ 1 a 2. Dez mil: US$ 3 a 6 por mês |
| Como | Uma chave por pessoa, fechada pelo KMS e guardada no banco. A função do servidor abre a chave e só então o dado |
| O que cifrar, na ordem | 1. rota bruta; 2. sono, HRV, batimentos; 3. conversa com o Coach; 4. mensagens |
| Acesso | Só uma função do servidor, com permissão de abrir e nada mais. Registro de cada uso (CloudTrail) e alerta de volume fora do normal |
| Conta apagada | A chave da pessoa é destruída junto. Nas cópias de segurança a chave fechada ainda existe até a cópia vencer (7 dias no plano Pro): esse prazo precisa estar na política |

**O que deixa de funcionar direto no banco depois de cifrar:**

- Sono e HRV: a média das últimas 7 noites hoje é feita em SQL. Passa para a função do servidor.
- Rota: esconder a casa hoje é feito em SQL, no salvamento. Passa para a função, **antes** de cifrar. Mudar a região escondida de treinos antigos exige abrir e refazer cada rota.
- Mensagens e Coach: não dá para buscar por palavra (o app não faz isso hoje). A denúncia continua, porque o servidor consegue abrir.
- Ranking, pontos e distância não mudam: usam só duração e quilômetros.

**Migração, com volta:** cópia de segurança testada; coluna nova ao lado da antiga; gravar nas duas; conferir uma a uma; ler da nova; esperar 30 dias; apagar a antiga. Até o último passo, voltar atrás é só ler da antiga.

**Não usar:** `pgsodium` e Transparent Column Encryption, que o Supabase não recomenda para código novo.

## Mensagens de ponta a ponta: decisão proposta

**Recomendação: não lançar agora. Cifrar no servidor com o cofre e deixar a ponta a ponta para o app de celular.** Motivos:

| Ponto | O que aconteceria hoje |
| --- | --- |
| Trocar de celular | Sem um código de recuperação guardado pela pessoa, as conversas se perdem |
| Vários aparelhos | Exige MLS (RFC 9420) ou Signal. As bibliotecas para React Native e navegador ainda são novas ou têm licença que obriga a abrir o código do app |
| Conferir com quem se fala | Precisa de tela para comparar códigos. Quase ninguém usa |
| Avisos | O texto da mensagem não pode ir no aviso. O app já funciona assim por padrão |
| Denúncia | Quem denuncia teria de enviar as mensagens abertas, com prova de que são verdadeiras |
| Moderação e ECA Digital | A equipe não veria nada sem denúncia. É preciso o advogado avaliar |
| No site | O próprio servidor entrega o código. Quem invadir o servidor troca o código e lê tudo. A garantia seria menor do que parece |

O app **não diz** em nenhum lugar que as mensagens são de ponta a ponta. Conferido nos textos em 28/12/2026. O que o Coach e o ranking usam nunca poderá ser: o servidor precisa ler.

**Situação: proposta registrada, esperando a sua confirmação.**

## Proteção por hardware

| Onde | Situação |
| --- | --- |
| Chave mestra em HSM | Não feito. Depende de aprovação e conta na AWS |
| Passkeys para os usuários | O [Supabase já tem](https://supabase.com/docs/guides/auth/passkeys), mas marca como **experimental**, que pode mudar sem aviso. Esperar ficar estável. Hoje: segundo fator por aplicativo, para todos |
| Contas do fundador | **Falta você:** duas chaves físicas FIDO2 (uma de reserva) em GitHub, Cloudflare, Stripe, e-mail, Hostinger e Supabase, se aceitar. Costumam custar de R$ 200 a R$ 500 cada, valor de memória: conferir na loja. Até lá, segundo fator por aplicativo, nunca SMS |
| Computador do fundador | **Falta você:** FileVault ou BitLocker ligado, bloqueio automático, atualizações em dia |
| iPhone: Keychain; Android: Keystore | No código (`expo-secure-store`). Não testado em aparelho |
| App Attest e Play Integrity | Requisito futuro. **Não implementado** |

## Vida de cada chave

| Chave | Quem acessa | Troca normal | Se vazar | Se perder |
| --- | --- | --- | --- | --- |
| `HEALTH_TOKEN_KEY` | Funções do Supabase | Uma vez por ano: gerar, pôr a atual em `HEALTH_TOKEN_KEY_OLD`, a nova no lugar, esperar 30 dias, tirar a antiga | Mesmo caminho, no mesmo dia | Quem usa relógio conecta de novo. Nada mais se perde |
| Chave secreta do Supabase | Funções | Uma vez por ano | Trocar no painel na hora | Gerar outra |
| Stripe, Anthropic, Whoop, Oura, Resend | Funções | Uma vez por ano | Apagar no painel do serviço primeiro | Gerar outra |
| Mestra no KMS (futura) | Só a função que abre | Automática, anual | Desligar a chave: tudo fica fechado até resolver | **Os dados se perdem para sempre.** Ligar o prazo de espera de 30 dias contra exclusão |

Chaves de teste e de produção são diferentes. As de teste nascem no computador e não abrem nada de verdade.
