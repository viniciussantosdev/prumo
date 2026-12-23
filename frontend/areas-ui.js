(() => {
    const originalCash = pageRenderers["fluxo-caixa"];
    let goalRecords = [];
    let editingGoalId = null;

    const esc = escapeHTML;
    const money = value => esc(formatMoney(value));

    function num(value) {
        const n = Number(value);
        return Number.isFinite(n) ? n : 0;
    }

    function percentage(value) {
        return num(value).toLocaleString("pt-BR", {
            maximumFractionDigits: 1
        }) + "%";
    }

    function metric(label, value, color) {
        return `
            <article class="area-metric area-${color}">
                <span>${esc(label)}</span>
                <strong>${money(value)}</strong>
            </article>
        `;
    }

    function metrics(items) {
        return `
            <div class="area-metrics">
                ${items.map(item => metric(...item)).join("")}
            </div>
        `;
    }

    function banner(title, description) {
        return `
            <section class="area-banner">
                <h2>${esc(title)}</h2>
                <p>${esc(description)}</p>
            </section>
        `;
    }

    function progress(percent, color, label) {
        const width = Math.max(0, Math.min(100, num(percent)));

        return `
            <div
                class="area-track area-${color}"
                role="progressbar"
                aria-label="${esc(label)}"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="${width}"
                aria-valuetext="${esc(percentage(percent))}"
            >
                <span style="width:${width}%"></span>
            </div>
        `;
    }

    async function dashboardData() {
        const { year, month } = selectedPeriod();

        return PrumoAPI.request(
            `/dashboard/companies/${currentCompanyId}/details` +
            `?year=${year}&month=${month}`
        );
    }

    /* FLUXO DE CAIXA */

    pageRenderers["fluxo-caixa"] = async function () {
        if (!currentCompanyId) return requiresCompany();

        const data = await dashboardData();
        const current = data.current;
        const existing = await originalCash();

        return `
            <div class="area-ui">
                ${banner(
                    "Fluxo de caixa",
                    `Movimentação de ${data.company_name} · ${current.period}`
                )}

                ${metrics([
                    ["Entradas recebidas", current.income_received, "green"],
                    ["Saídas pagas", current.expenses_paid, "orange"],
                    [
                        "Fluxo realizado",
                        current.cash_flow,
                        num(current.cash_flow) < 0 ? "red" : "blue"
                    ],
                    ["A pagar", current.expenses_pending, "yellow"]
                ])}

                ${existing}
            </div>
        `;
    };

    /* LANÇAMENTOS */

    pageRenderers["lancamentos"] = async function () {
        if (!currentCompanyId) return requiresCompany();

        const entries = periodEntries(await loadEntries());

        const income = entries
            .filter(item => item.kind === "income")
            .reduce((sum, item) => sum + num(item.amount), 0);

        const expenses = entries
            .filter(item => item.kind === "expense")
            .reduce((sum, item) => sum + num(item.amount), 0);

        const cards = entries.map(item => {
            const isIncome = item.kind === "income";
            const color = isIncome ? "green" : "orange";

            return `
                <article class="area-card area-${color}">
                    <div class="area-card-header">
                        <span class="area-badge">
                            ${isIncome ? "Receita" : "Despesa"}
                        </span>

                        <span class="area-status ${
                            item.paid ? "area-green" : "area-yellow"
                        }">
                            ${item.paid ? "Concluído" : "Pendente"}
                        </span>
                    </div>

                    <h3>${esc(item.description)}</h3>

                    <strong class="area-value">
                        ${money(item.amount)}
                    </strong>

                    <p>${esc(item.category)}</p>
                    <p>${esc(formatDate(item.entry_date))}</p>
                </article>
            `;
        }).join("");

        return `
            <div class="area-ui">
                ${banner(
                    "Lançamentos financeiros",
                    "Receitas e despesas do mês selecionado."
                )}

                ${metrics([
                    ["Receitas registradas", income, "green"],
                    ["Despesas registradas", expenses, "orange"]
                ])}

                <section class="area-section">
                    <h3>Movimentações do mês</h3>

                    <div class="area-grid">
                        ${cards || emptyState("Nenhum lançamento neste mês.")}
                    </div>
                </section>
            </div>
        `;
    };

    /* ORÇAMENTOS */

    pageRenderers["orcamentos"] = async function () {
        if (!currentCompanyId) return requiresCompany();

        const { value } = selectedPeriod();

        const response = await PrumoAPI.request(
            `/budgets?month=${encodeURIComponent(value)}`
        );

        const budgets = companyEntries(
            Array.isArray(response) ? response : []
        );

        const planned = budgets.reduce(
            (sum, item) => sum + num(item.planned_amount), 0
        );

        const actual = budgets.reduce(
            (sum, item) => sum + num(item.actual_amount), 0
        );

        const cards = budgets.map(item => {
            const percent = num(item.percent_used);
            const color = percent > 100
                ? "red"
                : percent === 100
                    ? "blue"
                    : "green";

            return `
                <article class="area-card area-${color}">
                    <div class="area-card-header">
                        <h3>${esc(item.category)}</h3>

                        <span class="area-badge">
                            ${esc(percentage(percent))}
                        </span>
                    </div>

                    <div class="area-details">
                        <div>
                            <span>Planejado</span>
                            <strong>${money(item.planned_amount)}</strong>
                        </div>

                        <div>
                            <span>Realizado</span>
                            <strong>${money(item.actual_amount)}</strong>
                        </div>
                    </div>

                    ${progress(
                        percent,
                        color,
                        `Utilização de ${item.category}`
                    )}

                    <p>
                        ${percent > 100
                            ? `Acima do planejado em ${money(
                                item.over_budget_amount
                            )}`
                            : "Dentro do valor planejado."
                        }
                    </p>
                </article>
            `;
        }).join("");

        return `
            <div class="area-ui">
                ${banner(
                    "Orçamentos",
                    "Compare os gastos registrados com o planejamento."
                )}

                ${metrics([
                    ["Planejado nas categorias", planned, "blue"],
                    ["Realizado nas categorias", actual, "orange"]
                ])}

                <div class="area-grid">
                    ${cards || emptyState("Nenhum orçamento neste mês.")}
                </div>
            </div>
        `;
    };

    /* EMPRESAS */

    pageRenderers["empresas"] = async function () {
        const cards = companies.map(company => {
            const selected = Number(company.id) === currentCompanyId;

            return `
                <article class="area-card area-${selected ? "blue" : "purple"}">
                    <div class="area-card-header">
                        <span class="area-badge">
                            ${selected ? "Selecionada" : "Disponível"}
                        </span>
                    </div>

                    <h3>${esc(company.name)}</h3>

                    <p>
                        Perfil tributário
                        <strong>${esc(company.tax_profile || "Não informado")}</strong>
                    </p>

                    <div class="area-actions">
                        <button
                            type="button"
                            class="secondary-button"
                            data-area-company="${Number(company.id)}"
                        >
                            Abrir visão geral
                        </button>

                        ${currentUser.role === "cliente" ? `
                            <a
                                class="secondary-button"
                                href="/cadastro.html?company_id=${Number(company.id)}"
                            >
                                Editar cadastro
                            </a>
                        ` : ""}
                    </div>
                </article>
            `;
        }).join("");

        return `
            <div class="area-ui">
                ${banner(
                    "Empresas",
                    "Consulte as empresas disponíveis no seu perfil."
                )}

                <div class="area-grid">
                    ${cards || emptyState("Nenhuma empresa disponível.")}
                </div>
            </div>
        `;
    };

    /* METAS */

    function goalCard(goal) {
        const complete = num(goal.saved_amount) >= num(goal.target_amount);
        const color = complete ? "green" : "purple";

        return `
            <article class="area-card area-${color}">
                <div class="area-card-header">
                    <h3>${esc(goal.title)}</h3>

                    <span class="area-badge">
                        ${complete ? "Concluída" : "Em andamento"}
                    </span>
                </div>

                <div class="area-details">
                    <div>
                        <span>Objetivo</span>
                        <strong>${money(goal.target_amount)}</strong>
                    </div>

                    <div>
                        <span>Guardado</span>
                        <strong>${money(goal.saved_amount)}</strong>
                    </div>

                    <div>
                        <span>Restante</span>
                        <strong>${money(goal.remaining_amount)}</strong>
                    </div>
                </div>

                ${progress(
                    goal.progress_percent,
                    color,
                    `Progresso de ${goal.title}`
                )}

                <p>${esc(percentage(goal.progress_percent))} concluído</p>
                <p>Prazo · ${esc(formatDate(goal.deadline))}</p>

                <p>
                    Estimativa mensal ·
                    <strong>
                        ${goal.monthly_saving == null
                            ? "Sem estimativa"
                            : money(goal.monthly_saving)
                        }
                    </strong>
                </p>

                ${currentUser.role === "cliente" ? `
                    <div class="area-actions">
                        <button
                            type="button"
                            class="secondary-button"
                            data-area-edit="${Number(goal.id)}"
                        >
                            Editar
                        </button>

                        <button
                            type="button"
                            class="area-delete"
                            data-area-delete="${Number(goal.id)}"
                        >
                            Excluir
                        </button>
                    </div>
                ` : ""}
            </article>
        `;
    }

    pageRenderers["metas"] = async function () {
        if (!currentCompanyId) return requiresCompany();

        const response = await PrumoAPI.request("/goals");

        goalRecords = companyEntries(
            Array.isArray(response) ? response : []
        );

        return `
            <div class="area-ui">
                ${banner(
                    "Metas financeiras",
                    "Acompanhe e atualize os objetivos da empresa."
                )}

                ${currentUser.role === "cliente" ? `
                    <div class="area-actions">
                        <button
                            type="button"
                            class="primary-button"
                            data-area-new
                        >
                            Nova meta
                        </button>
                    </div>
                ` : ""}

                <div class="area-grid">
                    ${goalRecords.map(goalCard).join("") ||
                        emptyState("Nenhuma meta cadastrada.")}
                </div>

                <p id="areaGoalFeedback" role="status"></p>

                <dialog id="areaGoalDialog" class="area-dialog">
                    <form id="areaGoalForm" class="stack-form">
                        <h2 id="areaGoalTitle">Meta financeira</h2>

                        <label>
                            Nome da meta
                            <input name="title" maxlength="150" required>
                        </label>

                        <label>
                            Valor desejado
                            <input
                                name="target_amount"
                                type="number"
                                min="0.01"
                                max="9999999999.99"
                                step="0.01"
                                required
                            >
                        </label>

                        <label>
                            Valor guardado
                            <input
                                name="saved_amount"
                                type="number"
                                min="0"
                                max="9999999999.99"
                                step="0.01"
                                required
                            >
                        </label>

                        <label>
                            Prazo
                            <input name="deadline" type="date" required>
                        </label>

                        <p id="areaGoalError" role="status"></p>

                        <div class="area-actions">
                            <button type="submit" class="primary-button">
                                Salvar
                            </button>

                            <button
                                type="button"
                                class="secondary-button"
                                data-area-close
                            >
                                Cancelar
                            </button>
                        </div>
                    </form>
                </dialog>
            </div>
        `;
    };

    function openGoal(id = null) {
        const dialog = document.getElementById("areaGoalDialog");
        const form = document.getElementById("areaGoalForm");

        if (!dialog || !form || currentUser.role !== "cliente") return;

        const goal = id === null
            ? null
            : goalRecords.find(item => Number(item.id) === id);

        if (id !== null && !goal) return;

        editingGoalId = id;
        form.reset();

        const field = name => form.elements.namedItem(name);

        field("title").value = goal?.title || "";
        field("target_amount").value = goal?.target_amount || "";
        field("saved_amount").value = goal?.saved_amount ?? "0";
        field("deadline").value = goal?.deadline || "";

        document.getElementById("areaGoalTitle").textContent =
            goal ? "Editar meta" : "Criar meta";

        document.getElementById("areaGoalError").textContent = "";

        dialog.showModal();
    }

    document.addEventListener("click", async event => {
        const button = event.target.closest("button");
        if (!button) return;

        if (button.hasAttribute("data-area-company")) {
            companySelect.value = button.dataset.areaCompany;

            companySelect.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            window.location.hash = "#/visao-geral";
        }

        if (button.hasAttribute("data-area-new")) {
            openGoal();
        }

        if (button.hasAttribute("data-area-edit")) {
            openGoal(Number(button.dataset.areaEdit));
        }

        if (button.hasAttribute("data-area-close")) {
            document.getElementById("areaGoalDialog")?.close();
        }

        if (button.hasAttribute("data-area-delete")) {
            const id = Number(button.dataset.areaDelete);
            const goal = goalRecords.find(item => Number(item.id) === id);

            if (!goal || currentUser.role !== "cliente") return;

            if (!window.confirm(`Excluir a meta "${goal.title}"?`)) return;

            button.disabled = true;

            try {
                await PrumoAPI.request(`/goals/${id}`, {
                    method: "DELETE"
                });

                if (getRoute() === "metas") await renderPage();

            } catch (error) {
                const feedback = document.getElementById("areaGoalFeedback");

                if (feedback) feedback.textContent = error.message;

            } finally {
                button.disabled = false;
            }
        }
    });

    document.addEventListener("submit", async event => {
        const form = event.target;

        if (form.id !== "areaGoalForm") return;

        event.preventDefault();

        const dialog = document.getElementById("areaGoalDialog");
        const errorBox = document.getElementById("areaGoalError");
        const button = form.querySelector("[type='submit']");
        const fields = new FormData(form);

        const id = editingGoalId;

        const payload = {
            company_id: currentCompanyId,
            title: String(fields.get("title") || "").trim(),
            target_amount: String(fields.get("target_amount")),
            saved_amount: String(fields.get("saved_amount")),
            deadline: fields.get("deadline")
        };

        button.disabled = true;
        errorBox.textContent = "";

        try {
            await PrumoAPI.request(
                id === null ? "/goals" : `/goals/${id}`,
                {
                    method: id === null ? "POST" : "PUT",
                    body: JSON.stringify(payload)
                }
            );

            if (dialog.isConnected) {
                dialog.close();
                if (getRoute() === "metas") await renderPage();
            }

        } catch (error) {
            errorBox.textContent = error.message;

        } finally {
            button.disabled = false;
        }
    });
})();