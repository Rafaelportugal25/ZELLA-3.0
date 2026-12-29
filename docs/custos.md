# Quanto custa por mês

Estimativa de 26/12/2026, em dólar, sem imposto. "Usuários" são pessoas que abrem o app no mês. **Nada foi contratado.**

| Parte                             | 100         | 1.000       | 10.000        | De onde vem                                                                                                                             |
| --------------------------------- | ----------- | ----------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase (banco, contas, fotos)   | 25          | 25          | 90 a 160      | [Preços](https://supabase.com/pricing): Pro 25, com 100 mil usuários, 250 GB de tráfego e 100 GB de fotos. Depois, 0,09 por GB          |
| Site no Cloudflare                | 0           | 0           | 0             | [Arquivos do site são grátis](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations)                          |
| Worker das chaves e Secrets Store | 0           | 0           | 0             | [100 mil pedidos por dia grátis](https://developers.cloudflare.com/workers/platform/limits/); o cofre está em beta, sem preço publicado |
| E-mails                           | 0           | 0 a 20      | 20            | [Resend](https://resend.com/pricing): grátis até 3 mil por mês e 100 por dia; 20 até 50 mil                                             |
| Coach IA                          | até 20      | até 20      | até 20        | Teto no código. Aumentar é decisão sua. O custo por conversa só se mede com a chave                                                     |
| Apple Developer (99 por ano)      | 8           | 8           | 8             | Conferir no cadastro                                                                                                                    |
| Gerar o app (Expo)                | 0           | 0           | 0 a 19        | [Preços](https://expo.dev/pricing): grátis até 15 versões por sistema ao mês                                                            |
| **Total**                         | **33 a 53** | **33 a 73** | **118 a 227** |                                                                                                                                         |

- **Dá para começar com 0** no plano grátis do Supabase, só para testar com conhecidos: ele não faz cópia de segurança e pausa depois de 7 dias sem uso.
- **10 mil usuários:** a conta supõe 60 a 100 MB de fotos por pessoa ao mês (600 a 1.000 GB, 32 a 68 dólares além do incluído) e um servidor de banco maior. O tamanho certo só se vê com uso real.
- **Fora da tabela:** taxas do Stripe e das lojas, que saem de cada venda; Google Play (25, uma vez); domínio; advogado, contador, educador físico e médico.
