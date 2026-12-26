# ZELLA 3.0

A rede social do atleta: treinos, eventos, comunidades, plano e Coach IA num app só. App em Expo, para celular e navegador, com servidor próprio (Supabase) e uma demonstração que funciona sem ele.

**Situação:** o servidor está pronto e testado; falta publicar o site e abrir contas externas. O que está feito e o que falta: [PENDENCIAS.md](PENDENCIAS.md). O que depende do dono: [BLOQUEIOS.md](BLOQUEIOS.md).

**Abrir a demonstração:** https://rafaelportugal25.github.io/ZELLA-3.0/

> O link entra no ar depois que o GitHub Pages for ligado, uma vez só: Settings > Pages > Source: GitHub Actions. Em seguida, rode o workflow Preview (ou faça um push).

| Boas-vindas                              | Início                           | Post                                     |
| ---------------------------------------- | -------------------------------- | ---------------------------------------- |
| ![Boas-vindas](docs/screens/welcome.jpg) | ![Início](docs/screens/home.jpg) | ![Post de treino](docs/screens/post.jpg) |

| Evento                            | Desafio                                | Perfil                              |
| --------------------------------- | -------------------------------------- | ----------------------------------- |
| ![Evento](docs/screens/event.jpg) | ![Desafio](docs/screens/challenge.jpg) | ![Perfil](docs/screens/profile.jpg) |

O 3.0 refaz o visual do 2.0: preto, branco e um azul só, fotos reais e uma ação principal por tela. O comportamento é o mesmo.

## Como rodar

Precisa de Node 22 ou mais novo.

```bash
npm install
npm run web
```

No celular: instale o Expo Go, rode `npm start` e escaneie o QR code.

Na tela de boas-vindas, toque em **Ver demonstração**: você entra como Gabriel, com o app já cheio.

**Para mostrar a demo**

- **Simular ZELLA Pro** e **Restaurar dados da demonstração** ficam em Perfil > Configurações.
- O catálogo de componentes abre com cinco toques na versão do app, no fim das Configurações (só em desenvolvimento). De lá se chega a `/dev/data`, com os números da demo e atalhos para mudar a recuperação.

## Com contas de verdade, no seu computador

Precisa do Docker. Nada disso toca no servidor publicado.

```bash
npm run db:start   # banco, contas, fotos e funções
npm run db:test    # testes do banco
npm run e2e:real   # contas reais no navegador
```

Para usar o app assim, copie `.env.example` para `.env` e preencha com o que `npx supabase status` mostrar. Sem `.env`, o app abre só com contas do aparelho e a demonstração.

## Comandos

| Comando                     | O que faz                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `npm run web` / `npm start` | App no navegador / QR code do Expo Go                                                |
| `npm run typecheck`         | TypeScript                                                                           |
| `npm run lint`              | ESLint, com as regras contra botão morto e cor fora dos tokens                       |
| `npm test`                  | Contraste das cores e testes de unidade                                              |
| `npm run e2e`               | Gera o build web e abre todas as rotas e fluxos no Playwright                        |
| `npm run build:web:prod`    | Build web para publicar. Não use `build:web`, que inclui as telas de desenvolvimento |
| `npm run shots`             | Capturas de todas as telas, nos dois temas, em `/tmp/screens/`                       |

## Estrutura

```
app/                rotas (Expo Router); app/(app)/ exige conta
src/components/ui/  design system
src/components/feature/  partes de tela, por assunto
src/hooks/          acesso aos dados (React Query) e navegação
src/services/       interfaces dos serviços: demonstração (mock/) e conta real (supabase/)
supabase/           banco (migrations/), testes e funções do servidor
src/store/          o que a pessoa fez, salvo no aparelho (zustand)
src/data/           seeds da demo, com datas relativas a hoje
src/ai/             motor do plano e do Coach
src/lib/            regras e formatação; todo texto da interface em copy.ts
src/theme/          tokens de cor, tipografia e espaço
tests/              unit (Jest) e e2e (Playwright)
```

As telas falam só com hooks, e os hooks só com `src/services`, que escolhe entre a demonstração e o servidor. Detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Decisões principais

- **Dados e ações separados.** Os seeds são recalculados a cada dia; o que a pessoa faz fica salvo à parte e sobrevive ao recarregar.
- **Demonstração separada.** Pessoas, notícias, relógios e respostas fictícias só existem nela, e ela não chama o servidor.
- **O servidor decide.** XP, vagas, preço, check-in, Pro e quem vê o quê não dependem do aparelho.
- **Plano por regras, Coach com IA.** O plano segue regras fixas e testadas. O Coach usa um modelo quando há chave e autorização; sem isso, as regras respondem e o app avisa.
- **Fotos reais, com crédito.** São 85, do Unsplash, listadas em [CREDITS.md](CREDITS.md) e na tela Configurações > Créditos das fotos. Nenhuma imagem de IA.

As demais estão em [PROGRESS.md](PROGRESS.md).

## Documentos

- [APP-3.0.md](APP-3.0.md): especificação visual do 3.0. [APP.md](APP.md): produto, dados e regras.
- [PROGRESS.md](PROGRESS.md): o que está pronto, decisões e problemas conhecidos.
- [CLAUDE.md](CLAUDE.md): comandos e regras do projeto.
- [docs/arquitetura.md](docs/arquitetura.md), [docs/operacao.md](docs/operacao.md), [docs/pagamentos.md](docs/pagamentos.md), [docs/privacidade.md](docs/privacidade.md), [docs/relogios.md](docs/relogios.md), [docs/lojas.md](docs/lojas.md), [docs/custos.md](docs/custos.md).
- [PROGRESS-BACKEND.md](PROGRESS-BACKEND.md): o servidor, fase por fase, com a evidência.
