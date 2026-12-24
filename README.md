# Prumo

**Do MEI ao patrimônio**

O Prumo é um portal demonstrativo para ajudar MEIs e pequenas empresas a organizar informações financeiras. O projeto também inclui um perfil de consultor ou contador para acompanhar empresas vinculadas.

> O Prumo está em desenvolvimento e usa dados demonstrativos. Seus cálculos não são aconselhamento fiscal, contábil ou financeiro profissional.

## Capturas de tela

Substitua os marcadores abaixo pelas URLs das imagens que você adicionar.

### Landing page

![Landing page do Prumo](prumo/docs/image/landing-page.png)

### Visão geral

![Visão geral financeira do Prumo](prumo/docs/image/visao-geral.png)

### Conexões e conversas

![Área de conexões e conversas](prumo/docs/image/conexcao-conversa.png)

## Funcionalidades

- Cadastro e autenticação para clientes e consultores.
- Cadastro de empresas e dados de perfil.
- Registro de receitas e despesas.
- Visão geral financeira e dashboards.
- Fluxo de caixa.
- Orçamentos e metas financeiras.
- Radar demonstrativo do MEI.
- Solicitações de afiliação entre empresas e consultores.
- Conversas entre perfis vinculados.

## Tecnologias

- **Frontend:** HTML, CSS e JavaScript.
- **Backend:** Python e FastAPI.
- **Banco de dados local:** SQLite.
- **Banco de dados para hospedagem:** PostgreSQL.
- **ORM:** SQLAlchemy.
- **Contêiner:** Docker e Docker Compose.
- **Hospedagem planejada:** Render.
- **Banco hospedado planejado:** Neon.

## Estrutura do projeto

```text
prumo/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   ├── repositories/
│   │   ├── schemas/
│   │   └── services/
│   ├── requirements.txt
│   └── tests/
├── frontend/
├── docs/
├── Dockerfile
├── compose.yaml
└── README.md
