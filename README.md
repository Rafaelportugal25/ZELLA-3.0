# ZELLA

A rede social do atleta: treinos, eventos, comunidades, plano e Coach IA num app só. É um MVP navegável em Expo, para celular e navegador, com dados simulados. Nada é cobrado e nada sai do aparelho.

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
| `npx expo export -p web` | Build web para publicar. Não use `build:web`, que inclui as telas de desenvolvimento |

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
- **Arte no lugar de fotos.** Sem fotos em `assets/images/sports/`, o app desenha as imagens.

As demais estão em [PROGRESS.md](PROGRESS.md).

## Próximos passos

1. Backend real (Supabase ou API em Java com PostgreSQL), autenticação e armazenamento de fotos.
2. Apple Saúde e Health Connect de verdade; depois Garmin, Whoop e Oura, conforme a aprovação das marcas.
3. Coach e plano com IA real, via servidor.
4. Assinatura pela App Store e pelo Google Play, com preço definido em pesquisa com atletas.
5. Moderação de comunidades, denúncias e LGPD completa: consentimento, exportação e exclusão de dados.

## Documentos

- [APP.md](APP.md): especificação do produto e plano por fases.
- [PROGRESS.md](PROGRESS.md): o que está pronto, decisões e problemas conhecidos.
- [CLAUDE.md](CLAUDE.md): comandos e regras do projeto.
