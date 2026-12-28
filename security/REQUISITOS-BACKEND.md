# Requisitos de segurança do backend

O backend já existe. Esta lista é o que **todo serviço novo ou alterado** precisa cumprir, e a situação de cada um hoje.

## Regra para qualquer coisa nova

1. Tabela nova: RLS ligada, política "só sessão completa", nenhuma permissão direta sem motivo, entrada na exportação e na exclusão se tiver dado de pessoa.
2. Função nova: no esquema `rpc`, `set search_path = ''`, confere quem é na primeira linha, tem limite por hora se grava ou se lista pessoas.
3. Nunca recebe do app: dono, pontos, plano, cargo, preço ou "verificado".
4. Teste escrito antes: visitante, outra pessoa, bloqueado, pendente, dono, e o mesmo pedido oito vezes ao mesmo tempo.
5. Erro responde um código, nunca o texto do banco.

Os itens 1 e 2 são cobrados por teste (`00_rules`, `93_sweep`, `95_privacy`): quem esquecer não passa na CI.

## Serviços

| Serviço | Situação | Falta antes de abrir |
| --- | --- | --- |
| Conta, perfil, treinos, privacidade, conexões, bloqueio | No ar | Senha de 12 no painel |
| Comunidades, eventos, mensagens, moderação | No ar | Procedimento de caso grave aprovado pelo advogado |
| Coach de IA | Pronto, desligado | Chave, revisão de educador físico e médico, limite de gasto também no painel da Anthropic |
| Relógios (Whoop, Oura) | Pronto, desligado | Credenciais; de preferência, saúde cifrada com o cofre antes |
| Pagamentos | Pronto, só teste | Chaves de teste, contador, advogado |
| App de celular | Código pronto | Turnstile no app; links `https` do sistema (Universal Links, App Links) para o retorno do login; teste em aparelho; App Attest e Play Integrity depois |

## Ordem proposta

1. Publicar as correções desta missão.
2. Plano pago do Supabase (cópia diária, senhas vazadas) e restauração testada com a cópia deles.
3. Cofre KMS e saúde e rotas cifradas, **antes** de ligar relógios para o público.
4. Coach só para a conta do fundador.
5. App de celular em teste fechado.
6. Pagamentos.
7. Teste feito por pessoas de fora, e só então abrir para todos.
