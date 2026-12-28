# Progresso da missão de segurança

Para quem continuar daqui. Branch `security/hardening`.

| Fase | Situação | Onde |
| --- | --- | --- |
| 0. Mapa e ameaças | Feita | [01](01-MAPA-E-AMEACAS.md) |
| 1. Ataque | Feita | [02](02-ACHADOS.md) |
| 2. Correções | Feita no código. No ar. Falta ligar opções nos painéis | commits |
| 2B. Criptografia | Chaves de relógios prontas e provadas. Saúde e rotas esperam aprovação (KMS, pago) | [03](03-CRIPTOGRAFIA-E-CHAVES.md) |
| 3. LGPD e ECA Digital | Minutas prontas. Falta advogado | [lgpd/](lgpd/README.md) |
| 4. BLA | Testado. **Não aplicar** | [Relatório](RELATORIO-FINAL.md) |
| 5. Detecção e recuperação | Feita, menos alerta de erros de login (pede plano pago) | [Manual](MANUAL-DE-CRISE.md) |
| 6. Segundo ataque | Feito por quem não participou das correções: nenhuma crítica ou alta, 2 médias corrigidas | [02](02-ACHADOS.md) |

## Publicado em 28/12/2026

Migrações `20270101…` a `20270104…`, as funções `delete-account`, `wearables`, `coach` e `payments`, e o site. O que foi conferido no ar está em "Provas", no [relatório](RELATORIO-FINAL.md). As migrações agora não podem mais ser editadas: mudança no banco é sempre um arquivo novo.

Este material conta falhas em detalhe e o repositório é público. **Nos próximos achados, publique a correção antes de escrever sobre ela aqui.**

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
