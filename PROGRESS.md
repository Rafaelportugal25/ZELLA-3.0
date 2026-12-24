# Progresso do ZELLA 3.0

Decisões herdadas do 2.0: [PROGRESS-2.0.md](PROGRESS-2.0.md).

## Fase 1. Base 3.0, GitHub e preview

**Pronto:** repositório a partir do 2.0 (@8dec1d8), CI, agentes revisores, `CLAUDE.md`, build de publicação com marca do commit, `vercel.json` e workflow do GitHub Pages.

**Verificado:** estado inicial do 2.0: lint e 317 testes de unidade verdes; typecheck com 1 erro (`PostBody.tsx`), corrigido aqui.

## Decisões

- **Push direto na `main`, sem PR por fase**, a pedido do Rafael. Um commit por fase.
- **Referências de design fora do git** (`design-refs/`, `design-refs-v3/`): são imagens de terceiros e o repositório é público.
- **Link público pelo GitHub Pages**, já que a Vercel depende de login no navegador. O `vercel.json` está pronto para quando ela for ligada.
