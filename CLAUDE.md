# ZELLA 3.0

A rede social do atleta: o esporte inteiro num app só, com gente para treinar junto. Servidor real em Supabase, e uma demonstração que nunca chama a rede.

- Visual, fotos e telas: [APP-3.0.md](APP-3.0.md). Comportamento, dados e regras: [APP.md](APP.md) (o 3.0 vence no que é visual).
- Estado atual: [PROGRESS.md](PROGRESS.md). Decisões herdadas: [PROGRESS-2.0.md](PROGRESS-2.0.md). Leia antes de mudar algo.
- Servidor: [docs/arquitetura.md](docs/arquitetura.md). Estado: [PROGRESS-BACKEND.md](PROGRESS-BACKEND.md) e [BLOQUEIOS.md](BLOQUEIOS.md).
- Prioridade: nada quebrado e nenhum botão morto > fidelidade ao design > recursos novos.

## Stack

Expo SDK 58, React Native, TypeScript strict, Expo Router (`app/`), Reanimated, Gesture Handler 3, zustand, React Query, zod.
Dependências com `npx expo install`, nunca `npm install <pacote>`.

## Comandos

- `npm run web`: app no navegador. `npm start`: QR code do Expo Go.
- `npm run typecheck`, `npm run lint`, `npm test` (contraste + Jest).
- `npm run e2e`: gera o build de teste e roda o Playwright. `npm run e2e:only` reaproveita `dist/`.
- `npm run db:start`, `db:reset`, `db:test`, `db:types`, `db:perf`: o banco local (Docker). `npm run e2e:real`: contas reais contra ele.
- `npm run shots`: capturas das telas nos dois temas em `/tmp/screens/`. Olhe as imagens antes de dizer que acabou.
- `npm run build:web:prod`: build de publicação, sem as telas de desenvolvimento.
- `npm run photos`: baixa e trata as fotos do manifesto. `npm run icons`: regera ícone, splash e favicon.

## As 10 regras do design

1. Só preto, branco, cinzas e o azul `#1F4BFF`. O azul marca ação, seleção e dado positivo. O azul-marinho é só da logo (`src/theme/brand.ts`).
2. No máximo uma foto grande por tela, sempre real e com crédito.
3. Hierarquia com tipo e espaço, nunca com cor.
4. Um só `Button variant="primary"` por tela (`testID` começa com `cta-primary`; o e2e confere).
5. Espaço antes de fio, fio antes de caixa.
6. Números tabulares, à direita nas listas; seta segue o número, cor segue o que é bom (`isGood`).
7. Ícones em círculos de 44; ações em pílula; `↗` abre detalhe.
8. Movimento curto (180–280 ms) e com "reduzir movimento" respeitado.
9. Escuro é o padrão; o claro tem que ficar tão bom quanto.
10. Todo tocável faz algo visível.

## Regras de código

- Cores só pelos tokens (`useTheme()`); o lint barra cor escrita direto. No escuro, texto azul é `blueText`, nunca `blue`. `danger` só em erro e ação destrutiva.
- Fontes: Inter Tight (títulos e números), Inter (texto), IBM Plex Mono (Pulse, parciais, ids). Instrument Serif só em boas-vindas, "Seu ano no ZELLA" e Pro.
- Fotos só pelo registro `src/data/photos.ts` e pelo componente `Photo`. Nada de imagem de IA nem de rosto identificável em perfil fictício. Texto sobre foto é branco, sobre gradiente preto, nos dois temas.
- Nenhum botão morto; o lint barra tocável sem `onPress`/`href`.
- Interface em PT-BR, em `src/lib/copy.ts`. Código e comentários em inglês.
- Telas acessam dados só por hooks e serviços, nunca pelos seeds. O que depende de servidor leva `// PENDENTE(backend): <o quê>`.
- Toda tela usa `Screen` com `name` (gera `testID="screen-<nome>"`).
- Tamanho da tela vem de `useFrameSize()`, não de `useWindowDimensions()`.
- Componente novo de UI entra no catálogo `app/(app)/dev/ui.tsx`.
- Tela que exige conta fica em `app/(app)/`.
- Rota nova entra em `src/config/routes.ts` (o e2e abre todas). Store persistido novo entra em `src/store/index.ts`.
- Mudou um seed? `tests/unit/seeds.test.ts` protege o contrato da demo (APP.md, 7.2).
- Navegação por `useAppRouter()`, não `useRouter()`: ignora o toque duplo no mesmo link.
- Shared values: use `.get()` e `.set()` (compatível com o React Compiler).

## Regras do servidor

- Banco só por migração nova em `supabase/migrations/`, testada do zero. Nunca à mão no projeto publicado, nunca editar uma que já foi publicada.
- Função nova: corpo em `rpc` com `set search_path = ''`, `app.require_me()` primeiro, e `select app.expose();` no fim da migração. Regra interna em `app`.
- RLS sempre ligada. Nada de `using (true)` em dado privado.
- XP, pontos, Pro, vaga, preço e check-in: quem decide é o servidor.
- Tabela nova com pessoa entra na exportação e na exclusão (`95_privacy.test.sql` confere).
- Conta real não mostra pessoa, notícia, número ou resposta inventada. O que não existe some ou explica.
- Segredo, cada um no seu lugar (`docs/operacao.md`): chave de serviço de fora no Secrets Store da Cloudflare, lida só por `workers/keys/src/secrets.ts`; o que o próprio Supabase usa, nos Secrets do Supabase; o que só publica, no GitHub. No repositório, só nomes (`.env.example`).
- Função que chama serviço de fora usa `fetchOf()` de `_shared/keys.ts`. Caminho novo entra na lista de `workers/keys/src/index.ts`, com teste.

## Fluxo

O repositório é público: nada de chaves, dados pessoais ou imagens de terceiros sem licença (`design-refs*/` fica fora do git).
Rode typecheck, lint, test e e2e antes de enviar. A CI repete tudo em cada push.
