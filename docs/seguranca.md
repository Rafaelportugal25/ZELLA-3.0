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

## O que depende do painel do Supabase

Ligado no painel do Supabase em 26/12/2026 e testado no servidor: senha de 8 ou mais com letra e número, senha atual para trocar a senha, gancho de idade (`app.before_user_created`) e Turnstile, que barra quem testa senhas em sequência. A regra da senha é a mesma no site (`src/lib/auth-forms.ts`): mude as duas juntas. A chave do site do Turnstile vai na montagem (`EXPO_PUBLIC_TURNSTILE_SITE_KEY`). **Nunca publique o site sem ela:** ninguém entraria.

O app de celular ainda não mostra essa verificação (`src/components/feature/Captcha.tsx`). Antes de publicá-lo nas lojas, é preciso incluir, ou ele não consegue entrar com o Turnstile ligado.

## O que se aceita, por enquanto

- Fotos de perfil e capas são públicas para quem tem o endereço delas. As de treinos e stories, não.
- `npm audit` aponta falhas em `domutils`, `css-what` e `minimatch`, que chegam pelo Expo e pelo `react-native-svg`. São de lentidão ao ler páginas ou padrões feitos por um atacante, e o app não lê nada assim. Não use `npm audit fix --force`: ele troca o Expo por uma versão antiga.
- Nenhum teste garante que não existe outra brecha. Antes do lançamento grande vale um teste feito por outra pessoa.
