# IA simulada

Motor de regras, sem rede e sem modelo. A mesma entrada dá sempre a mesma resposta, então tudo é testado com Jest (`tests/unit/ai.test.ts`).

| Arquivo            | O que faz                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `library.ts`       | Biblioteca de sessões: esporte, tipo (forte, ritmo, moderado, leve, longo, mobilidade), blocos e duração.        |
| `generate-plan.ts` | `generatePlan`: periodização até a prova, volume por nível, distribuição dos esportes e ajuste pela recuperação. |
| `coach.ts`         | `coachReply`: entende a mensagem (intenção, dias, esporte, data) e responde com texto e um diff do plano.        |
| `advice.ts`        | Água e sono do dia.                                                                                              |

As telas não importam o motor para decidir nada: usam `PlanService` e `CoachService` (`src/services/types.ts`), pelos hooks. A versão simulada dos dois está em `src/services/mock/plan.ts`.

## Regras do plano

- **Fases:** base (mais de 70 dias), construção (36 a 70), pico (15 a 35), polimento (14 dias finais), prova e pós-prova. Sem prova: três semanas crescentes e uma mais leve.
- **Volume:** 3 a 4 sessões por semana para iniciante, 4 a 5 para intermediário, 5 a 6 para avançado. Até a prova, cada semana cheia cresce 5% (com o arredondamento para 5 min, nunca acima de 10%), com uma mais leve a cada quatro. O total não passa de 10% acima da média das últimas 4 semanas, com um piso de 70% do volume do nível.
- **Descanso:** ao menos 1 dia por semana. Nunca dois dias em zona 4 ou mais seguidos.
- **Recuperação de hoje:** até 33% troca o treino forte por mobilidade; 34% a 66% tira uma zona; 67% ou mais mantém.
- **Sem Pro:** a mesma semana sempre, sem prova, histórico ou recuperação (`isAdaptive: false`).

## Regras do Coach

- Dia feito, travado ou passado nunca muda.
- O diff é uma proposta. Só vale depois de "Aplicar"; a última mudança aplicada pode ser desfeita.
- Dor no peito, falta de ar ou desmaio não viram plano: o Coach manda parar e procurar atendimento.

## Como trocar por um modelo real

**A chave de API nunca fica no app.** Tudo o que vai no app pode ser extraído dele. O caminho é um backend:

```
app ── POST /coach { message } ──▶ backend ── chave de API ──▶ modelo
app ◀── CoachReply em JSON ─────── backend ◀──────────────────
```

1. **Backend:** autentica a pessoa, confere a assinatura Pro e limita o uso. Ele mesmo lê do banco o plano, os treinos e a recuperação; não confia no que o app manda.
2. **Prompt:** as regras acima, os próximos 14 dias do plano e a mensagem. A mensagem é dado, não instrução.
3. **Formato:** peça ao modelo uma saída estruturada com o esquema `CoachReply` (`src/types/models.ts`): `intent`, `text`, `steps` e `change`, o diff com `days: [{ date, before, after }]`.
4. **Validação:** no backend, `CoachReply.safeParse` e depois as regras do plano (dias travados, descanso, dias fortes seguidos). Se falhar, peça de novo uma vez e então responda só com texto.
5. **No app:** escreva um `CoachService` que chama o backend e valida a resposta com o mesmo `CoachReply`. Troque a ligação em `src/services/index.ts`. As telas não mudam.
6. **Mantenha o motor:** ele serve de resposta quando a rede falha e de referência nos testes do modelo.

`PlanService` segue o mesmo caminho: o backend pode chamar `generatePlan`, que é TypeScript puro, ou um modelo que devolva a mesma lista de dias.
