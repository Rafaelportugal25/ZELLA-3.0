# Serviços da conta real

Cada arquivo implementa uma parte de `Services` (`src/services/types.ts`) contra o Supabase. A visão geral está em [docs/arquitetura.md](../../../docs/arquitetura.md).

- `client.ts`: o cliente e a chamada das funções do banco (`run`). Traduz os erros do servidor para `ServiceError`, que é o que as telas sabem mostrar.
- `views.ts`: confere com zod o que o servidor respondeu e monta os modelos de `src/types/models.ts`.
- `once.ts`: um envio repetido (rede ruim, toque duplo) tem um efeito só.
- `storage.ts` / `storage.web.ts`: onde fica a sessão. No celular, no cofre do sistema.
- `database.ts`: gerado por `npm run db:types`. Não edite.

**Para acrescentar algo:** migração nova com a função em `rpc`, teste em `supabase/tests/`, `npm run db:types`, o método aqui e no `mock/`, e um teste em `tests/real/`.

Só a URL e a chave **pública** entram no app (`.env.example`). A chave secreta nunca.
