![Licença MIT](https://img.shields.io/badge/Licença-MIT-yellow.svg)

# BEM-portal

## Requisitos

- Node.js 20+

### Acesso ao Infisical

Para usar `npm run dev:infisical`, confira os requisitos abaixo.

- [CLI do Infisical](https://infisical.com/docs/cli/overview) instalada.
- Acesso à organização **G2BC** no Infisical Cloud (US).
- Permissão para ler os segredos da raiz (`/`) do ambiente `dev` no projeto `BEM-portal`.

Se ainda não tiver acesso, peça à equipe responsável pela G2BC um convite para
a organização e a permissão de leitura no projeto. Para trabalhar com o `.env`
local, você pode pular essa configuração.

## Setup do Projeto

### 1️⃣ Clonar o repositório

```bash
git clone git@github.com:G2BC/BEM-portal.git
cd BEM-portal
```

### 2️⃣ Instalar dependências

```bash
npm install
```

### 3️⃣ Rodar em desenvolvimento

#### Com arquivo local

Se ainda não tiver um `.env`, copie `.env.sample` para `.env` na raiz do projeto.
Preencha as variáveis e inicie o Vite.

```bash
npm run dev
```

#### Com Infisical

No primeiro acesso, execute `infisical login` e escolha Infisical Cloud (US)
e a organização G2BC. O arquivo `.infisical.yaml` vincula a CLI ao projeto
`BEM-portal`. O comando abaixo carrega as variáveis da raiz de `dev`
a cada inicialização, sem exigir um arquivo `.env`.

```bash
npm run dev:infisical
```

### Variáveis de ambiente

O Vite incorpora as variáveis `VITE_*` ao frontend durante o build. Esses valores são públicos.
Use apenas uma chave pública em `VITE_API_KEY`.

### Produção

O workflow CD autentica no Infisical via OIDC e lê a raiz de `prod`.
Antes da primeira publicação, configure o acesso seguindo a
[documentação do Infisical para GitHub Actions](https://infisical.com/docs/integrations/cicd/githubactions).

1. No GitHub, restrinja o ambiente `production` à branch `main` e às tags de release confiáveis.
2. No Infisical, crie uma Machine Identity com leitura apenas da raiz de `prod` no projeto
   `BEM-portal`. Configure o OIDC com os seguintes valores.
   - Discovery URL e issuer — `https://token.actions.githubusercontent.com`
   - Audience — `https://github.com/G2BC`
   - Subject — `repo:G2BC/BEM-portal:environment:production`
3. Em **Settings → Environments → production → Environment variables**, salve o ID
   da Machine Identity em `INFISICAL_IDENTITY_ID`.

O CD exporta as variáveis da raiz de `prod` para um `.env.production` temporário.
O BuildKit monta o arquivo apenas durante `npm run build`. O workflow remove o arquivo
do runner ao final, inclusive se o build falhar.

Para adicionar uma variável pública, cadastre-a no Infisical com o prefixo `VITE_`
e use `import.meta.env.VITE_NOME` no frontend. O CD e o Dockerfile recebem o arquivo
inteiro. Se a variável for obrigatória, inclua-a na validação de `vite.config.ts`,
que já exige `VITE_SITE_URL`, `VITE_API_URL`, `VITE_API_KEY` e `VITE_ROBOTS`.

Para recompilar a versão em produção, execute o CD na `main` com `refresh` marcado
e a tag em branco. Para publicar uma tag específica, informe a tag e deixe
`refresh` desmarcado.

### Cenário do Make para o BEM

Publique primeiro uma release com este Dockerfile e estes workflows. A atualização
recompila a tag em execução, que precisa aceitar o arquivo de produção do BuildKit.

1. Crie um cenário novo e importe o blueprint do BEM-portal fornecido separadamente.
2. Crie um webhook exclusivo com **JSON pass-through** e **Get request headers** ativados.
   Cadastre a URL no Infisical em BEM-portal, ambiente `prod`, caminho `/`.
3. Configure uma chave de assinatura própria para esse webhook. No módulo HMAC,
   substitua apenas `SUBSTITUIR_BEM_PORTAL` pela chave. Mantenha o filtro seguinte intacto.
4. Crie um [token fine-grained do GitHub](https://github.com/settings/personal-access-tokens/new)
   para G2BC, limitado a `BEM-portal`, com **Actions → Read and write**.
   No módulo HTTP, crie uma credencial de API Key no cabeçalho `Authorization`
   com o valor `Bearer <token>`. Guarde o token apenas na credencial do Make.
5. Salve e ative o cenário. Ele aceita eventos assinados `secrets.modified`
   de até cinco minutos da raiz de `prod` do BEM-portal e envia
   `{"ref":"main","inputs":{"refresh":true}}` ao workflow `cd.yml`.

Após 30 segundos sem novos eventos, o CD recompila a tag em uso sem atualizar
`latest`. O deploy é interrompido se a versão em produção mudar durante o build.

Reiniciar o Nginx reaproveita os arquivos já compilados.

### ⚠️ Mantenha as regras de Lint e Formatação

Para garantir a consistência e a qualidade do código neste projeto, **antes de mesclar uma PR**, certifique-se de que seu código passou nas ferramentas de lint e formatação (`eslint` e `prettier`) durante a execução da action de CI.

### 🛠️ Dicas

Rode `npm run lint:fix` e `npm run prettier:format` antes de commitar.

## 📄 Licença

Distribuído sob a Licença MIT. Veja `LICENSE` para mais informações.
