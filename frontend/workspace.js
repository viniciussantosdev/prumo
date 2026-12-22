const shell = document.getElementById("workspaceShell");
const boot = document.getElementById("bootMessage");

const navigation = document.getElementById("sideNavigation");
const content = document.getElementById("pageContent");

const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");

const companySelect = document.getElementById("companySelect");
const monthSelect = document.getElementById("monthSelect");

const userBadge = document.getElementById("userBadge");


let currentUser = null;
let companies = [];
let currentCompanyId = null;
let renderVersion = 0;


const icons = {
    overview: `
        <rect x="3" y="3" width="7" height="7" rx="1"/>
        <rect x="14" y="3" width="7" height="7" rx="1"/>
        <rect x="3" y="14" width="7" height="7" rx="1"/>
        <rect x="14" y="14" width="7" height="7" rx="1"/>
    `,

    dashboard: `
        <path d="M4 20V10"/>
        <path d="M10 20V4"/>
        <path d="M16 20v-7"/>
        <path d="M22 20H2"/>
    `,

    cash: `
        <path d="M3 7h17"/>
        <path d="m16 3 4 4-4 4"/>
        <path d="M21 17H4"/>
        <path d="m8 13-4 4 4 4"/>
    `,

    entries: `
        <path d="M6 3h12v18H6z"/>
        <path d="M9 8h6"/>
        <path d="M9 12h6"/>
        <path d="M9 16h4"/>
    `,

    budget: `
        <rect x="3" y="5" width="18" height="15" rx="2"/>
        <path d="M3 10h18"/>
        <path d="M8 15h4"/>
    `,

    goals: `
        <circle cx="12" cy="12" r="9"/>
        <circle cx="12" cy="12" r="5"/>
        <circle cx="12" cy="12" r="1"/>
    `,

    radar: `
        <circle cx="12" cy="12" r="9"/>
        <circle cx="12" cy="12" r="5"/>
        <path d="M12 12 19 5"/>
    `,

    companies: `
        <path d="M4 21V4h12v17"/>
        <path d="M16 9h4v12"/>
        <path d="M7 8h2"/>
        <path d="M11 8h2"/>
        <path d="M7 12h2"/>
        <path d="M11 12h2"/>
        <path d="M9 21v-5h4v5"/>
        <path d="M2 21h20"/>
    `
};


const pages = [
    {
        route: "visao-geral",
        title: "Visão geral",
        icon: "overview",
        description: "Acesso rápido ao seu espaço financeiro."
    },
    {
        route: "dashboards",
        title: "Dashboards",
        icon: "dashboard",
        description: "Indicadores financeiros do período."
    },
    {
        route: "fluxo-caixa",
        title: "Fluxo de caixa",
        icon: "cash",
        description: "Acompanhe entradas e saídas realizadas."
    },
    {
        route: "lancamentos",
        title: "Lançamentos",
        icon: "entries",
        description: "Consulte receitas e despesas registradas."
    },
    {
        route: "orcamentos",
        title: "Orçamentos",
        icon: "budget",
        description: "Compare valores planejados e realizados."
    },
    {
        route: "metas",
        title: "Metas financeiras",
        icon: "goals",
        description: "Acompanhe seus objetivos financeiros."
    },
    {
        route: "radar-mei",
        title: "Radar do MEI",
        icon: "radar",
        description: "Acompanhe o faturamento anual estimado."
    },
    {
        route: "empresas",
        title: "Empresas",
        icon: "companies",
        description: "Consulte as empresas disponíveis para seu perfil."
    }
];


function getRoute() {
    const route = window.location.hash
        .replace(/^#\/?/, "")
        .split("?")[0];

    return pages.some(page => page.route === route)
        ? route
        : "visao-geral";
}


function iconHTML(name) {
    return `
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            ${icons[name] || ""}
        </svg>
    `;
}


function renderNavigation() {
    const activeRoute = getRoute();

    navigation.innerHTML = pages.map(page => `
        <a
            href="#/${page.route}"
            class="side-item ${
                page.route === activeRoute ? "active" : ""
            }"
            aria-label="${escapeHTML(page.title)}"
            ${
                page.route === activeRoute
                    ? 'aria-current="page"'
                    : ""
            }
        >

            <span class="side-icon">
                ${iconHTML(page.icon)}
            </span>

            <span class="side-tooltip">
                ${escapeHTML(page.title)}
            </span>

        </a>
    `).join("");
}


function getCurrentMonth() {
    const now = new Date();

    const year = now.getFullYear();

    const month = String(now.getMonth() + 1)
        .padStart(2, "0");

    return `${year}-${month}`;
}


function selectedPeriod() {
    const value = monthSelect.value || getCurrentMonth();

    const [year, month] = value.split("-").map(Number);

    return { year, month, value };
}


function selectedCompany() {
    return companies.find(
        company => Number(company.id) === currentCompanyId
    );
}


function companyStorageKey() {
    return `prumo_company_id:${currentUser.id}`;
}


function setupCompanySelect() {
    companySelect.innerHTML = `
        <option value="">
            Selecionar empresa
        </option>
    `;

    for (const company of companies) {
        const option = document.createElement("option");

        option.value = company.id;
        option.textContent = company.name;

        companySelect.appendChild(option);
    }

    const savedId = Number(
        sessionStorage.getItem(companyStorageKey())
    );

    const savedCompany = companies.find(
        company => Number(company.id) === savedId
    );

    currentCompanyId = savedCompany
        ? Number(savedCompany.id)
        : companies.length
            ? Number(companies[0].id)
            : null;

    companySelect.value = currentCompanyId
        ? String(currentCompanyId)
        : "";

    companySelect.disabled = companies.length === 0;
}


function heading(title, description) {
    return `
        <section class="page-heading">

            <h2>${escapeHTML(title)}</h2>

            <p>${escapeHTML(description)}</p>

        </section>
    `;
}


function metric(label, value, type = "") {
    return `
        <article class="metric-card">

            <span class="metric-label">
                ${escapeHTML(label)}
            </span>

            <strong class="metric-value ${type}">
                ${escapeHTML(value)}
            </strong>

        </article>
    `;
}


function emptyState(message) {
    return `
        <div class="empty-state">
            ${escapeHTML(message)}
        </div>
    `;
}


function notice(message) {
    return `
        <div class="notice">
            ${escapeHTML(message)}
        </div>
    `;
}


function detailRow(label, value) {
    return `
        <div class="detail-row">

            <span>${escapeHTML(label)}</span>

            <strong>${escapeHTML(value)}</strong>

        </div>
    `;
}


function table(headers, rows) {
    if (!rows.length) {
        return emptyState("Nenhum registro encontrado.");
    }

    return `
        <div class="table-wrap">

            <table class="data-table">

                <thead>
                    <tr>
                        ${headers.map(header => `
                            <th scope="col">
                                ${escapeHTML(header)}
                            </th>
                        `).join("")}
                    </tr>
                </thead>

                <tbody>
                    ${rows.map(row => `
                        <tr>
                            ${row.map(cell => `
                                <td>${escapeHTML(cell)}</td>
                            `).join("")}
                        </tr>
                    `).join("")}
                </tbody>

            </table>

        </div>
    `;
}


function companyEntries(entries) {
    return entries.filter(
        entry => Number(entry.company_id) === currentCompanyId
    );
}


function periodEntries(entries) {
    const { value } = selectedPeriod();

    return entries.filter(
        entry => String(entry.entry_date || "").startsWith(value)
    );
}


function requiresCompany() {
    return `
        ${emptyState(
            "Nenhuma empresa está selecionada ou disponível."
        )}

        <div class="inline-actions" style="margin-top: 15px">

            <a
                class="secondary-button"
                href="#/empresas"
            >
                Ver empresas
            </a>

        </div>
    `;
}


/* VISÃO GERAL */

async function renderOverview() {
    const company = selectedCompany();

    const firstName = String(currentUser.name || "")
        .trim()
        .split(/\s+/)[0] || "usuário";

    const cards = pages
        .filter(page => page.route !== "visao-geral")
        .map(page => `
            <a
                class="navigation-card"
                href="#/${page.route}"
            >

                <h3>${escapeHTML(page.title)}</h3>

                <p>${escapeHTML(page.description)}</p>

            </a>
        `).join("");

    return `
        ${heading(
            `Olá, ${firstName}`,
            "Escolha uma área para continuar."
        )}

        <section class="panel">

            <h3>Empresa selecionada</h3>

            ${
                company
                    ? `
                        <div class="detail-list">

                            ${detailRow(
                                "Empresa",
                                company.name
                            )}

                            ${detailRow(
                                "Perfil tributário",
                                company.tax_profile || "Não informado"
                            )}

                        </div>
                    `
                    : requiresCompany()
            }

        </section>

        <section class="navigation-grid">
            ${cards}
        </section>
    `;
}


/* DASHBOARD */

async function renderDashboard() {
    const { year, month } = selectedPeriod();

    const data = await PrumoAPI.request(
        `/dashboard?year=${year}&month=${month}`
    );

    return `
        ${heading(
            "Dashboard financeiro",
            "Indicadores consolidados do período selecionado."
        )}

        ${notice(
            "Esta visão utiliza o dashboard consolidado da API para as empresas às quais seu perfil tem acesso."
        )}

        <section class="card-grid">

            ${metric(
                "Faturamento registrado",
                formatMoney(data.revenue_recorded)
            )}

            ${metric(
                "Entradas recebidas",
                formatMoney(data.income_received),
                "positive"
            )}

            ${metric(
                "Despesas pagas",
                formatMoney(data.expenses_paid),
                "negative"
            )}

            ${metric(
                "Fluxo de caixa",
                formatMoney(data.cash_flow)
            )}

        </section>

        <section class="panel">

            <h3>Detalhes do período</h3>

            <div class="detail-list">

                ${detailRow(
                    "Início",
                    formatDate(data.start_date)
                )}

                ${detailRow(
                    "Fim",
                    formatDate(data.end_date)
                )}

                ${detailRow(
                    "Lançamentos",
                    data.entries_count ?? "—"
                )}

                ${detailRow(
                    "Receitas pendentes",
                    formatMoney(data.income_pending)
                )}

                ${detailRow(
                    "Despesas pendentes",
                    formatMoney(data.expenses_pending)
                )}

            </div>

        </section>

        <section class="panel">

            <h3>Como interpretar</h3>

            <p class="muted">
                Faturamento representa as receitas registradas.
                O fluxo de caixa considera as entradas recebidas
                e as despesas pagas no período.
                Esses indicadores não representam necessariamente lucro.
            </p>

        </section>
    `;
}


/* LANÇAMENTOS */

async function loadEntries() {
    const data = await PrumoAPI.request("/entries");

    if (!Array.isArray(data)) {
        throw new Error("Formato inesperado na lista de lançamentos.");
    }

    return companyEntries(data);
}


async function renderEntries() {
    if (!currentCompanyId) {
        return requiresCompany();
    }

    const entries = await loadEntries();

    const rows = entries.map(entry => [
        formatDate(entry.entry_date),
        entry.description,
        entry.category,
        entry.kind === "income" ? "Receita" : "Despesa",
        formatMoney(entry.amount),
        entry.paid ? "Concluído" : "Pendente"
    ]);

    return `
        ${heading(
            "Lançamentos financeiros",
            "Histórico de receitas e despesas da empresa selecionada."
        )}

        <section class="panel">

            <h3>Histórico de lançamentos</h3>

            ${table(
                [
                    "Data",
                    "Descrição",
                    "Categoria",
                    "Tipo",
                    "Valor",
                    "Situação"
                ],
                rows
            )}

        </section>
    `;
}


/* FLUXO DE CAIXA */

async function renderCashFlow() {
    if (!currentCompanyId) {
        return requiresCompany();
    }

    const entries = periodEntries(await loadEntries());

    const completed = entries.filter(entry => entry.paid);

    const rows = completed.map(entry => [
        formatDate(entry.entry_date),
        entry.description,
        entry.kind === "income" ? "Entrada" : "Saída",
        formatMoney(entry.amount)
    ]);

    return `
        ${heading(
            "Fluxo de caixa",
            "Movimentações concluídas da empresa no período."
        )}

        ${notice(
            "A lista utiliza a data registrada no lançamento. Se a data efetiva de pagamento for diferente, ela ainda não aparece separadamente."
        )}

        <section class="panel">

            <h3>Movimentações realizadas</h3>

            ${table(
                [
                    "Data",
                    "Descrição",
                    "Movimento",
                    "Valor"
                ],
                rows
            )}

        </section>
    `;
}


/* ORÇAMENTOS */

async function renderBudgets() {
    if (!currentCompanyId) {
        return requiresCompany();
    }

    const { value } = selectedPeriod();

    const data = await PrumoAPI.request(
        `/budgets?month=${encodeURIComponent(value)}`
    );

    const budgets = companyEntries(
        Array.isArray(data) ? data : []
    );

    const rows = budgets.map(budget => [
        budget.category,
        formatMoney(budget.planned_amount),
        formatMoney(budget.actual_amount),
        budget.percent_used == null
            ? "—"
            : `${Number(budget.percent_used).toLocaleString("pt-BR")}%`
    ]);

    return `
        ${heading(
            "Orçamentos",
            "Compare o planejamento com os gastos registrados."
        )}

        <section class="panel">

            <h3>Planejado versus realizado</h3>

            ${table(
                [
                    "Categoria",
                    "Planejado",
                    "Realizado",
                    "Utilização"
                ],
                rows
            )}

        </section>
    `;
}


/* METAS */

async function renderGoals() {
    if (!currentCompanyId) {
        return requiresCompany();
    }

    const data = await PrumoAPI.request("/goals");

    const goals = companyEntries(
        Array.isArray(data) ? data : []
    );

    const goalCards = goals.map(goal => {

        const percent = Number(goal.progress_percent || 0);

        const width = Math.max(
            0,
            Math.min(100, percent)
        );

        return `
            <section class="panel">

                <h3>
                    ${escapeHTML(goal.title)}
                </h3>

                <div class="detail-list">

                    ${detailRow(
                        "Objetivo",
                        formatMoney(goal.target_amount)
                    )}

                    ${detailRow(
                        "Guardado",
                        formatMoney(goal.saved_amount)
                    )}

                    ${detailRow(
                        "Prazo",
                        formatDate(goal.deadline)
                    )}

                </div>

                <div class="progress-track">

                    <div
                        class="progress-fill"
                        style="width: ${width}%"
                    ></div>

                </div>

                <p class="muted">

                    ${escapeHTML(
                        percent.toLocaleString("pt-BR")
                    )}% concluído

                </p>

                <p style="margin-top: 10px">

                    Estimativa mensal

                    <strong>
                        ${escapeHTML(
                            formatMoney(goal.monthly_saving)
                        )}
                    </strong>

                </p>

                <p class="muted" style="margin-top: 8px">

                    ${escapeHTML(
                        goal.explanation ||
                        "Estimativa baseada nos dados da meta."
                    )}

                </p>

            </section>
        `;

    }).join("");

    const form = currentUser.role === "cliente"
        ? `
            <section class="panel">

                <h3>Criar meta</h3>

                <form
                    id="goalForm"
                    class="stack-form"
                >

                    <label>
                        Nome da meta

                        <input
                            name="title"
                            maxlength="120"
                            required
                        >
                    </label>

                    <label>
                        Valor desejado

                        <input
                            name="target_amount"
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                        >
                    </label>

                    <label>
                        Valor já guardado

                        <input
                            name="saved_amount"
                            type="number"
                            min="0"
                            step="0.01"
                            value="0"
                            required
                        >
                    </label>

                    <label>
                        Prazo

                        <input
                            name="deadline"
                            type="date"
                            required
                        >
                    </label>

                    <button
                        type="submit"
                        class="primary-button"
                    >
                        Salvar meta
                    </button>

                    <p
                        id="goalMessage"
                        class="form-message"
                        role="status"
                    ></p>

                </form>

            </section>
        `
        : "";

    return `
        ${heading(
            "Metas financeiras",
            "Acompanhe valores, prazos e estimativas mensais."
        )}

        ${
            goalCards ||
            emptyState("Nenhuma meta cadastrada.")
        }

        ${form}
    `;
}


function bindGoalForm() {
    const form = document.getElementById("goalForm");

    if (!form) {
        return;
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const fields = new FormData(form);

        const message = document.getElementById("goalMessage");

        const button = form.querySelector(
            "button[type='submit']"
        );

        const payload = {
            company_id: currentCompanyId,
            title: String(fields.get("title")).trim(),
            target_amount: String(fields.get("target_amount")),
            saved_amount: String(fields.get("saved_amount")),
            deadline: fields.get("deadline")
        };

        button.disabled = true;

        try {
            await PrumoAPI.request("/goals", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            await renderPage();

        } catch (error) {
            message.textContent = error.message;
            message.className = "form-message error";

        } finally {
            button.disabled = false;
        }
    });
}


/* RADAR DO MEI */

async function renderMeiRadar() {
    const company = selectedCompany();

    if (!company) {
        return requiresCompany();
    }

    if (String(company.tax_profile).toUpperCase() !== "MEI") {
        return `
            ${heading(
                "Radar do MEI",
                "Acompanhamento do faturamento anual."
            )}

            ${emptyState(
                "A empresa selecionada não está cadastrada como MEI."
            )}
        `;
    }

    const { year } = selectedPeriod();

    const data = await PrumoAPI.request(
        `/mei-radar/${currentCompanyId}?year=${year}`
    );

    const percent = Number(data.used_percent || 0);

    const width = Math.max(
        0,
        Math.min(100, percent)
    );

    return `
        ${heading(
            "Radar do MEI",
            `Acompanhamento anual de ${year}.`
        )}

        ${notice(
            "Os parâmetros fiscais podem estar em revisão. Consulte a fonte e o status apresentados abaixo."
        )}

        <section class="card-grid">

            ${metric(
                "Faturamento registrado",
                formatMoney(data.recorded_revenue)
            )}

            ${metric(
                "Limite parametrizado",
                formatMoney(data.annual_limit)
            )}

            ${metric(
                "Valor restante",
                formatMoney(data.remaining_amount)
            )}

            ${metric(
                "Projeção estimada",
                formatMoney(data.estimated_revenue)
            )}

        </section>

        <section class="panel">

            <h3>Utilização do limite</h3>

            <strong>
                ${escapeHTML(
                    percent.toLocaleString("pt-BR")
                )}%
            </strong>

            <div class="progress-track">

                <div
                    class="progress-fill"
                    style="width: ${width}%"
                ></div>

            </div>

            <div class="detail-list">

                ${detailRow(
                    "Status",
                    data.status || "—"
                )}

                ${detailRow(
                    "Vigência inicial",
                    formatDate(data.valid_from)
                )}

                ${detailRow(
                    "Vigência final",
                    formatDate(data.valid_until)
                )}

                ${detailRow(
                    "Revisão",
                    data.review_status || "—"
                )}

                ${detailRow(
                    "Fonte",
                    data.source || "—"
                )}

            </div>

        </section>

        <section class="panel">

            <h3>Explicação</h3>

            <p class="muted">

                ${escapeHTML(
                    data.explanation ||
                    "A projeção é uma estimativa."
                )}

            </p>

        </section>
    `;
}


/* EMPRESAS */

async function renderCompanies() {
    const rows = companies.map(company => [
        company.name,
        company.tax_profile || "—",
        Number(company.id) === currentCompanyId
            ? "Selecionada"
            : "Disponível"
    ]);

    return `
        ${heading(
            "Empresas",
            currentUser.role === "consultor"
                ? "Empresas disponíveis para acompanhamento."
                : "Empresas disponíveis no seu perfil."
        )}

        <section class="panel">

            <h3>Empresas disponíveis</h3>

            ${
                rows.length
                    ? table(
                        [
                            "Nome",
                            "Perfil tributário",
                            "Situação"
                        ],
                        rows
                    )
                    : emptyState(
                        "Nenhuma empresa disponível para este perfil."
                    )
            }

        </section>

        ${
            currentUser.role === "consultor"
                ? notice(
                    "A busca de empresas e as solicitações de vínculo serão adicionadas nos próximos blocos."
                )
                : ""
        }
    `;
}


/* ROTEAMENTO */

const pageRenderers = {
    "visao-geral": renderOverview,
    "dashboards": renderDashboard,
    "fluxo-caixa": renderCashFlow,
    "lancamentos": renderEntries,
    "orcamentos": renderBudgets,
    "metas": renderGoals,
    "radar-mei": renderMeiRadar,
    "empresas": renderCompanies
};


async function renderPage() {
    const version = ++renderVersion;

    const route = getRoute();

    const page = pages.find(
        item => item.route === route
    );

    pageTitle.textContent = page.title;

    pageSubtitle.textContent = selectedCompany()?.name
        || "Espaço financeiro";

    document.title = `Prumo | ${page.title}`;

    renderNavigation();

    content.innerHTML = `
        <div class="empty-state">
            Carregando informações...
        </div>
    `;

    try {
        const html = await pageRenderers[route]();

        if (version !== renderVersion) {
            return;
        }

        content.innerHTML = html;

        bindGoalForm();

    } catch (error) {
        if (version !== renderVersion) {
            return;
        }

        if (error.status === 401) {
            logout();
            return;
        }

        content.innerHTML = `
            <div class="error-box" role="alert">

                ${escapeHTML(error.message)}

            </div>

            <div
                class="inline-actions"
                style="margin-top: 12px"
            >

                <button
                    id="retryButton"
                    class="secondary-button"
                    type="button"
                >
                    Tentar novamente
                </button>

            </div>
        `;

        document
            .getElementById("retryButton")
            .addEventListener("click", renderPage);
    }
}


/* SESSÃO */

function logout() {
    PrumoAPI.clearSession();

    window.location.replace("/");
}


async function initializeWorkspace() {
    if (!PrumoAPI.getToken()) {
        logout();
        return;
    }

    try {
        currentUser = await PrumoAPI.request("/auth/me");

        const result = await PrumoAPI.request(
            "/profiles/companies"
        );

        companies = Array.isArray(result)
            ? result
            : [];

        monthSelect.value = getCurrentMonth();

        setupCompanySelect();

        const firstName = String(currentUser.name || "P")
            .trim()
            .split(/\s+/)[0];

        userBadge.textContent = firstName
            .slice(0, 1)
            .toUpperCase();

        userBadge.title =
            `${currentUser.name} · ${currentUser.role}`;

        boot.hidden = true;
        shell.hidden = false;

        await renderPage();

    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            logout();
            return;
        }

        boot.innerHTML = `
            <div class="error-box">

                ${escapeHTML(error.message)}

            </div>

            <a href="/" class="secondary-button">
                Voltar ao login
            </a>
        `;
    }
}


/* EVENTOS */

window.addEventListener(
    "hashchange",
    renderPage
);


companySelect.addEventListener("change", () => {
    currentCompanyId = companySelect.value
        ? Number(companySelect.value)
        : null;

    if (currentCompanyId) {
        sessionStorage.setItem(
            companyStorageKey(),
            String(currentCompanyId)
        );
    }

    renderPage();
});


monthSelect.addEventListener("change", () => {
    if (!monthSelect.value) {
        monthSelect.value = getCurrentMonth();
    }

    renderPage();
});


document
    .getElementById("logoutButton")
    .addEventListener("click", logout);


initializeWorkspace();