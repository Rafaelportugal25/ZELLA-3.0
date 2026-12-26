# Pendências

O que falta para o ZELLA 3.0 sair da demonstração e ir a produção. Os pontos do código estão marcados com `// PENDENTE(backend)`: `grep -rn "PENDENTE(backend)" src app`.

## Autenticação

- Trocar o login simulado por Supabase Auth: e-mail, Apple e Google. O passo a passo está em [src/services/supabase/README.md](src/services/supabase/README.md). Ponto no código: `src/services/mock/auth.ts`.
- Recuperar senha, confirmar e-mail e excluir a conta dentro do app (a App Store exige).

## Banco e tempo real

- Servir usuários, posts, comentários, eventos, comunidades, desafios e mensagens de um Postgres, com regras de acesso por linha. As telas só falam com a interface `Services`, então dá para migrar um serviço de cada vez (`src/services/index.ts`).
- Mensagens e notificações em tempo real. Hoje as respostas são simuladas.
- Check-in com localização e QR conferidos no servidor (`app/(app)/event/[id]/checkin.tsx`).

## Fotos e vídeos

- Abrir a galeria e a câmera do aparelho e enviar para um armazenamento (`src/lib/photos.ts`). Hoje a galeria é simulada com fotos do próprio app.
- Imagem de verdade para "Compartilhar" e "Salvar imagem" no cartão do atleta e em "Seu ano no ZELLA".

## Notificações push

- Registrar o aparelho e respeitar as preferências que já existem em Configurações (`app/(app)/settings/index.tsx`).

## Pagamentos

- Assinatura do ZELLA Pro pelas lojas, com o recibo conferido no servidor (`setPro` em `src/services/mock/index.ts`). O preço em `src/config/pro.ts` é de demonstração.
- Inscrição paga em eventos, com reserva da vaga, reembolso e repasse ao organizador (`events.register`).

## Relógios e saúde

- Apple Saúde, Health Connect, Garmin, Whoop e Oura (`health` em `src/services/mock/index.ts`). Garmin e Whoop pedem aprovação como parceiro; comece cedo.
- Treino ao vivo com GPS e frequência reais, também com a tela apagada (`src/lib/live.ts`).

## IA

- O Coach usa um modelo real pelo servidor, com travas, limites e reserva. Falta a chave e a revisão profissional (`BLOQUEIOS.md`). O plano continua com regras, de propósito: é previsível e testado.
- Revisão das orientações por um profissional de educação física e um médico.

## Moderação e LGPD

- Denunciar, bloquear e fila de revisão (`feed.hide` só esconde no aparelho).
- Termos e política escritos por advogado. Dado de saúde é dado sensível: pede consentimento próprio, exportação e exclusão.
- Idade mínima conferida no cadastro.

## Fotos do app

- **Autoria:** 69 das 85 fotos não trazem o nome do fotógrafo no arquivo, e as páginas do Unsplash não abriram deste ambiente. A licença não exige o crédito, mas o ideal é completar `photographer` e `page` no manifesto antes do lançamento.
- **Direito de imagem:** a licença do Unsplash não inclui autorização das pessoas retratadas. Para publicidade, troque por fotos próprias ou com autorização.
- **Beach tennis e futevôlei** têm poucas fotos (`beach-01`, `rio-02`, `rio-04`): o esporte repete imagem antes dos outros.

## Marcas

- Os logos da Apple, Google, Garmin e Strava seguem as regras de cada empresa. Confira o uso antes de ir às lojas, porque a integração ainda não existe.
