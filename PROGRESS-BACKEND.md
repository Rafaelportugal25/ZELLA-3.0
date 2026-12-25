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
