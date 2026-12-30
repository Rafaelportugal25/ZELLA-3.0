# Operação: publicar, cuidar e consertar

## Onde está cada coisa

| Parte                | Onde                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| Banco, contas, fotos | Supabase, projeto `mceerkbujgfzekengnjx`, Estados Unidos                                       |
| Site                 | Cloudflare Workers, só arquivos (`wrangler.jsonc`)                                             |
| Chaves de serviços   | Cloudflare Secrets Store, cofre `zella`, lido só pelo Worker `zella-chaves` (`workers/keys/`)  |
| Teste                | Supabase no computador (`npm run db:start`) e na CI, do zero a cada vez. Nunca usa dados reais |
| Demonstração         | GitHub Pages: sem servidor, com pessoas fictícias                                              |

## Preparar a publicação (uma vez)

1. GitHub › Settings › Environments › **New environment** `producao`. Em _Required reviewers_, coloque você: cada publicação espera o seu "aprovar".
2. No mesmo lugar, em **secrets** (ninguém consegue ler depois, nem o Claude):
   - `CLOUDFLARE_API_TOKEN`: Cloudflare › My Profile › API Tokens › _Create Custom Token_, só com `Account › Workers Scripts › Edit` e `Account › Account Secrets Store › Edit`, só na conta do ZELLA. A segunda não mostra os valores, mas pode trocá-los. Com a primeira dá para publicar um Worker que lê todas as chaves: quem tem este token tem todas. Por isso, no mesmo `producao`, em _Deployment branches_, deixe só a `main`.
   - `SUPABASE_ACCESS_TOKEN`: Supabase › Account › Access Tokens.
   - `SUPABASE_DB_PASSWORD`: Supabase › Project Settings › Database. Se não souber, _Reset database password_.
3. GitHub › Settings › Secrets and variables › Actions › **Variables**: `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_PROJECT`, `SUPABASE_PUBLISHABLE_KEY` (a pública), `ZELLA_SITE_URL` (o endereço do site) e, se usar, `TURNSTILE_SITE_KEY`.

**Primeira vez:** as migrações já aplicadas à mão no projeto têm os mesmos números dos arquivos. Confira com `npx supabase migration list` antes.

**Publicar:** GitHub › Actions › Deploy › _Run workflow_ › aprovar. Ordem: banco, Worker das chaves, funções, site, conferência. São duas máquinas: uma monta o site, sem chave nenhuma; a outra tem as chaves e instala só o que está em `scripts/deploy`.

**Voltar atrás:** site em Cloudflare › Workers › zella › Deployments › _Rollback_. O banco não volta: uma migração errada se conserta com outra migração.

## Depois de criar ou trocar o projeto do Supabase

| O quê                  | Onde                                                                                                                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Endereços aceitos      | Authentication › URL Configuration: `Site URL` = o site; `Redirect URLs` = `<site>/auth/callback?flow=*` (um por endereço) e `zella://auth/callback?flow=*`. Sem o final `?flow=*`, só o endereço principal funciona |
| Senha                  | Authentication › Sign In: mínimo **12**, com letra e número, e _Require current password_ ligado                                                                                                                     |
| E-mail                 | Authentication › SMTP, com o domínio do ZELLA. Textos em `supabase/templates/`                                                                                                                                       |
| Funções                | Edge Functions › Secrets: `APP_ORIGINS` = `https://zellasports.com,https://zella.usezella.workers.dev`, o principal primeiro                                                                                         |
| Banco chama as funções | SQL: `insert into app.settings values ('functions_url', '"https://<projeto>.supabase.co/functions/v1"')`                                                                                                             |

## Chaves: onde fica cada uma

| Onde                                 | O quê                                                                                                                                                                                                    | Por quê                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Cloudflare › Secrets Store › `zella` | `ANTHROPIC_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH`, `EXPO_ACCESS_TOKEN`, `WHOOP_CLIENT_SECRET`, `OURA_CLIENT_SECRET`, `KEYS_PASSWORD` | O lugar principal. Ninguém lê depois de salvar, só o Worker           |
| Supabase › Edge Functions › Secrets  | `KEYS_PASSWORD` (a mesma), `HEALTH_TOKEN_KEY`                                                                                                                                                            | A primeira prova ao Worker quem pede; a segunda fecha dados na função |
| Supabase, sozinho                    | Chave secreta do projeto                                                                                                                                                                                 | O próprio Supabase entrega às funções                                 |
| Supabase › Authentication            | Chave do Resend, chave secreta do Turnstile                                                                                                                                                              | Quem usa é o login do Supabase, que não lê a Cloudflare               |
| Banco, `app.secrets`                 | `checkin`, `cron`, `email_hash`                                                                                                                                                                          | Nunca saem do banco                                                   |
| GitHub › Environments › `producao`   | `CLOUDFLARE_API_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`                                                                                                                                  | Só publicam                                                           |

**Pôr um serviço no cofre:**

1. Cloudflare › Secrets Store › _Create secret_: nome igual ao da tabela, _Permission scope_ `Workers`. No terminal: `npx wrangler secrets-store secret create 2b57dd98b0ef4aaf94638ec5ab6a4ef1 --name NOME --scopes workers --remote`, que pede o valor sem mostrar.
2. Uma linha com o nome em `workers/keys/wrangler.jsonc`, e publicar o Worker. Se o segredo não existir, a publicação para ali.
3. Supabase › Edge Functions › Secrets: o nome do serviço em `KEYS_SERVICES`, separado por vírgula (`anthropic`, `stripe`, `revenuecat`, `expo`, `whoop`, `oura`). `KEYS_URL` é o endereço do Worker.
4. Testar o recurso no app. Só então apagar a chave antiga do Supabase.

`KEYS_PASSWORD` precisa ter 32 caracteres ou mais, sem espaço nem acento: `openssl rand -hex 32`. Menor que isso conta como se faltasse.

**Voltar atrás:** tirar o serviço de `KEYS_SERVICES`. Enquanto a chave antiga estiver no Supabase, volta a valer.

## Equipe de moderação

Não existe botão para entrar na equipe, de propósito. No SQL Editor do Supabase:

```sql
insert into app.staff (user_id, role)
select id, 'admin' from auth.users where email = 'pessoa@exemplo.com'; -- ou 'moderator'
```

Depois a pessoa abre **Configurações › Moderação** e cria o segundo fator no celular. `moderator` não decide sobre a equipe. Para tirar: `delete from app.staff where user_id = ...`.

**Rotina:** ver a fila todo dia. Denúncia parada há 12 horas avisa a equipe no app; há 24 horas, a verificação de saúde fica vermelha. O que recebe várias denúncias some até alguém decidir.

### Sinal de abuso infantil ou ameaça grave

Aparece primeiro na fila, como "Prioridade". **Minuta, falta o advogado aprovar.**

1. **Não baixe, não copie, não encaminhe** a imagem, nem para a equipe. Guardar cópia pode ser crime.
2. Tire do ar e suspenda a conta, com o motivo "Conteúdo proibido". O registro fica no histórico.
3. Não apague a conta: a autoridade pode pedir os dados.
4. Avise no mesmo dia: Polícia Federal (denuncia.pf.gov.br) e SaferNet (denuncie.org.br), com link, data e identificador, **sem anexar a imagem**. Risco imediato a alguém: 190. Criança em risco: Disque 100.
5. Alguém falando em se machucar: CVV, 188. Não suspenda só por isso.
6. Anote quem avisou, quando e o número do protocolo.

## Alguém perdeu o aplicativo do segundo fator

A pessoa não consegue entrar, e **é assim que tem que ser**: senão o segundo fator não valeria nada. Só ajude depois de ter certeza de quem é (por exemplo, uma chamada de vídeo com alguém que a conhece; o e-mail sozinho não basta). Depois, no SQL Editor: `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '…');`. Ela entra com a senha e liga de novo.

## Está funcionando?

- `https://<projeto>.supabase.co/functions/v1/health` responde `ok: true` ou diz qual parte parou (`database`, `jobs`, `files`, `functions`, `errors`, `waiting`).
- A CI pergunta de hora em hora (`.github/workflows/health.yml`). Se falhar, o GitHub manda e-mail para o dono do repositório.
- Falhas do app, sem dizer de quem: Moderação › Histórico. 50 no mesmo dia avisam quem é `admin`.

## Cópia de segurança

- **Plano Pro desde 28/12/2026:** o Supabase copia o banco de cada projeto uma vez por dia e guarda 7 dias. Confira em Database › Backups que a de ontem está lá.
- **As fotos não entram nessa cópia**, só a lista delas. Ainda não existe cópia das fotos.
- Apagar um projeto apaga também as cópias dele, e não tem volta.
- Restaurar: Database › Backups › _Restore_.
- Ensaio: `npm run db:start && scripts/restore-test.sh` copia o banco, abre a cópia em outro e compara linha a linha. Roda na CI a cada mudança. Falta repetir com uma cópia feita pelo Supabase.

**Restaurar, passo a passo:** 1. avise que o app vai parar; 2. Database › Backups › escolher a cópia **anterior** ao problema › _Restore_; 3. espere o painel dizer que acabou; 4. abra `/health` e entre com a sua conta; 5. contas criadas e posts feitos depois da cópia se perdem, e pagamentos não: rode a conferência do Stripe (`docs/pagamentos.md`) antes de reabrir.

## Trocar uma chave

Crie a nova, cadastre, teste, e só então apague a antiga.

| Chave                               | Onde trocar                                                                           | O que acontece                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Stripe, Anthropic, Expo, RevenueCat | Painel do serviço, depois Cloudflare › Secrets Store › _Edit_                         | Nada, se a antiga só sair depois                                                                              |
| Aviso do Stripe (`whsec_…`)         | Stripe › Webhooks › _Roll secret_, com 24 h de sobra                                  | Avisos perdidos são buscados pela rotina de hora em hora                                                      |
| Chave secreta do Supabase           | Project Settings › API Keys                                                           | As funções recebem a nova sozinhas; nada no app muda                                                          |
| Senha do banco, tokens do Deploy    | Supabase / Cloudflare, depois GitHub › Environments                                   | Só a publicação usa                                                                                           |
| `KEYS_PASSWORD`                     | Cloudflare › Secrets Store e, logo depois, Supabase › Secrets                         | Entre uma e outra, o Coach responde pelas regras e o Stripe repete os avisos                                  |
| `HEALTH_TOKEN_KEY`                  | Supabase › Secrets                                                                    | Nada: ponha a atual em `HEALTH_TOKEN_KEY_OLD`, a nova em `HEALTH_TOKEN_KEY`, espere 30 dias e apague a antiga |
| `functions.cron` (chave interna)    | `update app.secrets set value = extensions.gen_random_bytes(32) where name = 'cron';` | Nada                                                                                                          |

## Quando algo dá errado

| Sinal                          | O que olhar                                                                                                                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ninguém recebe e-mail          | SMTP ligado? Sem ele só a equipe do projeto recebe                                                                                                              |
| Site abre e nada carrega       | `/health`; Supabase pausado; bloqueio na consola do navegador (CSP em `scripts/build-web.ts`)                                                                   |
| Fotos não abrem                | Bucket `posts` existe? Relógio do aparelho certo? O link vale 1 hora                                                                                            |
| Chave vazou                    | Trocar no painel do serviço **primeiro**, depois procurar onde vazou                                                                                            |
| Projeto novo e rotinas paradas | `cron.job_run_details` sem linhas novas de `push` (uma por minuto): `select cron.alter_job(jobid, active := true) from cron.job;` faz o agendador reler a lista |
| Avisos ou relógios parados     | `/health` em `waiting`; `functions_url` cadastrado?; Edge Functions › Logs                                                                                      |
| Coach só responde pelas regras | Cloudflare › Workers › zella-chaves › Logs: `missing NOME` = falta no cofre; `401` = `KEYS_PASSWORD` diferente nos dois lados                                   |
| Suspeita de invasão            | Trocar chaves, _Sign out all users_, guardar os registros, chamar o advogado: a ANPD tem prazo de 3 dias úteis                                                  |

**Manual completo, com os botões de emergência:** [security/MANUAL-DE-CRISE.md](../security/MANUAL-DE-CRISE.md).

**Incidente, na ordem:** 1. pare o dano (suspender a conta, desligar a função ou pausar o projeto); 2. guarde os registros antes de mexer; 3. anote horário e o que foi visto; 4. conserte e teste no computador; 5. publique pela rotina normal; 6. conte a quem foi afetado e, se vazou dado pessoal, fale com o advogado no mesmo dia; 7. escreva um teste que pegaria o problema.
