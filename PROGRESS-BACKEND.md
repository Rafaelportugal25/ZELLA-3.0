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
