(() => {
    const originalOverview = pageRenderers["visao-geral"];
    const originalCompanies = pageRenderers["empresas"];

    const esc = escapeHTML;
    const money = value => esc(formatMoney(value));

    function isAdvisor() {
        return currentUser?.role === "consultor";
    }

    function metric(label, value, color, description) {
        return `
            <article class="advisor-metric advisor-${color}">
                <span>${esc(label)}</span>
                <strong>${money(value)}</strong>
                <small>${esc(description)}</small>
            </article>
        `;
    }

    function companyCard(company) {
        const selected = Number(company.id) === currentCompanyId;

        return `
            <article class="advisor-company-card ${
                selected ? "advisor-blue" : "advisor-purple"
            }">
                <div class="advisor-card-top">
                    <span class="advisor-chip">
                        ${selected ? "Selecionada" : "Vínculo ativo"}
                    </span>
                </div>

                <h3>${esc(company.name)}</h3>

                <p>
                    Perfil tributário
                    <strong>${esc(company.tax_profile || "Não informado")}</strong>
                </p>

                <button
                    type="button"
                    class="secondary-button"
                    data-advisor-company="${Number(company.id)}"
                >
                    Acompanhar empresa
                </button>
            </article>
        `;
    }

    function portfolioSummary() {
        const meiCount = companies.filter(company =>
            String(company.tax_profile || "").trim().toUpperCase() === "MEI"
        ).length;

        return `
            <div class="advisor-portfolio">
                <article class="advisor-metric advisor-blue">
                    <span>Empresas vinculadas</span>
                    <strong>${companies.length}</strong>
                    <small>Carteira disponível</small>
                </article>

                <article class="advisor-metric advisor-green">
                    <span>Empresas MEI</span>
                    <strong>${meiCount}</strong>
                    <small>Dentro da carteira</small>
                </article>

                <article class="advisor-metric advisor-purple">
                    <span>Empresa selecionada</span>
                    <strong class="advisor-company-name">
                        ${esc(selectedCompany()?.name || "Nenhuma")}
                    </strong>
                    <small>Contexto dos indicadores</small>
                </article>
            </div>
        `;
    }

    function alertList(alerts) {
        if (!alerts.length) {
            return `
                <p class="advisor-empty">
                    Nenhum alerta retornado para o período.
                </p>
            `;
        }

        return `
            <div class="advisor-alert-list">
                ${alerts.map(alert => `
                    <div class="advisor-alert">
                        ${esc(alert)}
                    </div>
                `).join("")}
            </div>
        `;
    }

    function radarSummary(radar, message) {
        if (!radar) {
            return message
                ? `<p class="advisor-note">${esc(message)}</p>`
                : "";
        }

        const rawPercent = Number(radar.used_percent);
        const percent = Number.isFinite(rawPercent) ? rawPercent : 0;
        const width = Math.max(0, Math.min(100, percent));

        const states = {
            normal: ["Normal", "green"],
            atencao: ["Atenção", "yellow"],
            limite_atingido: ["Limite atingido", "red"],
            limite_ultrapassado: ["Limite ultrapassado", "red"]
        };

        const [label, color] = states[radar.status] ||
            ["Status indisponível", "blue"];

        return `
            <section class="advisor-panel">
                <div class="advisor-card-top">
                    <h3>Radar do MEI</h3>

                    <span class="advisor-chip advisor-${color}">
                        ${esc(label)}
                    </span>
                </div>

                <div class="advisor-progress advisor-${color}"
                     role="progressbar"
                     aria-label="Utilização do limite"
                     aria-valuemin="0"
                     aria-valuemax="100"
                     aria-valuenow="${width}"
                     aria-valuetext="${esc(percent.toLocaleString("pt-BR"))}%">
                    <span style="width:${width}%"></span>
                </div>

                <p>
                    ${esc(percent.toLocaleString("pt-BR", {
                        maximumFractionDigits: 2
                    }))}% do limite parametrizado
                </p>

                <p class="advisor-note">
                    Registrado ${money(radar.recorded_revenue)}
                    · Limite ${money(radar.annual_limit)}
                </p>

                <p class="advisor-note">
                    Revisão ${esc(radar.review_status)}
                    · Fonte ${esc(radar.source)}
                </p>

                <a href="#/radar-mei" class="secondary-button">
                    Abrir Radar do MEI
                </a>
            </section>
        `;
    }

    function shortcuts() {
        const items = [
            ["dashboards", "Dashboards", "blue"],
            ["fluxo-caixa", "Fluxo de caixa", "green"],
            ["lancamentos", "Lançamentos", "orange"],
            ["orcamentos", "Orçamentos", "yellow"],
            ["metas", "Metas financeiras", "purple"]
        ];

        return `
            <section class="advisor-panel">
                <h3>Consultar empresa</h3>

                <div class="advisor-shortcuts">
                    ${items.map(([route, title, color]) => `
                        <a class="advisor-chip advisor-${color}"
                           href="#/${route}">
                            ${esc(title)}
                        </a>
                    `).join("")}
                </div>
            </section>
        `;
    }

    pageRenderers["visao-geral"] = async function () {
        if (!isAdvisor()) return originalOverview();

        const company = selectedCompany();
        const firstName = String(currentUser.name || "")
            .trim().split(/\s+/)[0] || "consultor";

        let summary = "";
        let summaryError = "";

        if (company) {
            const { year, month } = selectedPeriod();

            try {
                const data = await PrumoAPI.request(
                    `/advisor/companies/${company.id}/summary` +
                    `?year=${year}&month=${month}`
                );

                summary = `
                    <section class="advisor-panel">
                        <span class="advisor-eyebrow">EMPRESA SELECIONADA</span>
                        <h3>${esc(data.company_name)}</h3>
                        <p>${esc(data.start_date)} a ${esc(data.end_date)}</p>
                    </section>

                    <div class="advisor-portfolio">
                        ${metric(
                            "Faturamento",
                            data.revenue_recorded,
                            "blue",
                            "Receitas registradas"
                        )}

                        ${metric(
                            "Recebimentos",
                            data.income_received,
                            "green",
                            "Valores recebidos"
                        )}

                        ${metric(
                            "Despesas pagas",
                            data.expenses_paid,
                            "orange",
                            "Valores pagos"
                        )}

                        ${metric(
                            "Fluxo de caixa",
                            data.cash_flow,
                            Number(data.cash_flow) < 0 ? "red" : "blue",
                            "Recebido menos pago"
                        )}
                    </div>

                    <div class="advisor-panels">
                        <section class="advisor-panel">
                            <h3>Alertas do período</h3>
                            ${alertList(data.alerts)}
                        </section>

                        ${radarSummary(data.mei_radar, data.mei_message)}
                    </div>

                    ${shortcuts()}

                    <p class="advisor-note">${esc(data.explanation)}</p>
                `;
            } catch (error) {
                if (error.status === 401) throw error;
                summaryError = error.message;
            }
        }

        return `
            <div class="advisor-ui">
                <section class="advisor-banner">
                    <span class="advisor-eyebrow">ÁREA DO CONSULTOR</span>
                    <h2>Olá, ${esc(firstName)}</h2>
                    <p>Acompanhe sua carteira e os indicadores da empresa selecionada.</p>
                </section>

                ${portfolioSummary()}

                ${summaryError
                    ? `<p class="advisor-alert" role="alert">${esc(summaryError)}</p>`
                    : ""}

                ${summary}

                <section class="advisor-panel">
                    <div class="advisor-card-top">
                        <h3>Carteira de empresas</h3>
                        <a href="#/empresas" class="secondary-button">
                            Ver carteira
                        </a>
                    </div>

                    <div class="advisor-company-grid">
                        ${companies.length
                            ? companies.map(companyCard).join("")
                            : `<p class="advisor-empty">
                                   Nenhuma empresa com vínculo ativo.
                               </p>`}
                    </div>
                </section>
            </div>
        `;
    };

    pageRenderers["empresas"] = async function () {
        if (!isAdvisor()) return originalCompanies();

        return `
            <div class="advisor-ui">
                <section class="advisor-banner">
                    <span class="advisor-eyebrow">CARTEIRA</span>
                    <h2>Empresas vinculadas</h2>
                    <p>Selecione uma empresa para consultar seus dados.</p>
                </section>

                ${portfolioSummary()}

                <div class="advisor-company-grid">
                    ${companies.length
                        ? companies.map(companyCard).join("")
                        : `<p class="advisor-empty">
                               Nenhuma empresa com vínculo ativo.
                           </p>`}
                </div>
            </div>
        `;
    };

    document.addEventListener("click", event => {
        const button = event.target.closest("[data-advisor-company]");
        if (!button || !isAdvisor()) return;

        const id = Number(button.dataset.advisorCompany);

        if (!companies.some(company => Number(company.id) === id)) return;

        companySelect.value = String(id);
        companySelect.dispatchEvent(
            new Event("change", { bubbles: true })
        );

        if (getRoute() !== "visao-geral") {
            window.location.hash = "#/visao-geral";
        }
    });
})();