# Pacote das lojas

Tudo aqui descreve o que o código faz hoje. Mudou o código, muda a resposta. **Nada foi enviado às lojas: isso pede a sua autorização e as suas contas.**

## Texto da página

- **Nome:** ZELLA
- **Subtítulo (até 30):** Treino, provas e comunidade
- **Descrição curta do Google (até 80):** Registre treinos, siga um plano e ache provas e comunidades da sua cidade.
- **Palavras-chave da Apple (até 100):** corrida,treino,hyrox,crossfit,ciclismo,provas,comunidade,plano,ritmo,gps,desafio,beach tennis

**Descrição:**

> O ZELLA junta seus treinos, suas provas e as pessoas que treinam com você.
>
> • Grave corridas e pedaladas com GPS, também com a tela apagada, ou registre à mão.
> • Siga um plano por regras, que considera sua prova, seu nível e sua recuperação.
> • Conecte o relógio e veja sono, HRV e batimentos em repouso.
> • Ache eventos e comunidades por esporte e por cidade, e faça check-in com QR code.
> • Publique treinos e conquistas, converse e entre em desafios.
>
> Você decide quem vê cada parte do perfil. A região do começo e a do fim da sua rota ficam escondidas, e você pode esconder outros lugares. Sem anúncios.
>
> Para maiores de 18 anos. O ZELLA não é um dispositivo médico, não faz diagnóstico e não substitui um profissional de saúde.

Só acrescente Coach IA, Pro e relógio de marca (Whoop, Oura) quando estiverem ligados.

## Endereços

| Campo                            | Endereço                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------------ |
| Política de privacidade          | `<site>/legal/privacy`                                                                           |
| Termos de uso                    | `<site>/legal/terms`                                                                             |
| Exclusão de conta (Google exige) | `<site>/legal/delete`                                                                            |
| Suporte                          | falta o e-mail (`BLOQUEIOS.md`). Cadastrado em `SUPPORT_EMAIL`, o botão aparece em Configurações |

## Imagens

`npm run store:shots` gera em `store/` as capturas a partir da demonstração, e a imagem de destaque do Google (1024 × 500). O ícone é `assets/images/icon.png` (1024 px). As capturas evitam telas com rosto reconhecível: a licença das fotos não inclui autorização de quem aparece.

## Privacidade na Apple (App Privacy) e segurança de dados no Google

Nada é usado para rastrear, nem vendido. Tudo é ligado à conta e serve só para o app funcionar.

| Dado                                 | Apple                        | Google                                 | Opcional? |
| ------------------------------------ | ---------------------------- | -------------------------------------- | --------- |
| Nome, e-mail                         | Contact Info                 | Personal info                          | Não       |
| Data de nascimento                   | Other Data                   | Personal info › Other                  | Não       |
| Número da conta                      | Identifiers › User ID        | Personal info › User IDs               | Não       |
| Endereço do aparelho para avisos     | Identifiers › Device ID      | Device or other IDs                    | Sim       |
| Sono, HRV, batimentos, recuperação   | Health                       | Health info                            | Sim       |
| Treinos                              | Fitness                      | Fitness info                           | Sim       |
| Rota do treino e posição no check-in | Precise Location             | Precise location                       | Sim       |
| Fotos                                | Photos or Videos             | Photos                                 | Sim       |
| Conversas, posts, comentários        | Messages, Other User Content | Messages, Other user-generated content | Sim       |
| Buscas recentes                      | Search History               | In-app search history                  | Sim       |
| Compras, sem o cartão                | Purchase History             | Purchase history                       | Sim       |

- **Compartilhado com terceiros?** Não para uso deles. Supabase, Cloudflare, Stripe, Expo e, com autorização, Anthropic tratam dados em nome do ZELLA (`docs/privacidade.md`).
- **Criptografado no caminho?** Sim. **Dá para pedir a exclusão?** Sim, no app e pelo endereço acima.
- **Falhas do app** vão sem identificar ninguém.

## Classificação etária

18 anos. No questionário: conteúdo criado por usuários **sim**; conversa entre usuários **sim**; localização compartilhada **não** (só a cidade e o bairro escritos pela pessoa, e a rota se ela mostrar); violência, sexo, drogas e apostas **não**; compras **sim**, quando o Pro abrir.

## Conteúdo de usuários (Apple 1.2)

| Exigência            | Onde está                                                                  |
| -------------------- | -------------------------------------------------------------------------- |
| Termos aceitos antes | Cadastro, com a regra contra abuso                                         |
| Filtro               | Várias denúncias tiram o conteúdo do ar até alguém decidir                 |
| Denunciar            | Menu de post, comentário, story, mensagem, perfil, evento e comunidade     |
| Bloquear             | Perfil e conversa. Um some para o outro em tudo                            |
| Resposta em até 24 h | Fila com alerta em 12 h e em 24 h (`docs/operacao.md`). **Falta a equipe** |
| Contato publicado    | **Falta o e-mail de suporte**                                              |

⚠️ O filtro age **depois** da denúncia. Não há filtro automático de texto ou imagem antes de publicar. A Apple pede "um método para filtrar"; se ela achar pouco, o próximo passo é contratar um serviço que confere a imagem.

Também exigidos e prontos: exclusão de conta no app; Entrar com a Apple, que só aparece junto com o Google, quando você cadastrar os dois.

## Declarações do Google Play

**Localização com serviço em primeiro plano.** Uso: _"O ZELLA registra a rota e a distância do treino que a pessoa começou no app. O aviso fixo mostra que a gravação está ligada. Ela termina quando a pessoa encerra o treino."_ Não pedimos localização em segundo plano (`ACCESS_BACKGROUND_LOCATION`). Vídeo: começar um treino, apagar a tela, mostrar o aviso, encerrar.

**Health Connect.** Só leitura:

| Tipo                                              | Por quê                                         |
| ------------------------------------------------- | ----------------------------------------------- |
| Sono, HRV, frequência de repouso                  | Mostrar a recuperação e ajustar o treino do dia |
| Exercício, distância, batimentos, calorias ativas | Importar um treino que a pessoa escolher        |

## Notas para quem revisa

> O app exige 18 anos e e-mail confirmado. Use a conta abaixo, já confirmada. Para ver o app com conteúdo, toque em "Ver demonstração" na primeira tela: tudo ali é fictício e nada sai do aparelho.
> O GPS começa em + › Treino ao vivo. Apple Saúde: Configurações › Dispositivos.
> Excluir conta: Configurações › Excluir conta.

A conta do revisor é criada por você depois da publicação, com e-mail próprio. **Nunca coloque a senha neste arquivo.**
