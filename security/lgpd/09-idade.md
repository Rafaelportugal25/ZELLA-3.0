# Menores de idade: opções

> **MINUTA: revisar com advogado.** Escrita em 28/12/2026 a partir do que o código faz. Onde está escrito `[preencher]`, falta uma informação que só o responsável tem.

## Decisão já tomada pelo fundador

**Só maiores de 18 anos.** Está implementada: o cadastro pede a data, o servidor recusa quem tem menos, e a mesma pessoa não consegue tentar de novo com outra data. Conta sem data não vê ninguém.

## O problema que sobra

A data é digitada pela própria pessoa. As fontes consultadas ([Brasil de Fato](https://www.brasildefato.com.br/2026/03/17/eca-digital-comeca-a-valer-nesta-terca-confira-principais-pontos/), [Demarest](https://www.demarest.com.br/wp-content/uploads/2026/03/Cartilha-ECA-Digital_V2.pdf)) dizem que o ECA Digital, em vigor desde 17/03/2026, **não aceita a simples autodeclaração**. A ANPD publicou [orientações sobre como aferir a idade](https://www.gov.br/anpd/pt-br/assuntos/eca-digital/mecanismos-confiaveis-de-afericao-de-idade-orientacoes-preliminares.pdf); parece haver versão final de dezembro de 2026, que não foi possível abrir. Contas de até 16 anos em redes sociais devem ser ligadas a um responsável.

## Opções

| | A favor | Contra |
| --- | --- | --- |
| **A. Só 18+, com verificação por uma empresa** (documento ou rosto) | Mais perto do que a lei pede. Evita toda a parte de responsáveis | Custo por cadastro; afasta gente; mais um dado sensível circulando (peça que a empresa responda só "maior: sim ou não") |
| **B. Só 18+, com o sinal de idade da loja** (Apple, Google) | Grátis, sem documento | Só no app de celular; depende de a loja oferecer no Brasil; o site fica de fora |
| **C. Só 18+, com a data digitada** (como hoje) | Pronto | **Pelo que lemos, não basta** para abrir ao público |
| **D. Aceitar de 16 ou menos, com responsável** | Mais público, combina com escolinhas | Conta ligada ao responsável, supervisão, regras de publicidade e perfil. Meses de trabalho e muito mais risco |

**Recomendação:** ficar em 18+ e fazer A para abrir ao público, com B quando existir no celular. Até lá, só teste fechado com adultos convidados que você conhece.

**O código já está pronto para trocar:** um único lugar decide (`app.age_ok`); mudar o ajuste `age_proof` para `verified` fecha o app para quem não provou.
