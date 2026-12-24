# Progresso do ZELLA 3.0

Decisões herdadas do 2.0: [PROGRESS-2.0.md](PROGRESS-2.0.md).

## Fase 1. Base 3.0, GitHub e preview

**Pronto:** repositório a partir do 2.0 (@8dec1d8), CI, agentes revisores, `CLAUDE.md`, build de publicação com marca do commit, `vercel.json` e workflow do GitHub Pages.

**Verificado:** estado inicial do 2.0: lint e 317 testes de unidade verdes; typecheck com 1 erro (`PostBody.tsx`), corrigido aqui.

## Fases 2 a 4. Cores, tipografia, componentes, fotos e entrada

**Pronto:** tokens Mono Blue nos dois temas; Inter Tight, Inter, IBM Plex Mono e Instrument Serif; componentes novos (`PhotoHero`, `PhotoCard`, `PhotoShade`, `MetricTile`, `StatRow`, `QuickGrid`, `ListRow`, `SlotPicker`, `BrandMark`); 85 fotos reais com crédito em `CREDITS.md` e na tela "Créditos das fotos"; boas-vindas com 4 cenas, login com rótulo flutuante, onboarding com fotos em preto e branco; Início novo.

## Fases 5 a 9. Telas

**Pronto:** feed com foto 4:5 e números no vidro (o mapa vira o segundo slide), Pulse, treino ao vivo sempre escuro, eventos e lotes, check-in, comunidades, desafio com percentual gigante, plano, recuperação, Coach com missões rápidas e "Antes / Depois", perfil com capa, destaques e recordes em tabela, cartão do atleta, conexões, insights, "Seu ano no ZELLA", Pro, dispositivos e configurações.

## Fase 10. Qualidade e entrega

**Verificado:**

- typecheck, lint, 40 pares de contraste, 321 testes de unidade;
- e2e, 204 testes: todas as rotas, os fluxos e a regra de uma ação principal por tela;
- capturas de todas as telas nos dois temas, olhadas (100 imagens);
- axe (WCAG 2 A e AA) em 41 rotas nos dois temas: resta um aviso, `nested-interactive`, no número animado dentro de dois cartões. O cartão já é lido pelo próprio rótulo.

**Lighthouse da tela de boas-vindas** (celular, build de publicação servido no ambiente de desenvolvimento): Acessibilidade 100, Boas práticas 100, SEO 100, Performance 69 (73 na medição anterior; varia com a carga da máquina). A meta de 85 em Performance não foi atingida. Três maiores melhorias possíveis:

1. dividir o JavaScript: o pacote comum caiu de 5,9 para 2,5 MB, mas ainda pesa na abertura (433 kB sem uso na primeira tela);
2. servir as fotos em mais tamanhos (`srcset`), para o celular baixar só o que mostra;
3. cache longo para `_expo/` e `assets/`, que o GitHub Pages não permite configurar e a Vercel sim.

**Falta:** ligar o GitHub Pages em Settings > Pages (só o dono do repositório consegue) e repetir o Lighthouse no link público. Nada foi testado em iPhone ou Android de verdade.

## Decisões

- **Push direto na `main`, sem PR por fase**, a pedido do Rafael. Fases agrupadas em poucos commits. Por isso não há os 10 PRs da especificação.
- **Referências de design fora do git** (`design-refs/`, `design-refs-v3/`): são imagens de terceiros e o repositório é público.
- **Link público pelo GitHub Pages**, já que a Vercel depende de login no navegador. O `vercel.json` está pronto para quando ela for ligada.
- **`subtle` e `danger` do tema claro** ficaram em `#66666F` e `#C80014`, e `surface2` do escuro em `#161619`: os valores da especificação não passavam no contraste AA.
- **Fotos do feed** são distribuídas por `src/data/assign-photos.ts`: a mesma foto só volta depois de 6 posts (testado). Fotos com rosto não entram em post, capa ou cartão de ninguém.
- **Avatares com foto** só nos personagens principais, sempre de costas ou só as mãos; os outros usam iniciais.
- **Treino ao vivo é escuro nos dois temas**, porque é lido de longe e sobre foto.
- **"Treino de 30 min" no Coach** precisou de uma intenção nova no motor (`short`): o treino do dia encolhe para o tempo que a pessoa tem.
- **Logos** só de quem tem marca pública no `simple-icons` (Apple, Garmin, Strava); Whoop, Oura e Health Connect usam ícone. Os traços foram copiados para `brand-paths.ts`, sem a dependência.
- **Ícones e datas importados um a um** no build (`babel.config.js`), porque o Metro não descarta o que não é usado.
