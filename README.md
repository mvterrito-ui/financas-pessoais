# Finanças Pessoais

App web de finanças pessoais: lançamentos do mês, orçamento, controle anual, patrimônio e investimentos (ações, FIIs, renda fixa, cripto e consórcios) num lugar só. É multi-tenant, e cada conta só enxerga os próprios dados por causa do Row Level Security no Postgres.

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-90%20testes-6e9f18?logo=vitest&logoColor=white)

| Tema claro | Tema escuro |
|---|---|
| ![Visão geral, tema claro](docs/screenshots/visao-geral-light.webp) | ![Visão geral, tema escuro](docs/screenshots/visao-geral-dark.webp) |

Comecei como projeto de estudo de backend (venho de QA e front-end) e hoje uso no dia a dia, no lugar das planilhas que eu mantinha. O foco é arquitetura em camadas, validação de ponta a ponta, isolamento de dados no banco e cálculos financeiros testados.

**Acesso fechado.** A instância publicada não aceita cadastro. Para explorar, rode localmente com um projeto Supabase de teste e o usuário de demonstração (veja [Rodando localmente](#rodando-localmente)).

## Funcionalidades

**Caixa**
- **Lançamentos:** entradas e saídas do mês, compra parcelada, gastos em dólar ou euro e importação de fatura OFX/CSV sem duplicar (pelo FITID do banco).
- **Recorrências:** salário, aluguel e assinaturas que podem ser pausadas, puladas, reajustadas a partir de um mês e finalizadas. Cada mês vira uma previsão que você confirma, podendo ajustar o valor.
- **Controle anual:** os 12 meses por categoria, comparando o planejado com o realizado. Cada grupo pode ter meta em % da receita.
- **Orçamento:** fatias livres (nome e % das entradas). Cada saída cai numa fatia, que mostra quanto já foi usado e quanto resta.
- **Relatórios:** entradas e saídas por mês, saldo de cada mês e gastos por grupo, tudo convertido para real.

**Patrimônio**
- Foto mensal de cada bem em BRL, USD ou EUR. Ações, FIIs, renda fixa, cripto e consórcios entram sozinhos; o resto é manual.
- Gráfico de evolução do total e um gráfico por investimento.
- Cada mês fechado é convertido pela cotação de fechamento daquele mês, então o passado não muda quando o dólar muda.
- Um cron diário grava o fechamento do mês de todas as contas, mesmo sem ninguém abrir o app.
- **Projeção:** juros compostos a partir do CDI atual ou de uma taxa escolhida, com aporte mensal e horizonte de até 30 anos.

**Investimentos**
- **Ações (B3 e exterior) e FIIs:** carteira com preço médio e cotação ao vivo.
- **Renda fixa e cripto:** em cada mês você informa o valor aplicado e o valor atual. O mês seguinte começa com os valores do anterior, e o lucro ou prejuízo sai da diferença.
- **Consórcios:** parcelas pagas, reajustes que não alteram o que já foi pago e saldo devedor mês a mês a partir do custo total da carta.

**Geral**
- Tema claro, escuro ou do sistema; layout próprio para celular; instalável na tela inicial (PWA).
- Backup da conta em JSON com um clique.

## Telas

As imagens seguem o tema do seu GitHub (claro ou escuro). Todas usam o usuário de demonstração, com dados fictícios.

<table>
  <tr>
    <td width="50%"><b>Lançamentos</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/fluxo-dark.webp">
        <img alt="Lançamentos do mês" src="docs/screenshots/fluxo-light.webp">
      </picture>
    </td>
    <td width="50%"><b>Controle anual</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/anual-dark.webp">
        <img alt="Controle anual por categoria" src="docs/screenshots/anual-light.webp">
      </picture>
    </td>
  </tr>
  <tr>
    <td><b>Relatórios</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/relatorios-dark.webp">
        <img alt="Relatórios de entradas e saídas" src="docs/screenshots/relatorios-light.webp">
      </picture>
    </td>
    <td><b>Orçamento</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/orcamento-dark.webp">
        <img alt="Orçamento por fatias" src="docs/screenshots/orcamento-light.webp">
      </picture>
    </td>
  </tr>
  <tr>
    <td><b>Patrimônio</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/patrimonio-dark.webp">
        <img alt="Patrimônio mês a mês" src="docs/screenshots/patrimonio-light.webp">
      </picture>
    </td>
    <td><b>Projeção</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/projecao-dark.webp">
        <img alt="Projeção do patrimônio" src="docs/screenshots/projecao-light.webp">
      </picture>
    </td>
  </tr>
  <tr>
    <td><b>Consórcios</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/consorcios-dark.webp">
        <img alt="Consórcios com saldo devedor" src="docs/screenshots/consorcios-light.webp">
      </picture>
    </td>
    <td><b>No celular</b><br>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/visao-geral-mobile-dark.webp">
        <img alt="Visão geral no celular" src="docs/screenshots/visao-geral-mobile-light.webp" width="49%">
      </picture>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/patrimonio-mobile-dark.webp">
        <img alt="Patrimônio no celular" src="docs/screenshots/patrimonio-mobile-light.webp" width="49%">
      </picture>
    </td>
  </tr>
</table>

## Stack

| Camada | Tecnologia |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript |
| Banco e login | Supabase: Postgres, Auth com cookies (`@supabase/ssr`) e Row Level Security |
| Validação | Zod, no corpo de toda rota |
| Interface | Tailwind CSS 4 com tokens de tema, componentes próprios no estilo shadcn, ícones Lucide |
| Testes | Vitest, nas funções de cálculo |
| Deploy | Vercel (região São Paulo), com cron diário |
| Dados de mercado | Yahoo Finance (ações e FIIs), Banco Central e BrasilAPI (CDI), Frankfurter/BCE (câmbio) |

## Arquitetura

Monolito com todos os módulos seguindo o mesmo caminho, do banco à tela:

```
migration (SQL + RLS) → schema (Zod) → repo (único acesso ao banco)
  → service (regra de negócio, carimba o tenant) → rota /api → client (React)
```

```
src/
  app/              páginas (client components) e rotas /api
  server/<módulo>/  *.schema.ts, *.repo.ts, *.service.ts e *.calc.ts
  components/       ui/ (base), shared/ (entre telas), layout/
  lib/              sessão, tema, cotação, utilitários
supabase/migrations 28 migrations em SQL puro, aplicadas em ordem
```

- **Cálculo separado de I/O.** Parcelas, saldo devedor, posição mensal, projeção, orçamento e conversão de moeda ficam em arquivos `*.calc.ts`, sem banco nem rede. O mesmo código roda no servidor e no navegador (prévia de parcelas, projeção) e é o que tem teste.
- **Dinheiro em centavos.** Parcelas são geradas em centavos inteiros, e a última absorve a diferença do arredondamento. Somas mensais são arredondadas a cada passo.
- **Datas no fuso de Brasília.** O "mês atual" e o "hoje" vêm de `America/Sao_Paulo`, não do UTC do servidor. Isso evita virar o mês às 21h do último dia.
- **Câmbio com reserva.** A cotação é buscada no servidor, com cache, em três fontes em sequência. O histórico de fechamento mensal vem numa chamada só, e o patrimônio de cada mês usa a cotação daquele mês.
- **Escritas idempotentes.** Fotos do patrimônio e lançamentos mensais usam upsert por chave única. Confirmar uma recorrência duas vezes ou importar a mesma fatura de novo não duplica nada.

## Segurança

- **Isolamento no banco.** Cada usuário é um tenant, criado por gatilho junto com a conta. Toda tabela tem RLS por tenant, e as políticas valem só para usuários logados.
- **Tenant definido no servidor.** O `tenant_id` sai da sessão, nunca do corpo da requisição. O Zod descarta qualquer campo não previsto, então o cliente não consegue gravar em outra conta.
- **Rotas fechadas.** As páginas são cascas estáticas; os dados só saem pelas rotas `/api`, que exigem sessão. A sessão expira 12 horas depois do login.
- **Chave de administrador restrita.** A `service_role` é usada só no cron de fechamento e em scripts locais, nunca no navegador. O cron exige um segredo, comparado em tempo constante, e não roda se ele não estiver configurado.
- **Segredos fora do git.** Credenciais ficam em `.env.local`; dados reais, backups e scripts de importação pessoal estão no `.gitignore`.

## Rodando localmente

Requisitos: Node 20 ou mais e um projeto no [Supabase](https://supabase.com) (o plano gratuito serve). Use um projeto de teste, não o de produção.

```bash
# 1. dependências
npm install

# 2. variáveis de ambiente em .env.local
#    NEXT_PUBLIC_SUPABASE_URL=...
#    NEXT_PUBLIC_SUPABASE_ANON_KEY=...
#    SUPABASE_SERVICE_ROLE_KEY=...   (seed do demo e cron)
#    CRON_SECRET=...                 (opcional, só pro cron de fechamento)

# 3. banco: aplique os arquivos de supabase/migrations/ em ordem
#    (SQL Editor do Supabase ou psql)

# 4. usuário de demonstração com dados fictícios. O cadastro é fechado,
#    então é assim que se cria um login. E-mail e senha aparecem no terminal.
npm run seed:demo -- --sim

# 5. app em http://localhost:3000
npm run dev
```

Para escolher a senha do demo: `DEMO_SENHA=suasenha npm run seed:demo -- --sim`. Para recriar os dados sem trocar a senha: `npm run seed:demo -- --sim --manter-senha`.

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | modo desenvolvimento |
| `npm test` | testes (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | build de produção |
| `npm run seed:demo -- --sim` | cria ou recria o usuário de demonstração |
| `npm run backup` | `pg_dump` do banco inteiro para `backups/` (precisa de `SUPABASE_DB_URL`) |

---

Projeto pessoal, sem relação com nenhuma instituição citada. Não é recomendação de investimento.
