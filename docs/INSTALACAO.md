# Instalação do Prumo

O Prumo é uma plataforma demonstrativa para acompanhamento financeiro
de pequenas empresas e MEIs.

## Requisitos

- Python 3.11 ou superior
- Git
- Navegador atualizado

O projeto utiliza FastAPI, SQLite, HTML, CSS e JavaScript.

O SQLite é acessado pelo Python e não exige um servidor de banco
de dados separado.

## 1. Abrir o projeto

Clone o repositório do GitHub usando a URL disponível em Code.

Abra a pasta do projeto no VS Code.

Os comandos seguintes consideram que o terminal está na raiz
do projeto, onde estão as pastas backend e frontend.

## 2. Criar o ambiente virtual

### Windows

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### Linux e macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
```

## 3. Instalar as dependências

Com o ambiente virtual ativo

```bash
python -m pip install -r backend/requirements.txt
```

## 4. Configurar a chave JWT

O Prumo utiliza a variável de ambiente PRUMO_SECRET_KEY
para assinar e verificar tokens de autenticação.

A chave deve ser aleatória e mantida em segredo.

### Windows

Execute no PowerShell

```powershell
$chaveSalva = [Environment]::GetEnvironmentVariable(
    "PRUMO_SECRET_KEY", "User"
)

if ($chaveSalva) {
    $env:PRUMO_SECRET_KEY = $chaveSalva
} else {
    $env:PRUMO_SECRET_KEY = (
        python -c "import secrets; print(secrets.token_urlsafe(32))"
    )

    [Environment]::SetEnvironmentVariable(
        "PRUMO_SECRET_KEY", $env:PRUMO_SECRET_KEY, "User"
    )
}
```

Esse comando reutiliza a chave salva no usuário Windows
ou cria uma chave quando ainda não existe uma.

### Linux e macOS

Gere uma chave na primeira configuração

```bash
export PRUMO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
```

Para novas sessões, carregue a mesma chave de um gerenciador
de segredos local.

Nunca publique a chave no GitHub.

## 5. Inicializar o banco

Para criar as tabelas e carregar o parâmetro fiscal demonstrativo

```bash
cd backend
python -m app.seed_fiscal_demo
```

A carga pode ser executada novamente sem duplicar os parâmetros
já cadastrados.

O arquivo do banco será criado em backend/data/prumo.db.

Os parâmetros fiscais de exemplo são fictícios e cobrem
o ano indicado no arquivo fixtures/fiscal_parameters.demo.json.

## 6. Criar uma conta de contador

Ainda dentro de backend

```bash
python -m app.create_advisor
```

Informe nome, e-mail e senha.

O script solicita a senha de forma oculta e cria uma conta
com perfil consultor.

Use esse comando apenas em um ambiente local autorizado.

## 7. Iniciar o servidor

Dentro de backend

```bash
python -m uvicorn app.main:app --reload
```

Acesse

- Site: http://127.0.0.1:8000/
- Swagger: http://127.0.0.1:8000/docs
- Verificação da API: http://127.0.0.1:8000/health

Para parar o servidor, pressione Ctrl+C.

## 8. Criar uma conta de empresa

1. Abra o site.
2. Clique em Criar conta.
3. Informe nome, e-mail e senha.
4. Selecione Sou empresa.
5. Entre com as credenciais cadastradas.

O cadastro público cria uma conta com perfil cliente.

## 9. Cadastrar uma empresa

No Swagger

1. Faça login em POST /auth/login com o perfil cliente.
2. Copie o access_token retornado.
3. Clique em Authorize e informe o token Bearer.
4. Consulte GET /auth/me para obter o ID do usuário.
5. Execute POST /profiles/companies.

Exemplo demonstrativo

```json
{
  "name": "Empresa Demo",
  "tax_profile": "MEI",
  "owner_id": 1
}
```

Substitua owner_id pelo ID da conta autenticada.

## 10. Vincular um contador

Com o token do cliente autorizado no Swagger, execute
POST /profiles/assignments.

Exemplo demonstrativo

```json
{
  "advisor_id": 2,
  "company_id": 1,
  "status": "ativo"
}
```

Use os IDs reais do contador e da empresa.

Depois entre no site com o perfil Sou contador.

A empresa vinculada deverá aparecer no painel do contador.

## 11. Executar os testes

Dentro de backend

```bash
python -m unittest discover -s tests -v
```

O resultado esperado termina com OK.

Os testes automatizados existentes usam dados fictícios
e bancos temporários em memória.

## 12. Resolver problemas comuns

### PRUMO_SECRET_KEY não definida

Confira se a variável está disponível no terminal que inicia
o servidor.

No Windows

```powershell
Test-Path Env:\PRUMO_SECRET_KEY
```

### Login retorna 401

Confira o e-mail, a senha e o perfil selecionado.

### API retorna 403

O usuário autenticado não possui o perfil necessário
para a operação.

### Empresa não aparece para o contador

Confira se existe um vínculo ativo em
GET /profiles/assignments.

### Radar sem parâmetro

Confira se existe um parâmetro demonstrativo para o ano
consultado.

## Segurança e limites do projeto

O Prumo é um projeto de portfólio.

As projeções e os parâmetros demonstrativos exigem revisão
profissional antes de qualquer uso fiscal real.

Não publique bancos locais, senhas ou chaves de autenticação.