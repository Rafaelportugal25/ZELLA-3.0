# Pagamentos

Tudo aqui está em **modo de teste**. Nenhum dinheiro real se move até o Rafael ligar.

## Quem vende o quê

| O que                          | Onde se paga                               | Por quê                                                |
| ------------------------------ | ------------------------------------------ | ------------------------------------------------------ |
| ZELLA Pro no site              | Stripe (assinatura + portal do cliente)    | Cartão, 7 dias grátis na primeira vez                  |
| ZELLA Pro no iPhone e Android  | Loja do celular, conferida pelo RevenueCat | Regra das lojas para conteúdo digital                  |
| Inscrição em evento presencial | Stripe, em todo lugar                      | Serviço fora do app: as lojas permitem cobrar por fora |

Para decidir depois: desde junho de 2026 a Apple aceita outra forma de pagamento no Brasil. Só vale a pena olhar quando houver vendas.

## Quem paga a conta em cada evento

O ZELLA cobra, segura e repassa (_separate charges and transfers_).

| Pergunta                      | Resposta                                                      |
| ----------------------------- | ------------------------------------------------------------- |
| Quem aparece na fatura        | ZELLA                                                         |
| Taxa do Stripe                | ZELLA, dentro dos 10%                                         |
| Quanto vai para quem organiza | 90% do preço, 3 dias depois do fim do evento                  |
| Devolução pedida pela pessoa  | Tudo volta. O ZELLA perde a taxa do Stripe                    |
| Contestação no banco          | O ZELLA responde. Se o repasse já saiu, ele é puxado de volta |
| Preço mínimo                  | R$ 10: abaixo disso os 10% não cobrem a taxa                  |

## Como fica seguro

1. O app só diz **o que** quer. Preço, lote, vaga e taxa saem do banco.
2. A vaga é guardada por 35 minutos com a linha do evento travada. A página de pagamento vive 31.
3. O aviso do Stripe só vale assinado, e serve só de lembrete: o servidor pergunta ao Stripe como está **agora**. Por isso aviso repetido, atrasado ou fora de ordem não muda o resultado.
4. O direito ao Pro (`entitlements`) só é escrito pelo servidor.
5. De hora em hora, `payments-chores` confere o que ficou parado, devolve, repassa e revê as assinaturas.
6. Chave de produção sem `STRIPE_LIVE=on` é recusada.

## Assinatura

- Sem dois Pros: quem já é Pro (por qualquer loja) não abre outro pagamento, abrir um pagamento fecha o anterior, e se dois forem pagos ao mesmo tempo o mais novo é cancelado e devolvido.
- Cartão recusado na renovação: 3 dias para arrumar.
- Devolução ou contestação do mês atual encerra o acesso.
- Pix **não** é oferecido na assinatura.

## Testes

`npm run e2e:real -- money pay` usa um Stripe de mentira (`tests/real/fake-stripe.mjs`), com avisos assinados e contra as funções de verdade. Cobre: 50 pessoas e 1 vaga; aviso três vezes; aviso falso; página vencida; Pix que passa e que não passa; pagamento sem vaga; desistência; evento cancelado; contestação ganha e perdida; repasse; Pro que começa, falha, volta e termina; compra na loja.

No Stripe de teste de verdade, conferimos que a conta aceita os parâmetros das duas páginas (assinatura: cartão; evento: cartão e Pix). **Falta** pagar com o cartão de teste pela página do Stripe: depende das chaves (BLOQUEIOS.md).

## Ligar

Passos em [BLOQUEIOS.md](../BLOQUEIOS.md). Depois das chaves, no SQL do Supabase:

```sql
update app.settings set value = 'true' where key = 'pro_open';    -- assinatura
update app.settings set value = 'true' where key = 'paid_events'; -- eventos pagos
```

Voltar para `false` fecha as vendas na hora. Quem já pagou não perde nada.

## Se der errado

| Sinal                        | O que fazer                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| Alguém pagou e não entrou    | A pessoa toca em "Já paguei" (Pro). Para evento, a conferência de hora em hora resolve |
| Aviso "Uma devolução falhou" | Stripe › Pagamentos: devolva por lá. O app se acerta sozinho                           |
| Erros de aviso               | `select * from payment_events where processed_at is null order by received_at desc;`   |

## Para advogado e contador ⚖️

- Prazo de arrependimento de 7 dias (CDC) em evento com data próxima: hoje devolvemos enquanto o evento não começou.
- Nota fiscal: sobre os 10% ou sobre o valor cheio. Imposto não é calculado pelo Stripe.
- Termo de quem organiza: repasse, devolução e responsabilidade pelo evento.
