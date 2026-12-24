# ZELLA 3.0

A rede social do atleta: treinos, eventos, comunidades, plano e Coach IA num app só. App navegável em Expo, para celular e navegador, com dados simulados. Nada é cobrado e nada sai do aparelho.

**Abrir o app:** https://rafaelportugal25.github.io/ZELLA-3.0/

> O link entra no ar depois que o GitHub Pages for ligado, uma vez só: Settings > Pages > Source: GitHub Actions. Em seguida, rode o workflow Preview (ou faça um push).

| Boas-vindas | Início | Post |
|---|---|---|
| ![Boas-vindas](docs/screens/welcome.jpg) | ![Início](docs/screens/home.jpg) | ![Post de treino](docs/screens/post.jpg) |

| Evento | Desafio | Perfil |
|---|---|---|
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

## Comandos

| Comando | O que faz |
|---|---|
| `npm run web` / `npm start` | App no navegador / QR code do Expo Go |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint, com as regras contra botão morto e cor fora dos tokens |
| `npm test` | Contraste das cores e testes de unidade |
| `npm run e2e` | Gera o build web e abre todas as rotas e fluxos no Playwright |
| `npm run build:web:prod` | Build web para publicar. Não use `build:web`, que inclui as telas de desenvolvimento |
| `npm run shots` | Capturas de todas as telas, nos dois temas, em `/tmp/screens/` |

## Estrutura

```
app/                rotas (Expo Router); app/(app)/ exige conta
src/components/ui/  design system
src/components/feature/  partes de tela, por assunto
src/hooks/          acesso aos dados (React Query) e navegação
src/services/       interfaces dos serviços e a versão simulada (mock/)
src/store/          o que a pessoa fez, salvo no aparelho (zustand)
src/data/           seeds da demo, com datas relativas a hoje
src/ai/             motor do plano e do Coach
src/lib/            regras e formatação; todo texto da interface em copy.ts
src/theme/          tokens de cor, tipografia e espaço
tests/              unit (Jest) e e2e (Playwright)
```

As telas falam só com hooks, e os hooks só com `src/services`. Para ligar um backend, basta trocar a implementação dos serviços; as telas não mudam.

## Decisões principais

- **Dados e ações separados.** Os seeds são recalculados a cada dia; o que a pessoa faz fica salvo à parte e sobrevive ao recarregar.
- **IA simulada.** O plano e o Coach seguem regras fixas, com a mesma resposta para a mesma entrada. [src/ai/README.md](src/ai/README.md) explica como trocar por um modelo real, sempre por um servidor.
- **Integrações simuladas.** Conectar um relógio gera dados fictícios. Não há importação do Strava.
- **Uma conta por aparelho.** A senha não é guardada nem conferida.
- **Fotos reais, com crédito.** São 85, do Unsplash, listadas em [CREDITS.md](CREDITS.md) e na tela Configurações > Créditos das fotos. Nenhuma imagem de IA.

As demais estão em [PROGRESS.md](PROGRESS.md).

## Depois do 3.0

1. Login real com Supabase Auth e banco Postgres com regras por linha.
2. Upload de fotos e vídeos com moderação.
3. Apple Saúde, Health Connect, Garmin e Whoop; o Strava, conforme os termos da API.
4. Pagamento do Pro: App Store, Google Play e Pix no web.
5. Coach com IA real pelo backend.
6. Build nativa com EAS e TestFlight para o beta fechado no Rio e em São Paulo.

A lista completa, por área, está em [PENDENCIAS.md](PENDENCIAS.md).

## Documentos

- [APP-3.0.md](APP-3.0.md): especificação visual do 3.0. [APP.md](APP.md): produto, dados e regras.
- [PROGRESS.md](PROGRESS.md): o que está pronto, decisões e problemas conhecidos.
- [CLAUDE.md](CLAUDE.md): comandos e regras do projeto.
