# Segurança

Em 26/12/2026 o site publicado foi atacado de propósito, com duas contas de teste (apagadas depois): uma fazia o papel da vítima, a outra o do invasor.

## O que foi tentado e não passou

Ler, sem conta e com conta, dados pessoais, treinos e fotos privadas, mensagens, denúncias e pagamentos de outra pessoa. Mudar ou apagar o que é dela. Dar a si mesmo XP, plano Pro ou cargo. Chamar as funções da equipe e as do relógio do banco. Injeção na busca, links com código, SVG com código, caminhos com `..`, crachá falso ou adulterado. Publicar, comentar e escrever sem parar. Falar com quem bloqueou.

## O que passou e foi corrigido

| Brecha                                                      | Correção                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Nome "Equipe ZELLA", letras invisíveis ou de outro alfabeto | O banco recusa (`20261229000000_safety.sql`); o app avisa antes (`src/lib/names.ts`)                         |
| Um programa enviado como se fosse foto                      | A cada minuto o servidor abre os arquivos novos e apaga o que não é JPEG (`clean-files`, `_shared/photo.ts`) |
| Senhas óbvias, como `12345678`                              | O app recusa as mais comuns                                                                                  |
| Conexões antigas (TLS 1.0) no domínio                       | O Cloudflare só aceita TLS 1.2 ou mais novo                                                                  |

## Segundo ataque, em 27/12/2026

Mais de 100 tentativas numa cópia do servidor, e só consultas leves no site publicado.

**Resistiu:** muitos pedidos no mesmo instante (XP, vagas, publicações), treinos impossíveis, adivinhar o código de check-in, trocar, copiar, mover ou listar fotos de outra pessoa, escutar ou falar no canal ao vivo dela, abrir as partes internas do banco, buscas e listas gigantes, links de e-mail que levariam a outro site, sites de fora chamando o servidor, entrar na moderação sem o segundo fator.

**Passou e foi corrigido** (`20261230000000_limits.sql`):

| Brecha                                                                                                                   | Correção                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Uma conta podia disparar e-mails sem parar (trocar a senha ou o e-mail) e gastar a cota de todos, travando os cadastros  | Por dia e por conta: 5 trocas de senha e 3 pedidos de troca de e-mail; o código sem uso não vale |
| Com um celular aberto, um programa podia adivinhar a senha pela tela de apagar a conta, que não tem a verificação humana | 5 tentativas por hora                                                                            |
| Repetir um aceite criava linhas sem limite                                                                               | 20 por dia; retirar o aceite sempre funciona                                                     |
| Uma tabela interna sem a trava por linha (ninguém de fora chegava nela)                                                  | Trava ligada, e um teste agora cobra isso das tabelas internas também                            |

Depois de três pedidos de troca de e-mail, o último link vale até um dia, e não uma hora. Ele só funciona com a confirmação nos dois endereços.

## Terceiro ataque, em 28/12/2026

A missão completa está na pasta [security/](../security/): mapa, achados, criptografia, LGPD, manual de crise e relatório final.

## O que depende do painel do Supabase

Ligado no painel do Supabase em 26/12/2026 e testado no servidor: senha com letra e número (o mínimo precisa passar de 8 para 12), senha atual para trocar a senha, gancho de idade (`app.before_user_created`) e Turnstile, que barra quem testa senhas em sequência. A regra da senha é a mesma no site (`src/lib/auth-forms.ts`): mude as duas juntas. A chave do site do Turnstile vai na montagem (`EXPO_PUBLIC_TURNSTILE_SITE_KEY`). **Nunca publique o site sem ela:** ninguém entraria.

O app de celular ainda não mostra essa verificação (`src/components/feature/Captcha.tsx`). Antes de publicá-lo nas lojas, é preciso incluir, ou ele não consegue entrar com o Turnstile ligado.

## O que se aceita, por enquanto

- Fotos de perfil e capas são públicas para quem tem o endereço delas. As de treinos e stories, não.
- `npm audit` aponta falhas em `domutils`, `css-what` e `minimatch`, que chegam pelo Expo e pelo `react-native-svg`. São de lentidão ao ler páginas ou padrões feitos por um atacante, e o app não lê nada assim. Não use `npm audit fix --force`: ele troca o Expo por uma versão antiga.
- Quem está na equipe e ainda não criou o segundo fator depende só da senha: quem a descobrir pode criar o fator no lugar da pessoa. Crie-o assim que a conta entrar para a equipe.
- Quem já entrou consegue saber se um e-mail tem conta, ao pedir a troca para ele. O servidor de contas responde assim e não há como mudar.
- Nenhum teste garante que não existe outra brecha. Antes do lançamento grande vale um teste feito por outra pessoa.
