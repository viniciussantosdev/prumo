(() => {
    const originalRadar = renderMeiRadar;

    function numeric(value) {
        const number = Number(value);
        return Number.isFinite(number) ? number : 0;
    }

    function percentLabel(value) {
        return numeric(value).toLocaleString("pt-BR", {
            maximumFractionDigits: 2
        }) + "%";
    }

    function boundedPercent(value) {
        return Math.max(0, Math.min(100, numeric(value)));
    }

    function money(value) {
        return escapeHTML(formatMoney(value));
    }

    function metricCard(label, value, color, description) {
        return `
            <article class="plan-metric plan-${color}">
                <span class="plan-label">
                    ${escapeHTML(label)}
                </span>

                <strong>${money(value)}</strong>

                <small>${escapeHTML(description)}</small>
            </article>
        `;
    }

    function progressBar(percent, color, label) {
        const width = boundedPercent(percent);

        return `
            <div
                class="plan-track plan-${color}"
                role="progressbar"
                aria-label="${escapeHTML(label)}"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="${width}"
                aria-valuetext="${escapeHTML(percentLabel(percent))}"
            >
                <span style="width: ${width}%"></span>
            </div>
        `;
    }

    function statusInfo(status) {
        const states = {
            normal: {
                label: "Normal",
                color: "green"
            },
            atencao: {
                label: "Atenção",
                color: "yellow"
            },
            limite_atingido: {
                label: "Limite atingido",
                color: "red"
            },
            limite_ultrapassado: {
                label: "Limite ultrapassado",
                color: "red"
            }
        };

        return states[status] || {
            label: "Status indisponível",
            color: "blue"
        };
    }

    /* RADAR DO MEI */

    pageRenderers["radar-mei"] = async function () {
        const company = selectedCompany();

        if (
            !company ||
            String(company.tax_profile).trim().toUpperCase() !== "MEI"
        ) {
            return originalRadar();
        }

        const { year } = selectedPeriod();

        const data = await PrumoAPI.request(
            `/mei-radar/${company.id}?year=${year}`
        );

        const status = statusInfo(data.status);

        const projection = data.estimated_revenue == null
            ? "Sem estimativa"
            : formatMoney(data.estimated_revenue);

        return `
            <div class="plan-ui">

                <section class="plan-banner">
                    <div>
                        <span class="plan-eyebrow">
                            ACOMPANHAMENTO FISCAL
                        </span>

                        <h2>Radar do MEI</h2>

                        <p>
                            ${escapeHTML(data.company_name)}
                            · Ano ${year}
                        </p>
                    </div>

                    <span
                        class="plan-badge plan-${status.color}"
                    >
                        ${escapeHTML(status.label)}
                    </span>
                </section>

                <div class="plan-metrics">
                    ${metricCard(
                        "Faturamento registrado",
                        data.recorded_revenue,
                        "blue",
                        "Receitas do ano"
                    )}

                    ${metricCard(
                        "Limite parametrizado",
                        data.annual_limit,
                        "purple",
                        "Parâmetro cadastrado"
                    )}

                    ${metricCard(
                        "Valor restante",
                        data.remaining_amount,
                        "green",
                        "Até o limite parametrizado"
                    )}

                    ${metricCard(
                        "Projeção anual",
                        data.estimated_revenue,
                        "orange",
                        "Estimativa demonstrativa"
                    )}
                </div>

                ${
                    data.estimated_revenue == null
                        ? `
                            <p class="plan-note">
                                Projeção anual sem estimativa
                                disponível para este período.
                            </p>
                        `
                        : ""
                }

                <section class="plan-panel">
                    <div class="plan-panel-heading">
                        <div>
                            <h3>Utilização do limite</h3>

                            <p>
                                Faturamento registrado em relação
                                ao limite cadastrado.
                            </p>
                        </div>

                        <strong class="plan-percent plan-${status.color}">
                            ${escapeHTML(percentLabel(data.used_percent))}
                        </strong>
                    </div>

                    ${progressBar(
                        data.used_percent,
                        status.color,
                        "Utilização do limite do MEI"
                    )}

                    <div class="plan-details">
                        <div>
                            <span>Registrado</span>
                            <strong>${money(data.recorded_revenue)}</strong>
                        </div>

                        <div>
                            <span>Limite</span>
                            <strong>${money(data.annual_limit)}</strong>
                        </div>
                    </div>

                    ${
                        numeric(data.excess_amount) > 0
                            ? `
                                <p class="plan-warning">
                                    Valor acima do parâmetro
                                    ${money(data.excess_amount)}.
                                </p>
                            `
                            : ""
                    }
                </section>

                <section class="plan-panel">
                    <h3>Parâmetros e informações</h3>

                    <div class="plan-details">
                        <div>
                            <span>Status de revisão</span>
                            <strong>
                                ${escapeHTML(data.review_status)}
                            </strong>
                        </div>

                        <div>
                            <span>Vigência inicial</span>
                            <strong>
                                ${escapeHTML(formatDate(data.valid_from))}
                            </strong>
                        </div>

                        <div>
                            <span>Vigência final</span>
                            <strong>
                                ${escapeHTML(formatDate(data.valid_until))}
                            </strong>
                        </div>

                        <div>
                            <span>Receitas consideradas</span>
                            <strong>
                                ${escapeHTML(data.entries_count)}
                            </strong>
                        </div>

                        <div>
                            <span>Fonte</span>
                            <strong>${escapeHTML(data.source)}</strong>
                        </div>
                    </div>

                    <p class="plan-note">
                        ${escapeHTML(data.explanation)}
                    </p>

                    <p class="plan-note">
                        Os parâmetros demonstrativos precisam
                        de revisão profissional. Projeções são
                        estimativas de acompanhamento.
                    </p>
                </section>

            </div>
        `;
    };

    /* METAS FINANCEIRAS */

    function goalCard(goal) {
        const percent = numeric(goal.progress_percent);

        const complete =
            numeric(goal.saved_amount) >= numeric(goal.target_amount);

        const color = complete ? "green" : "purple";

        const monthly = goal.monthly_saving == null
            ? "Sem estimativa disponível"
            : formatMoney(goal.monthly_saving);

        return `
            <article class="plan-panel plan-goal">
                <div class="plan-panel-heading">
                    <div>
                        <span class="plan-eyebrow">
                            OBJETIVO FINANCEIRO
                        </span>

                        <h3>${escapeHTML(goal.title)}</h3>
                    </div>

                    <span class="plan-badge plan-${color}">
                        ${complete ? "Concluída" : "Em andamento"}
                    </span>
                </div>

                <div class="plan-goal-values">
                    <div>
                        <span>Guardado</span>
                        <strong class="plan-text-green">
                            ${money(goal.saved_amount)}
                        </strong>
                    </div>

                    <div>
                        <span>Objetivo</span>
                        <strong>${money(goal.target_amount)}</strong>
                    </div>
                </div>

                <div class="plan-progress-label">
                    <span>Progresso</span>

                    <strong>
                        ${escapeHTML(percentLabel(percent))}
                    </strong>
                </div>

                ${progressBar(
                    percent,
                    color,
                    `Progresso da meta ${goal.title}`
                )}

                <div class="plan-details">
                    <div>
                        <span>Valor restante</span>
                        <strong>
                            ${money(goal.remaining_amount)}
                        </strong>
                    </div>

                    <div>
                        <span>Prazo</span>
                        <strong>
                            ${escapeHTML(formatDate(goal.deadline))}
                        </strong>
                    </div>

                    <div>
                        <span>Estimativa mensal</span>
                        <strong class="plan-text-blue">
                            ${escapeHTML(monthly)}
                        </strong>
                    </div>
                </div>

                <p class="plan-note">
                    ${escapeHTML(
                        goal.explanation ||
                        "Estimativa baseada nos dados da meta."
                    )}
                </p>
            </article>
        `;
    }

    function goalForm() {
        if (currentUser.role !== "cliente") {
            return "";
        }

        return `
            <section class="plan-panel">
                <span class="plan-eyebrow">
                    NOVO OBJETIVO
                </span>

                <h3>Criar meta financeira</h3>

                <form
                    id="goalForm"
                    class="stack-form plan-form"
                >
                    <label>
                        Nome da meta

                        <input
                            name="title"
                            maxlength="120"
                            placeholder="Ex.: Comprar equipamento"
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
        `;
    }

    pageRenderers["metas"] = async function () {
        if (!currentCompanyId) {
            return requiresCompany();
        }

        const response = await PrumoAPI.request("/goals");

        const goals = companyEntries(
            Array.isArray(response) ? response : []
        );

        const completed = goals.filter(goal =>
            numeric(goal.saved_amount) >= numeric(goal.target_amount)
        ).length;

        return `
            <div class="plan-ui">

                <section class="plan-banner">
                    <div>
                        <span class="plan-eyebrow">
                            PLANEJAMENTO
                        </span>

                        <h2>Metas financeiras</h2>

                        <p>
                            Acompanhe objetivos, valores e prazos
                            da empresa selecionada.
                        </p>
                    </div>
                </section>

                <div class="plan-metrics plan-metrics-two">
                    <article class="plan-metric plan-purple">
                        <span class="plan-label">
                            Metas cadastradas
                        </span>

                        <strong>${goals.length}</strong>

                        <small>Objetivos da empresa</small>
                    </article>

                    <article class="plan-metric plan-green">
                        <span class="plan-label">
                            Metas concluídas
                        </span>

                        <strong>${completed}</strong>

                        <small>Objetivos alcançados</small>
                    </article>
                </div>

                <div class="plan-goal-grid">
                    ${
                        goals.length
                            ? goals.map(goalCard).join("")
                            : emptyState("Nenhuma meta cadastrada.")
                    }
                </div>

                ${goalForm()}

            </div>
        `;
    };
})();