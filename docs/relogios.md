# Relógios e saúde

| Fonte          | Como entra                                                   | Situação                                                                     |
| -------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Apple Saúde    | O app lê no iPhone, com a permissão do sistema               | Código pronto. Falta testar num iPhone                                       |
| Health Connect | O app lê no Android, com a permissão do sistema              | Código pronto. Falta testar num Android e a declaração na Play Store         |
| Whoop, Oura    | O servidor busca a cada 2 horas, com a autorização da pessoa | Pronto e testado com fabricantes de mentira. Falta a credencial              |
| Garmin         | Programa de desenvolvedores, com aprovação                   | "Em breve" no app. Nunca por API não oficial nem com a senha da pessoa       |
| Strava         | Desligado (`FEATURE_STRAVA_IMPORT`)                          | Os termos deles não deixam usar os dados com IA nem mostrar a outras pessoas |

No navegador, Apple Saúde e Health Connect dizem "Só no app do celular".

## O que é lido

Sono, HRV, frequência de repouso e, do Whoop e do Oura, a recuperação, a qualidade do sono e o esforço que eles calculam. Do celular, também os treinos dos últimos 14 dias, para a pessoa **escolher** importar. Nada é escrito nos aplicativos de saúde.

## Regras

- **O que o relógio não mede fica vazio.** O app nunca inventa número.
- **Estimativa do ZELLA:** Apple Saúde e Health Connect não têm nota de recuperação. O servidor calcula uma, com nome de estimativa, comparando a noite com a média da própria pessoa: precisa de 7 noites nos 30 dias anteriores. É uma conta simples, sem validação médica, e está na revisão profissional pendente.
- **Duas fontes no mesmo dia:** vale a de cima na ordem Whoop, Oura, Garmin, Apple Saúde, Health Connect. O HRV vem sempre de uma só, porque cada marca mede de um jeito.
- **Treino repetido:** o que se cruza no tempo com um treino que já está no perfil não aparece para importar.
- **Desconectar** apaga na hora tudo que veio daquele relógio e devolve a chave ao fabricante.
- **Chave recusada:** o app mostra "A conexão caiu. Conecte de novo."

## Ligar Whoop e Oura

1. Criar a chave que tranca as credenciais no banco. No terminal: `openssl rand -base64 32`, e cadastrar o resultado como `HEALTH_TOKEN_KEY` em Supabase › Edge Functions › Secrets. **Guarde uma cópia num cofre de senhas**: sem ela, todo mundo precisa conectar de novo. Para trocar sem incomodar ninguém, veja `docs/operacao.md`.
2. Whoop: developer.whoop.com › criar o app. Oura: cloud.ouraring.com › OAuth Applications. Nos dois, endereço de volta `https://mceerkbujgfzekengnjx.supabase.co/functions/v1/wearables`. Permissões: Whoop `offline read:recovery read:sleep read:cycles`; Oura `daily`.
3. Cadastrar `WHOOP_CLIENT_SECRET` e `OURA_CLIENT_SECRET` no Secrets Store (`docs/operacao.md`, "Chaves") e `WHOOP_CLIENT_ID` e `OURA_CLIENT_ID`, que não são segredo, nos Secrets do Supabase.
4. No GitHub › Variables, `WEARABLES` = `whoop,oura`, e publicar de novo. Sem isso o app mostra "Em breve".
5. Conectar uma conta de verdade e conferir os números com o app do fabricante. **Os endereços das APIs foram conferidos em bibliotecas publicadas, não na documentação oficial, que não abria daqui.** Este passo é o que prova.

Os dois limitam a cerca de 10 pessoas até aprovarem o app.
