(() => {
    const originalCashFlow = renderCashFlow;

    pageRenderers["fluxo-caixa"] = async function () {
        const existingContent = await originalCashFlow();

        if (!currentCompanyId) {
            return existingContent;
        }

        return `
            ${existingContent}

            <section class="panel forecast-panel">
                <div class="forecast-heading">
                    <h3>Previsão de caixa</h3>

                    <p>
                        Estime o saldo do período usando os
                        lançamentos pendentes da empresa.
                    </p>
                </div>

                <form
                    id="cashForecastForm"
                    class="forecast-form"
                >
                    <label>
                        Saldo inicial do período

                        <input
                            name="opening_balance"
                            type="number"
                            step="0.01"
                            min="-999999999999.99"
                            max="999999999999.99"
                            placeholder="Ex.: 5000,00"
                            required
                        >
                    </label>

                    <button type="submit">
                        Calcular previsão
                    </button>
                </form>

                <p class="forecast-note">
                    Informe o saldo disponível no início do mês
                    selecionado. O cálculo considera as datas dos
                    lançamentos pendentes.
                </p>

                <div
                    id="cashForecastResult"
                    aria-live="polite"
                ></div>
            </section>
        `;
    };


    function metricCard(label, value, colorClass = "") {
        return `
            <article class="forecast-metric">
                <span>${escapeHTML(label)}</span>

                <strong class="${colorClass}">
                    ${escapeHTML(formatMoney(value))}
                </strong>
            </article>
        `;
    }


    function renderForecastChart(data) {
        const points = [
            Number(data.opening_balance),
            ...data.points.map(
                point => Number(point.projected_balance)
            )
        ];

        if (!points.every(Number.isFinite)) {
            return "";
        }

        if (points.length < 2) {
            return `
                <p class="forecast-note">
                    Sem movimentações pendentes no período.
                </p>
            `;
        }

        const width = 680;
        const height = 220;
        const padding = 24;

        const minimum = Math.min(0, ...points);
        const maximum = Math.max(0, ...points);
        const range = maximum - minimum || 1;

        const chartHeight = height - padding * 2;
        const chartWidth = width - padding * 2;

        function positionY(value) {
            return padding
                + (maximum - value) / range * chartHeight;
        }

        const coordinates = points.map((value, index) => {
            const x = padding
                + index / (points.length - 1) * chartWidth;

            const y = positionY(value);

            return { x, y };
        });

        const line = coordinates
            .map(point => `${point.x},${point.y}`)
            .join(" ");

        const circles = coordinates.map(point => `
            <circle
                cx="${point.x}"
                cy="${point.y}"
                r="4"
                fill="#69aaff"
            />
        `).join("");

        const zeroY = positionY(0);

        return `
            <div class="forecast-chart">
                <h4>Evolução do saldo projetado</h4>

                <svg
                    viewBox="0 0 ${width} ${height}"
                    role="img"
                    aria-label="Gráfico de saldo projetado por movimentação"
                >
                    <line
                        x1="${padding}"
                        x2="${width - padding}"
                        y1="${zeroY}"
                        y2="${zeroY}"
                        stroke="#647078"
                        stroke-dasharray="5 5"
                    />

                    <polyline
                        points="${line}"
                        fill="none"
                        stroke="#257de0"
                        stroke-width="3"
                        stroke-linejoin="round"
                        stroke-linecap="round"
                    />

                    ${circles}
                </svg>

                <p class="forecast-note">
                    Os pontos seguem a ordem das datas com
                    movimentações. O primeiro representa o saldo
                    inicial. Os valores exatos aparecem na tabela.
                </p>
            </div>
        `;
    }


    function renderForecastTable(points) {
        if (!points.length) {
            return "";
        }

        const rows = points.map(point => `
            <tr>
                <td>
                    ${escapeHTML(formatDate(point.date))}
                </td>

                <td class="forecast-positive">
                    ${escapeHTML(formatMoney(point.income))}
                </td>

                <td class="forecast-negative">
                    ${escapeHTML(formatMoney(point.expenses))}
                </td>

                <td>
                    ${escapeHTML(
                        formatMoney(point.projected_balance)
                    )}
                </td>
            </tr>
        `).join("");

        return `
            <div class="forecast-table-wrap">
                <table class="forecast-table">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Entradas</th>
                            <th>Saídas</th>
                            <th>Saldo projetado</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        `;
    }


    function renderForecastResult(data) {
        const balanceClass =
            Number(data.projected_balance) < 0
                ? "forecast-negative"
                : "forecast-positive";

        return `
            <div class="forecast-panel">

                <div class="forecast-metrics">

                    ${metricCard(
                        "Saldo inicial",
                        data.opening_balance
                    )}

                    ${metricCard(
                        "Entradas previstas",
                        data.expected_income,
                        "forecast-positive"
                    )}

                    ${metricCard(
                        "Saídas previstas",
                        data.expected_expenses,
                        "forecast-negative"
                    )}

                    ${metricCard(
                        "Saldo projetado",
                        data.projected_balance,
                        balanceClass
                    )}

                </div>

                ${renderForecastChart(data)}

                ${renderForecastTable(data.points)}

                <p class="forecast-note">
                    ${escapeHTML(data.explanation)}
                </p>

            </div>
        `;
    }


    function getMonthDates() {
        const { year, month, value } = selectedPeriod();

        const lastDay = new Date(
            Date.UTC(year, month, 0)
        ).getUTCDate();

        return {
            start: `${value}-01`,
            end: `${value}-${String(lastDay).padStart(2, "0")}`
        };
    }


    document.addEventListener("submit", async event => {
        const form = event.target;

        if (form.id !== "cashForecastForm") {
            return;
        }

        event.preventDefault();

        const result = document.getElementById(
            "cashForecastResult"
        );

        const button = form.querySelector("button");
        const balance = form.elements.namedItem(
            "opening_balance"
        ).value;

        const companyId = currentCompanyId;

        if (!companyId || !result || !balance) {
            return;
        }

        const dates = getMonthDates();

        const query = new URLSearchParams({
            start_date: dates.start,
            end_date: dates.end,
            opening_balance: balance
        });

        button.disabled = true;
        button.textContent = "Calculando...";

        result.innerHTML = `
            <p class="forecast-status">
                Consultando previsão de caixa...
            </p>
        `;

        try {
            const data = await PrumoAPI.request(
                `/cash-forecast/companies/${companyId}?${query}`
            );

            if (!form.isConnected) {
                return;
            }

            result.innerHTML = renderForecastResult(data);

        } catch (error) {
            if (!form.isConnected) {
                return;
            }

            if (error.status === 401) {
                logout();
                return;
            }

            result.innerHTML = `
                <p class="forecast-status forecast-error">
                    ${escapeHTML(error.message)}
                </p>
            `;

        } finally {
            button.disabled = false;
            button.textContent = "Calcular previsão";
        }
    });
})();