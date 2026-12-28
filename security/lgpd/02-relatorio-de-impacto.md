# Relatório de impacto (RIPD)

> **MINUTA: revisar com advogado.** Escrita em 28/12/2026 a partir do que o código faz. Onde está escrito `[preencher]`, falta uma informação que só o responsável tem.

## Por que este relatório existe

O ZELLA junta três coisas que, somadas, contam muito de uma pessoa: **onde ela passa, a que horas, e como está o corpo dela**. Isso pede um relatório, mesmo com poucos usuários.

## Riscos

Chance e dano: 1 baixo, 2 médio, 3 alto. "Depois" é com as proteções desta missão.

| Risco para a pessoa | Antes | O que foi feito | Depois |
| --- | --- | --- | --- |
| Alguém descobre onde ela mora pelas rotas | 3 × 3 = 9 | Rota nasce fechada; região de saída e chegada escondida, com o centro deslocado e fixo por pessoa; botão para esconder outros lugares; treino sem bairro e só para conexões | 1 × 3 = 3 |
| Perseguidor continua vendo depois do bloqueio | 2 × 3 = 6 | Bloqueio vale no banco, nos dois sentidos, em todas as telas e nos avisos | 1 × 3 = 3 |
| Conta invadida mostra saúde e mensagens | 2 × 3 = 6 | Senha de 12, segundo fator para todos, baixar dados pede senha, sair de tudo vale na hora | 1 × 3 = 3 |
| Vazamento do banco | 1 × 3 = 3 | Chaves dos relógios cifradas; nenhuma tabela aberta. **Saúde e rota ainda legíveis para quem tiver a cópia** | 1 × 3 = 3 |
| Coach sugere treino a quem está passando mal | 2 × 3 = 6 | Sinais de alerta param tudo antes da IA e mandam procurar atendimento; aviso fixo. Falta revisão profissional | 1 × 3 = 3 |
| Texto íntimo vai para fora do Brasil | 2 × 2 = 4 | Só com autorização, sem nome nem e-mail, e dá para desligar | 1 × 2 = 2 |
| Menor de idade na rede | 2 × 3 = 6 | Barreira no cadastro e no banco, sem segunda tentativa com outra data. **Ainda é autodeclaração** | 2 × 3 = 6 |
| Quem trabalha no ZELLA olha o que não deve | 2 × 3 = 6 | Equipe só vê o denunciado, com segundo fator e histórico. Quem tem o painel do banco vê tudo | 1 × 3 = 3 |

## O que ainda é alto

**Idade.** Precisa da decisão de [09-idade.md](09-idade.md) antes de abrir para o público.

## Necessidade

- Não pedimos: CPF, endereço, telefone, contatos, religião, lesões, peso.
- Pedimos a data de nascimento só para a idade, e ninguém a vê.
- A posição no check-in é conferida e descartada.

## Conclusão proposta

O tratamento pode seguir em **teste fechado, com poucas pessoas convidadas**. Para abrir ao público com dados reais de saúde, faltam: idade, cifra de saúde e rotas, revisão deste texto e um teste de invasão feito por gente de fora.
