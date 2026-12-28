# Manual de crise

Para abrir com pressa. Comandos SQL vão em Supabase › SQL Editor. **Antes de mexer, tire prints e anote a hora.**

## Botões de emergência

| Quero | Como |
| --- | --- |
| Tirar uma pessoa do ar | Moderação › Suspender |
| Derrubar as sessões de uma pessoa | `delete from auth.sessions where user_id = (select id from auth.users where email = '…');` Vale na hora |
| Derrubar **todas** as sessões | `delete from auth.sessions;` Todo mundo entra de novo |
| Parar o Coach | `update app.settings set value = jsonb_set(value, '{monthlyUsd}', '0') where key = 'coach';` Ou apagar a chave no painel da Anthropic |
| Parar o Pro | `update app.settings set value = 'false' where key = 'pro_open';` |
| Parar ingressos pagos | `update app.settings set value = 'false' where key = 'paid_events';` |
| Parar cadastros | Authentication › Sign In › desligar _Allow new users to sign up_ |
| Parar uma função | Edge Functions › a função › Delete. Volta com nova publicação |
| Parar tudo | Project Settings › General › Pause project |
| Voltar o site | Cloudflare › Workers › zella › Deployments › Rollback |

## 1. Uma chave vazou

1. Crie a nova no painel do serviço e **apague a antiga ali mesmo**. Apagar do código não resolve.
2. Cadastre a nova em Supabase › Edge Functions › Secrets.
3. Veja no serviço o que foi feito com a antiga (Stripe › Logs, Anthropic › Usage).
4. Se foi a chave secreta do Supabase, trate como **vazamento de dados** (item 3).
5. Descubra por onde saiu e escreva o teste que pegaria.

## 2. Conta da equipe invadida

1. Derrube as sessões da pessoa (tabela acima).
2. Tire da equipe: `delete from app.staff where user_id = …;`
3. Veja o que foi feito: `select * from public.audit_log where actor_id = … order by id desc;`
4. Veja quem entrou e de onde: `select * from app.access_log where person = … order by id desc;`
5. Desfaça o que for preciso. A pessoa troca a senha, refaz o segundo fator e só então volta.
6. Se foi o e-mail do fundador ou o painel do Supabase: troque a senha do e-mail primeiro, feche todas as sessões, confira membros e tokens em Supabase, GitHub, Cloudflare e Stripe, e troque **todas** as chaves.

## 3. Vazamento de dados

O prazo é curto: **3 dias úteis** para avisar a ANPD e as pessoas, contados de quando se soube. Siga [lgpd/07-plano-de-incidentes.md](lgpd/07-plano-de-incidentes.md).

1. Pare o dano: suspenda, desligue a função ou pause o projeto.
2. Guarde provas: exporte os registros (Supabase › Logs) antes que vençam; no plano grátis ficam só 1 dia.
3. Descubra: quais dados, de quantas pessoas, desde quando.
4. Ligue para o advogado no mesmo dia.
5. Conserte, teste, publique.

## 4. Fraude no ranking

1. Os pontos da pessoa: `select * from public.xp_entries where user_id = … order by created_at desc;`
2. Treinos fora do normal: `select id, sport, duration_sec, distance_km, source, created_at from public.activities where user_id = …;`
3. Anule o treino falso: `select app.annul_workout('número do treino');`. Os pontos, recordes e medalhas dele saem junto, a pessoa é avisada e o histórico guarda o que era. **Tirar o post do ar não tira os pontos.**
4. Muitas contas iguais: compare as horas de criação em `auth.users` e os endereços em `app.access_log`.
5. Suspenda com o motivo. A pessoa pode contestar.

## Avisos que o ZELLA manda sozinho para quem é admin

Alguém entrou na equipe · as regras do banco mudaram · muita gente baixou dados, apagou conta, trocou senha ou desligou o segundo fator na última hora · muitas senhas erradas ao baixar dados · Coach passou de 80% do limite · 50 falhas do app no dia · denúncia esperando há 12 horas.

**O que ainda não avisa sozinho:** muitos erros de login e muitos acessos negados. Esses registros ficam só no Supabase, e mandar alerta de lá pede plano pago. Até lá: olhar Logs › Auth uma vez por semana.

## Voltar uma cópia do banco

Passos em [docs/operacao.md](../docs/operacao.md). Ensaio em 28/12/2026, no computador: 111 tabelas, tudo igual, cópia em menos de 1 segundo e volta em cerca de 7 (banco pequeno). **Com a cópia do Supabase ainda não foi testado: o plano grátis não tem cópia.**
