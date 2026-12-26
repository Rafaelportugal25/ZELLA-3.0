# IA do ZELLA

O motor de regras faz o plano, responde o Coach na demonstração e fica de reserva quando o modelo está fora. É sem rede e sem modelo. A mesma entrada dá sempre a mesma resposta, então tudo é testado com Jest (`tests/unit/ai.test.ts`).

| Arquivo            | O que faz                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `library.ts`       | Biblioteca de sessões: esporte, tipo (forte, ritmo, moderado, leve, longo, mobilidade), blocos e duração.        |
| `generate-plan.ts` | `generatePlan`: periodização até a prova, volume por nível, distribuição dos esportes e ajuste pela recuperação. |
| `coach.ts`         | `coachReply`: entende a mensagem (intenção, dias, esporte, data) e responde com texto e um diff do plano.        |
| `advice.ts`        | Água e sono do dia.                                                                                              |
| `safety.ts`        | Sinais de perigo, respostas fixas e o que o modelo não pode dizer.                                               |
| `server.ts`        | O Coach do servidor: o que o modelo recebe, a conferência da resposta e a reserva.                               |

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
- Sinal de perigo (`safety.ts`) nunca vira plano nem chega ao modelo: a resposta é fixa. Vale antes do Pro, da autorização e do limite. Se só o modelo percebeu (`danger`), sai o mesmo texto fixo.
- A carga é comparada com o plano como foi feito, sem as mudanças do Coach: dez vezes 10% não são 10%.
- Uma proposta vence em 24 h, ou quando nível, esportes, meta ou o plano mudam.
- Toda mudança passa por `brokenRule` (`coach.ts`), venha do modelo ou das regras.

## O modelo real

```
app ── mensagem ──▶ função `coach` ── perigo? resposta fixa
                        │ Pro, autorização e limites (rpc.coach_ask)
                        ├── planText + mensagem ──▶ modelo (COACH_MODEL)
                        ├── judge: formato, palavras proibidas, regras ── recusou? mais uma vez, depois só texto
                        └── coach_answer grava ──▶ app lê coach_messages, a pessoa aplica
```

- **A chave nunca fica no app.** `ANTHROPIC_API_KEY` é um segredo do servidor. Sem ela, ou com o modelo fora, as regras respondem e a tela diz isso.
- O modelo não tem ferramenta nenhuma: devolve só dias, tipo e minutos. A sessão sai sempre de `library.ts`.
- O plano vai como mensagem de sistema, sem nada que alguém digitou. A mensagem da pessoa vai como dela.
- `supabase/functions/_shared/coach-brain.js` é gerado deste código. **Mudou `src/ai`? Rode `npm run coach:build`** (a CI confere).
- Limites e preços: `coach` em `app.settings`. Gasto: `app.coach_usage`.
- Casos: `tests/coach/cases.ts`. `npm test` confere tudo que não depende do modelo; `npm run coach:eval` pergunta ao modelo de verdade e mede o custo.
