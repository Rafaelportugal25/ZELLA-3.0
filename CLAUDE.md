# ZELLA

A rede social do atleta: o esporte inteiro num app só, com gente para treinar junto. MVP navegável com dados simulados.
Especificação completa: [APP.md](APP.md). Estado atual: [PROGRESS.md](PROGRESS.md). Leia os dois antes de mudar algo.

## Stack

Expo SDK 58, React Native, TypeScript strict, Expo Router (`app/`), Reanimated, Gesture Handler 3, zustand, React Query, zod.
As decisões de stack estão fechadas (APP.md, 6.1). Instale dependências com `npx expo install`, nunca `npm install <pacote>`.

## Comandos

- `npm run web`: app no navegador. `npm start`: QR code do Expo Go.
- `npm run typecheck`, `npm run lint`, `npm test` (contraste + Jest).
- `npm run e2e`: gera o build web e roda o Playwright. `npm run e2e:only` reaproveita `dist/`.
- `SHOTS=1 npm run e2e:only -- screenshots`: screenshots da fase em `screenshots/`.
- `npm run icons`: regera ícone, splash e favicon.

## Regras de ouro

- Cores só pelos tokens (`useTheme()`); o lint barra cor hardcoded. Texto pequeno usa `goodText`, `badText`, `brandText`, não `good`, `bad`, `brand`.
- Nenhum botão morto; o lint barra tocável sem `onPress`/`href`.
- Interface em PT-BR, em `src/lib/copy.ts`. Código e comentários em inglês.
- Telas acessam dados só por hooks e serviços, nunca pelos seeds.
- Toda tela usa `Screen` com `name` (gera `testID="screen-<nome>"`).
- Um único elemento volt dominante por tela, além da tab bar.
- Tamanho da tela vem de `useFrameSize()`, não de `useWindowDimensions()`, por causa da moldura no web.
- Componente novo de UI entra no catálogo `app/(app)/dev/ui.tsx`.
- Tela que exige conta fica em `app/(app)/`; só boas-vindas, login, cadastro e onboarding ficam fora.
- Rota nova entra em `src/config/routes.ts` (o e2e abre todas). Store persistido novo entra em `src/store/index.ts`.
- Mudou um seed? `tests/unit/seeds.test.ts` protege o contrato da demo (APP.md, 7.2).
- Navegação por `useAppRouter()`, não `useRouter()`: ignora o toque duplo no mesmo link.
- Shared values: use `.get()` e `.set()` (compatível com o React Compiler).
