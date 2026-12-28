# Progresso da missão de segurança

Para quem continuar daqui. Branch `security/hardening`.

| Fase | Situação | Onde |
| --- | --- | --- |
| 0. Mapa e ameaças | Feita | [01](01-MAPA-E-AMEACAS.md) |
| 1. Ataque | Feita | [02](02-ACHADOS.md) |
| 2. Correções | Feita no código. Falta publicar e ligar opções nos painéis | commits da branch |
| 2B. Criptografia | Chaves de relógios prontas e provadas. Saúde e rotas esperam aprovação (KMS, pago) | [03](03-CRIPTOGRAFIA-E-CHAVES.md) |
| 3. LGPD e ECA Digital | Minutas prontas. Falta advogado | [lgpd/](lgpd/README.md) |
| 4. BLA | Testado. **Não aplicar** | [Relatório](RELATORIO-FINAL.md) |
| 5. Detecção e recuperação | Feita, menos alerta de erros de login (pede plano pago) | [Manual](MANUAL-DE-CRISE.md) |
| 6. Segundo ataque | Feito por quem não participou das correções: nenhuma crítica ou alta, 2 médias corrigidas | [02](02-ACHADOS.md) |

## Nada foi para produção

Tudo está só no computador de trabalho. Para publicar, **junto e nesta ordem**: migrações `20270101…` a `20270104…`, funções (`delete-account`, `wearables`, `coach` e tudo que usa `_shared/admin.ts`), site. O site antigo não consegue baixar os dados com o banco novo, porque agora a senha é pedida: não deixe um sem o outro.

Este material conta falhas em detalhe e o repositório é público. **Publique a correção antes, ou no mesmo dia, de enviar esta pasta.**

## Como repetir as provas

```bash
npm run db:start && npm run db:reset
npm run db:test          # banco: papéis, ataques, prazos
npm test                 # regras do app, Coach, cofre
npm run e2e              # demonstração
npm run e2e:real         # contas de verdade no servidor local (uns 15 minutos)
scripts/restore-test.sh  # a cópia do banco abre e é igual
```

Rode `db:reset` antes de `db:test`: contas deixadas pelos testes do navegador confundem as contagens.
