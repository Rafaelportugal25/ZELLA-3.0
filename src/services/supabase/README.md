# Trocar o login simulado pelo Supabase Auth

Hoje `services.auth` é `src/services/mock/auth.ts`: as contas ficam no aparelho, a senha não é conferida nem guardada, e Apple e Google entram na conta de demonstração. As telas só conhecem a interface `AuthService` (`src/services/types.ts`), então a troca não mexe nelas.

O Supabase **não está instalado** neste repositório, e nenhuma chave deve entrar nele.

## Passos

1. Crie o projeto no Supabase e a tabela `profiles` (mesmo formato de `User` em `src/types/models.ts`), com Row Level Security ligada.
2. Instale `@supabase/supabase-js` e `expo-secure-store` com `npx expo install`.
3. Leia a URL e a chave pública de `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`, num `.env` fora do git. A chave `service_role` nunca vai para o app.
4. Crie `src/services/supabase/auth.ts` com um `createAuth(): AuthService`:

| `AuthService`                       | Supabase                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| `signIn(email, password)`           | `auth.signInWithPassword`; devolve `isDemo: false` e `onboarded` lido do perfil |
| `signUp({ name, email, password })` | `auth.signUp`, com o nome em `options.data`                                     |
| `signInWithProvider('apple')`       | `expo-apple-authentication` + `auth.signInWithIdToken`                          |
| `signInWithProvider('google')`      | `auth.signInWithOAuth` com `expo-auth-session`                                  |
| `signOut()`                         | `auth.signOut`                                                                  |
| `completeOnboarding()`              | `update` em `profiles.onboarded`                                                |
| `signInAsDemo()`                    | continua no mock: a demonstração não usa servidor                               |

5. Quem está no app vem de `user.me()`. Troque a leitura por `auth.getUser()` + `profiles`, e atualize `useSession` em `auth.onAuthStateChange`.
6. Em `src/services/index.ts`, use `{ ...mockServices, auth: createAuth() }`. Os outros serviços podem migrar um de cada vez.
7. Traduza os erros para `ServiceError` (`not_found` quando não há conta), que é o que as telas sabem mostrar.

A App Store exige "Entrar com a Apple" em app que oferece login do Google, e exclusão de conta dentro do app.
