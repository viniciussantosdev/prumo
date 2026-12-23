(() => {
    const originalOverview = renderOverview;

    const palette = [
        "#257de0",
        "#00b894",
        "#f4ab35",
        "#f47735",
        "#e878a6",
        "#a78bfa"
    ];

    function number(value) {
        const result = Number(value);
        return Number.isFinite(result) ? result : 0;
    }

    function money(value) {
        return escapeHTML(formatMoney(value));
    }

    function monthName(period) {
        const [year, month] = period.split("-").map(Number);

        return new Date(year, month - 1, 1)
            .toLocaleDateString("pt-BR", {
                month: "short"
            })
            .replace(".", "");
    }

    function card(label, value, description, color, symbol) {
        return `
            <article class="ov-metric ov-${color}">
                <div class="ov-metric-top">
                    <span>${escapeHTML(label)}</span>
                    <span class="ov-symbol" aria-hidden="true">
                        ${symbol}
                    </span>
                </div>

                <strong>${money(value)}</strong>

                <small>${escapeHTML(description)}</small>
            </article>
        `;
    }

    function renderTrend(series) {
        const max = Math.max(
            1,
            ...series.flatMap(item => [
                number(item.income_received),
                number(item.expenses_paid)
            ])
        );

        const columns = series.map(item => {
            const income = number(item.income_received);
            const expenses = number(item.expenses_paid);

            const incomeHeight = income / max * 100;
            const expenseHeight = expenses / max * 100;

            const description = [
                item.period,
                `Recebido ${formatMoney(income)}`,
                `Pago ${formatMoney(expenses)}`
            ].join(" · ");

            return `
                <button
                    type="button"
                    class="ov-month"
                    data-period="${escapeHTML(item.period)}"
                    title="${escapeHTML(description)}"
                    aria-label="${escapeHTML(description)}"
                >
                    <span class="ov-bars">
                        <span
                            class="ov-bar ov-income"
                            style="height: ${incomeHeight}%"
                        ></span>

                        <span
                            class="ov-bar ov-expense"
                            style="height: ${expenseHeight}%"
                        ></span>
                    </span>

                    <span class="ov-month-label">
                        ${escapeHTML(monthName(item.period))}
                    </span>
                </button>
            `;
        }).join("");

        return `
            <section class="ov-panel">
                <div class="ov-panel-heading">
                    <div>
                        <h3>Evolução financeira</h3>
                        <p>Recebimentos e pagamentos em 6 meses</p>
                    </div>
                </div>

                <div class="ov-legend">
                    <span><i class="ov-dot ov-dot-green"></i> Recebido</span>
                    <span><i class="ov-dot ov-dot-orange"></i> Pago</span>
                </div>

                <div class="ov-chart">
                    ${columns}
                </div>

                <p class="ov-caption">
                    Selecione um mês para consultar o período.
                </p>
            </section>
        `;
    }

    function renderCategories(categories) {
        const sorted = categories
            .filter(item => number(item.actual_amount) > 0)
            .sort((a, b) =>
                number(b.actual_amount) - number(a.actual_amount)
            );

        const total = sorted.reduce(
            (sum, item) => sum + number(item.actual_amount),
            0
        );

        if (!total) {
            return `
                <section class="ov-panel">
                    <h3>Despesas por categoria</h3>
                    <p class="ov-caption">
                        Nenhuma despesa registrada no período.
                    </p>
                </section>
            `;
        }

        const groups = sorted.slice(0, 5);

        if (sorted.length > 5) {
            groups.push({
                category: "Outras",
                actual_amount: sorted.slice(5).reduce(
                    (sum, item) => sum + number(item.actual_amount),
                    0
                )
            });
        }

        let position = 0;

        const segments = groups.map((item, index) => {
            const start = position;
            position += number(item.actual_amount) / total * 100;

            return `${palette[index]} ${start}% ${position}%`;
        }).join(", ");

        const rows = groups.map((item, index) => {
            const percent = number(item.actual_amount) / total * 100;

            return `
                <div class="ov-category-row">
                    <span class="ov-category-name">
                        <i
                            class="ov-dot"
                            style="background: ${palette[index]}"
                        ></i>
                        ${escapeHTML(item.category)}
                    </span>

                    <strong>
                        ${percent.toLocaleString("pt-BR", {
                            maximumFractionDigits: 1
                        })}%
                    </strong>
                </div>
            `;
        }).join("");

        return `
            <section class="ov-panel">
                <h3>Despesas por categoria</h3>

                <p class="ov-caption">
                    Inclui despesas pagas e pendentes.
                </p>

                <div
                    class="ov-donut"
                    style="background: conic-gradient(${segments})"
                    aria-hidden="true"
                >
                    <div class="ov-donut-center">
                        <span>Despesas</span>
                        <strong>${groups.length}</strong>
                        <small>grupos</small>
                    </div>
                </div>

                <div class="ov-category-list">
                    ${rows}
                </div>
            </section>
        `;
    }

    function renderAlerts(current, categories) {
        const alerts = [];

        if (number(current.income_pending) > 0) {
            alerts.push({
                type: "blue",
                title: "Recebimentos pendentes",
                text: `${formatMoney(current.income_pending)} a receber.`
            });
        }

        if (number(current.expenses_pending) > 0) {
            alerts.push({
                type: "yellow",
                title: "Pagamentos pendentes",
                text: `${formatMoney(current.expenses_pending)} a pagar.`
            });
        }

        const overBudget = categories.filter(
            item => number(item.over_budget_amount) > 0
        );

        for (const item of overBudget.slice(0, 3)) {
            alerts.push({
                type: "red",
                title: `Orçamento excedido · ${item.category}`,
                text: `${formatMoney(item.over_budget_amount)} acima do planejado.`
            });
        }

        if (number(current.cash_flow) < 0) {
            alerts.push({
                type: "red",
                title: "Fluxo de caixa negativo",
                text: "Os pagamentos superaram os recebimentos no período."
            });
        }

        if (!alerts.length) {
            alerts.push({
                type: "green",
                title: "Sem alertas financeiros nesta visão",
                text: "Nenhuma pendência ou excesso de orçamento identificado."
            });
        }

        return `
            <section class="ov-panel">
                <h3>Alertas do período</h3>

                <div class="ov-alert-list">
                    ${alerts.map(alert => `
                        <article class="ov-alert ov-alert-${alert.type}">
                            <strong>${escapeHTML(alert.title)}</strong>
                            <p>${escapeHTML(alert.text)}</p>
                        </article>
                    `).join("")}
                </div>
            </section>
        `;
    }

    function renderShortcuts() {
        const shortcuts = [
            ["lancamentos", "Lançamentos", "Receitas e despesas", "blue"],
            ["orcamentos", "Orçamentos", "Planejado e realizado", "yellow"],
            ["metas", "Metas", "Objetivos financeiros", "purple"],
            ["radar-mei", "Radar do MEI", "Acompanhar faturamento", "green"]
        ];

        return `
            <section class="ov-shortcuts">
                <h3>Acesso rápido</h3>

                <div class="ov-shortcut-grid">
                    ${shortcuts.map(([route, title, description, color]) => `
                        <a
                            class="ov-shortcut ov-${color}"
                            href="#/${route}"
                        >
                            <strong>${escapeHTML(title)}</strong>
                            <span>${escapeHTML(description)}</span>
                        </a>
                    `).join("")}
                </div>
            </section>
        `;
    }

    pageRenderers["visao-geral"] = async function () {
        const company = selectedCompany();

        if (!company) {
            return originalOverview();
        }

        const { year, month } = selectedPeriod();

        const data = await PrumoAPI.request(
            `/dashboard/companies/${company.id}/details` +
            `?year=${year}&month=${month}`
        );

        const current = data.current;

        const firstName = String(currentUser.name || "")
            .trim()
            .split(/\s+/)[0] || "usuário";

        const cashColor = number(current.cash_flow) < 0
            ? "red"
            : "blue";

        return `
            <div class="prumo-overview">

                <section class="ov-welcome">
                    <div>
                        <span class="ov-eyebrow">RESUMO FINANCEIRO</span>
                        <h2>Olá, ${escapeHTML(firstName)}</h2>

                        <p>
                            Acompanhe os números de
                            <strong>${escapeHTML(data.company_name)}</strong>
                            no período selecionado.
                        </p>
                    </div>

                    <span class="ov-period">
                        ${escapeHTML(current.period)}
                    </span>
                </section>

                <div class="ov-metrics">
                    ${card(
                        "Faturamento",
                        current.revenue_recorded,
                        "Receitas registradas",
                        "blue",
                        "↗"
                    )}

                    ${card(
                        "Recebimentos",
                        current.income_received,
                        "Valores recebidos",
                        "green",
                        "↓"
                    )}

                    ${card(
                        "Despesas pagas",
                        current.expenses_paid,
                        "Valores pagos",
                        "orange",
                        "↑"
                    )}

                    ${card(
                        "Fluxo de caixa",
                        current.cash_flow,
                        "Recebido menos pago",
                        cashColor,
                        "↔"
                    )}
                </div>

                <div class="ov-analytics">
                    ${renderTrend(data.series)}
                    ${renderCategories(data.categories)}
                </div>

                ${renderAlerts(current, data.categories)}

                ${renderShortcuts()}

                <p class="ov-caption">
                    ${escapeHTML(data.explanation)}
                </p>

            </div>
        `;
    };

    document.addEventListener("click", event => {
        const button = event.target.closest(".ov-month");

        if (!button) return;

        const input = document.getElementById("monthSelect");

        input.value = button.dataset.period;

        input.dispatchEvent(
            new Event("change", { bubbles: true })
        );
    });
})();