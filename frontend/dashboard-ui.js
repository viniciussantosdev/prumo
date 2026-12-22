(() => {
    const colors = [
        "#257de0",
        "#00b894",
        "#f4ab35",
        "#e76f51",
        "#a78bfa",
        "#ec79a8"
    ];


    function numeric(value) {
        const number = Number(value);

        return Number.isFinite(number) ? number : 0;
    }


    function monthLabel(period) {
        const [year, month] = period.split("-").map(Number);

        return new Date(year, month - 1, 1)
            .toLocaleDateString("pt-BR", {
                month: "short",
                year: "2-digit"
            })
            .replace(".", "");
    }


    function changeLabel(value) {
        if (value === null || value === undefined) {
            return "Sem histórico no mês anterior";
        }

        const number = numeric(value);

        if (number === 0) {
            return "Igual ao mês anterior";
        }

        const sign = number > 0 ? "+" : "−";

        return `${sign} ${formatMoney(Math.abs(number))} vs. mês anterior`;
    }


    function dashboardMetric(label, value, change, className = "") {
        return `
            <article class="metric-card">
                <span class="metric-label">
                    ${escapeHTML(label)}
                </span>

                <strong class="metric-value ${className}">
                    ${escapeHTML(formatMoney(value))}
                </strong>

                <small class="dashboard-comparison">
                    ${escapeHTML(changeLabel(change))}
                </small>
            </article>
        `;
    }


    function renderSeries(series) {
        const maximum = Math.max(
            1,
            ...series.flatMap(item => [
                numeric(item.income_received),
                numeric(item.expenses_paid)
            ])
        );

        const columns = series.map(item => {
            const income = numeric(item.income_received);
            const expense = numeric(item.expenses_paid);

            const incomeHeight = income / maximum * 100;
            const expenseHeight = expense / maximum * 100;

            const description = [
                monthLabel(item.period),
                `Recebido ${formatMoney(income)}`,
                `Pago ${formatMoney(expense)}`
            ].join(" · ");

            return `
                <button
                    type="button"
                    class="chart-column"
                    data-period="${escapeHTML(item.period)}"
                    title="${escapeHTML(description)}"
                    aria-label="${escapeHTML(description)}"
                >
                    <span class="chart-bars">
                        <span
                            class="chart-bar income-bar"
                            style="height: ${incomeHeight}%"
                        ></span>

                        <span
                            class="chart-bar expense-bar"
                            style="height: ${expenseHeight}%"
                        ></span>
                    </span>

                    <span class="chart-month">
                        ${escapeHTML(monthLabel(item.period))}
                    </span>
                </button>
            `;
        }).join("");

        return `
            <section class="panel dashboard-panel">
                <h3>Movimentação dos últimos 6 meses</h3>

                <div class="chart-legend">
                    <span>
                        <i class="legend-dot income-bar"></i>
                        Recebido
                    </span>

                    <span>
                        <i class="legend-dot expense-bar"></i>
                        Pago
                    </span>
                </div>

                <div class="monthly-chart">
                    ${columns}
                </div>

                <p class="dashboard-hint">
                    Clique em um mês para selecionar o período.
                </p>
            </section>
        `;
    }


    function renderCategories(categories) {
        const expenses = categories.filter(
            item => numeric(item.actual_amount) > 0
        );

        if (!expenses.length) {
            return `
                <section class="panel dashboard-panel">
                    <h3>Despesas por categoria</h3>

                    <p class="muted">
                        Nenhuma despesa registrada neste mês.
                    </p>
                </section>
            `;
        }

        const total = expenses.reduce(
            (sum, item) => sum + numeric(item.actual_amount),
            0
        );

        let position = 0;

        const segments = expenses.map((item, index) => {
            const start = position;

            position += numeric(item.actual_amount) / total * 100;

            return `${colors[index % colors.length]} ${start}% ${position}%`;
        }).join(", ");

        const legend = expenses.map((item, index) => `
            <div class="category-row">
                <span class="category-name">
                    <i
                        class="legend-dot"
                        style="background: ${colors[index % colors.length]}"
                    ></i>

                    ${escapeHTML(item.category)}
                </span>

                <strong>
                    ${escapeHTML(
                        numeric(item.share_percent).toLocaleString("pt-BR")
                    )}%
                </strong>
            </div>
        `).join("");

        return `
            <section class="panel dashboard-panel">
                <h3>Despesas por categoria</h3>

                <div
                    class="category-donut"
                    style="background: conic-gradient(${segments})"
                    role="img"
                    aria-label="Distribuição das despesas por categoria"
                >
                    <div class="donut-center">
                        <small>Total</small>

                        <strong>
                            ${escapeHTML(formatMoney(total))}
                        </strong>
                    </div>
                </div>

                <div class="category-legend">
                    ${legend}
                </div>
            </section>
        `;
    }


    function renderBudgets(categories) {
        if (!categories.length) {
            return `
                <section class="panel">
                    <h3>Orçamento versus realizado</h3>
                    <p class="muted">Nenhum dado neste período.</p>
                </section>
            `;
        }

        const rows = categories.map(item => {
            const actual = numeric(item.actual_amount);

            const planned = item.planned_amount === null
                ? null
                : numeric(item.planned_amount);

            const percent = planned && planned > 0
                ? actual / planned * 100
                : null;

            const width = percent === null
                ? 0
                : Math.min(100, Math.max(0, percent));

            const exceeded = numeric(item.over_budget_amount) > 0;

            const status = percent === null
                ? "Sem orçamento"
                : `${percent.toLocaleString("pt-BR", {
                    maximumFractionDigits: 1
                })}%`;

            return `
                <div class="budget-chart-row">
                    <div class="budget-chart-label">
                        <strong>${escapeHTML(item.category)}</strong>

                        <span class="${exceeded ? "budget-over" : "muted"}">
                            ${escapeHTML(status)}
                        </span>
                    </div>

                    <div class="budget-track">
                        <div
                            class="budget-fill ${exceeded ? "over" : ""}"
                            style="width: ${width}%"
                        ></div>
                    </div>

                    <small class="muted">
                        ${escapeHTML(formatMoney(actual))}
                        realizado ·
                        ${planned === null
                            ? "Sem valor planejado"
                            : escapeHTML(formatMoney(planned)) + " planejado"
                        }
                    </small>
                </div>
            `;
        }).join("");

        return `
            <section class="panel">
                <h3>Orçamento versus realizado</h3>
                ${rows}
            </section>
        `;
    }


    async function renderDetailedDashboard() {
        const companyId = document.getElementById("companySelect").value;
        const period = document.getElementById("monthSelect").value;

        if (!companyId || !period) {
            return `
                <div class="empty-state">
                    Selecione uma empresa e um período para visualizar o dashboard.
                </div>
            `;
        }

        const [year, month] = period.split("-").map(Number);

        const data = await PrumoAPI.request(
            `/dashboard/companies/${companyId}/details?year=${year}&month=${month}`
        );

        const current = data.current;
        const changes = data.changes;

        return `
            <section class="page-heading">
                <h2>Dashboard financeiro</h2>

                <p>
                    ${escapeHTML(data.company_name)}
                    · ${escapeHTML(monthLabel(current.period))}
                </p>
            </section>

            <section class="card-grid">

                ${dashboardMetric(
                    "Faturamento registrado",
                    current.revenue_recorded,
                    changes?.revenue
                )}

                ${dashboardMetric(
                    "Receitas recebidas",
                    current.income_received,
                    changes
                        ? numeric(current.income_received)
                            - numeric(data.previous.income_received)
                        : null,
                    "positive"
                )}

                ${dashboardMetric(
                    "Despesas pagas",
                    current.expenses_paid,
                    changes?.expenses,
                    "negative"
                )}

                ${dashboardMetric(
                    "Fluxo de caixa",
                    current.cash_flow,
                    changes?.cash_flow,
                    numeric(current.cash_flow) < 0
                        ? "negative"
                        : "positive"
                )}

            </section>

            <div class="dashboard-grid">
                ${renderSeries(data.series)}
                ${renderCategories(data.categories)}
            </div>

            ${renderBudgets(data.categories)}

            <section class="panel">
                <h3>Valores pendentes</h3>

                <div class="detail-list">
                    ${detailRow(
                        "Receitas a receber",
                        formatMoney(current.income_pending)
                    )}

                    ${detailRow(
                        "Despesas a pagar",
                        formatMoney(current.expenses_pending)
                    )}

                    ${detailRow(
                        "Lançamentos no mês",
                        current.entries_count
                    )}
                </div>
            </section>

            <section class="panel">
                <h3>Como interpretar</h3>

                <p class="muted">
                    ${escapeHTML(data.explanation)}
                </p>
            </section>
        `;
    }


    pageRenderers.dashboards = renderDetailedDashboard;


    document.addEventListener("click", event => {
        const button = event.target.closest(
            ".chart-column[data-period]"
        );

        if (!button) return;

        const monthSelect = document.getElementById("monthSelect");

        monthSelect.value = button.dataset.period;

        monthSelect.dispatchEvent(
            new Event("change", { bubbles: true })
        );
    });
})();