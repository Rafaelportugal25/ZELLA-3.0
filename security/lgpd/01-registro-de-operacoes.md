# Registro das operações de tratamento

> **MINUTA: revisar com advogado.** Escrita em 28/12/2026 a partir do que o código faz. Onde está escrito `[preencher]`, falta uma informação que só o responsável tem.

**Controlador:** [preencher: nome ou empresa, CPF ou CNPJ, endereço]. **Encarregado:** [preencher].

| Operação | Dados | Para quê | Base legal proposta | Quem recebe | Prazo |
| --- | --- | --- | --- | --- | --- |
| Conta | Nome, e-mail, resumo da senha, segundo fator | Entrar com segurança | Contrato (art. 7º, V) | Supabase, Resend | Até excluir |
| Idade | Data de nascimento; resumo irreversível do e-mail de quem é menor | Impedir menores | Obrigação legal (art. 7º, II) | Supabase | Até excluir; resumo até a pessoa fazer 18 |
| Perfil e rede | Foto, cidade, esportes, conexões, posts, comentários | Rede social | Contrato | Supabase; pessoas que o titular escolheu | Até apagar |
| Treinos | Duração, distância, esforço | Histórico, pontos | Contrato | Idem | Até apagar |
| **Rota** | Posição ao longo do treino | Mapa | Contrato, e permissão do aparelho | Supabase; outras pessoas só se o titular mostrar, sem a região de casa | Até apagar |
| **Saúde (sensível)** | Sono, HRV, batimentos, recuperação | Sugerir descanso ou treino | **Consentimento específico (art. 11, I)** | Supabase; fabricante do relógio, que é a origem | Até desconectar ou retirar |
| **Coach (pode ter saúde)** | O que a pessoa escreve, plano, treinos e recuperação recentes | Responder | **Consentimento específico** | Anthropic (EUA), sem nome e sem e-mail | Até limpar ou excluir |
| Mensagens | Texto | Conversa | Contrato | Supabase | Até excluir a conta de quem escreveu |
| Eventos | Presença, check-in. A posição é conferida e não gravada | Inscrição e pontos | Contrato | Quem organiza vê nome e presença | Até excluir |
| Pagamento | Valor, situação, número do pedido. Nunca o cartão | Entregar e devolver | Contrato e obrigação legal | Stripe, lojas | Prazo fiscal [advogado e contador] |
| Moderação | Conteúdo denunciado, decisão, contestação | Segurança | Legítimo interesse e obrigação legal | Equipe do ZELLA | 180 dias o conteúdo; depois só a decisão |
| Registro de acesso | Identificador, IP, data e hora, mudança de senha, exportação e exclusão | Lei e segurança | **Obrigação legal (Marco Civil, art. 15)** | Ninguém, salvo ordem judicial | 6 meses, também depois da exclusão |
| Robôs | Dados do navegador e da conexão | Impedir contas falsas | Legítimo interesse | Cloudflare | Definido pela Cloudflare [conferir contrato] |
| Falhas do app | Tipo do erro, tela, versão. Sem a pessoa | Consertar | Não é dado pessoal | Equipe | 30 dias |

**Fé e religião:** o app não pergunta. Se a pessoa escrever sobre isso, ou entrar numa comunidade ligada a uma igreja, o dado passa a ser sensível. A participação em comunidade aparece só para quem pode ver a comunidade.

**Consentimentos:** ficam gravados com tipo, versão do texto, data em que foi dado e data em que foi retirado. São separados dos Termos. Retirar custa os mesmos toques que dar.
