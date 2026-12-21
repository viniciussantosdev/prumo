(() => {
  const select = selector => document.querySelector(selector);

  const tokenKey = "prumo_access_token";

  const list = select("#advisorCompanyList");
  const listMessage = select("#companyListMessage");
  const errorMessage = select("#advisorError");
  const details = select("#advisorDetails");

  const summaryMessage = select("#advisorSummaryMessage");
  const financialResult = select("#advisorFinancialResult");
  const periodInput = select("#advisorPeriod");

  let companies = [];
  let selectedId = null;

  let loadVersion = 0;
  let summaryVersion = 0;

  const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const percentFormat = new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2,
  });

  const statusLabels = {
    normal: "Normal",
    atencao: "Atenção",
    limite_atingido: "Limite atingido",
    limite_ultrapassado: "Limite ultrapassado",
  };

  function money(value) {
    return currency.format(Number(value ?? 0));
  }

  function setText(selector, value) {
    select(selector).textContent = value;
  }

  function formatDate(value) {
    return value.split("-").reverse().join("/");
  }

  function currentMonth() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");

    return `${year}-${month}`;
  }

  function goToLogin() {
    sessionStorage.removeItem(tokenKey);
    window.location.replace("/");
  }

  async function advisorRequest(path) {
    const token = sessionStorage.getItem(tokenKey);

    if (!token) {
      goToLogin();
      throw new Error("Entre na sua conta.");
    }

    const response = await fetch(path, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      goToLogin();
      throw new Error("Sessão expirada.");
    }

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Não foi possível consultar os dados."
      );
    }

    return data;
  }

  function renderSummary() {
    const meiCount = companies.filter(company =>
      (company.tax_profile || "").trim().toUpperCase() === "MEI"
    ).length;

    setText("#advisorCompanyCount", String(companies.length));
    setText("#advisorMeiCount", String(meiCount));
  }

  function renderAlerts(alerts) {
    const alertList = select("#advisorAlerts");
    alertList.replaceChildren();

    if (!alerts.length) {
      const item = document.createElement("li");

      item.className = "no-alerts";
      item.textContent = "Nenhum alerta gerado para esta consulta.";

      alertList.append(item);
      return;
    }

    for (const alert of alerts) {
      const item = document.createElement("li");
      item.textContent = alert;

      alertList.append(item);
    }
  }

  function renderMeiRadar(data) {
    const panel = select("#advisorMeiPanel");
    const result = select("#advisorMeiResult");

    const isMei =
      (data.tax_profile || "").trim().toUpperCase() === "MEI";

    panel.hidden = !isMei;
    result.hidden = true;

    if (!isMei) return;

    const radar = data.mei_radar;

    if (!radar) {
      setText(
        "#advisorMeiMessage",
        data.mei_message || "Radar indisponível para este ano."
      );

      return;
    }

    setText(
      "#advisorMeiMessage",
      `Referência anual de ${radar.year}.`
    );

    setText("#advisorMeiRevenue", money(radar.recorded_revenue));
    setText("#advisorMeiLimit", money(radar.annual_limit));
    setText("#advisorMeiRemaining", money(radar.remaining_amount));

    const percent = Number(radar.used_percent);

    setText(
      "#advisorMeiPercent",
      `${percentFormat.format(percent)}%`
    );

    const boundedPercent = Math.max(0, Math.min(percent, 100));

    const bar = select("#advisorMeiBar");
    const track = select("#advisorMeiTrack");

    bar.style.width = `${boundedPercent}%`;

    if (
      radar.status === "limite_atingido" ||
      radar.status === "limite_ultrapassado"
    ) {
      bar.style.background = "#e5484d";
    } else if (radar.status === "atencao") {
      bar.style.background = "#f5b323";
    } else {
      bar.style.background = "#00b894";
    }

    track.setAttribute(
      "aria-valuenow",
      String(boundedPercent)
    );

    track.setAttribute(
      "aria-valuetext",
      `${percentFormat.format(percent)}%`
    );

    setText(
      "#advisorMeiStatus",
      `Situação — ${statusLabels[radar.status] || radar.status}`
    );

    setText(
      "#advisorMeiSource",
      `Fonte: ${radar.source}. ` +
      `Vigência: ${formatDate(radar.valid_from)} a ` +
      `${formatDate(radar.valid_until)}. ` +
      `Revisão: ${radar.review_status}.`
    );

    result.hidden = false;
  }

  function renderFinancialSummary(data) {
    setText("#advisorRevenue", money(data.revenue_recorded));
    setText("#advisorIncome", money(data.income_received));
    setText("#advisorExpenses", money(data.expenses_paid));
    setText("#advisorCashFlow", money(data.cash_flow));

    setText("#advisorPendingIncome", money(data.income_pending));

    setText(
      "#advisorPendingExpenses",
      money(data.expenses_pending)
    );

    renderAlerts(data.alerts);
    renderMeiRadar(data);

    setText("#advisorExplanation", data.explanation);

    setText(
      "#advisorEntriesCount",
      `Lançamentos considerados: ${data.entries_count}. ` +
      `Período: ${formatDate(data.start_date)} a ` +
      `${formatDate(data.end_date)}.`
    );

    financialResult.hidden = false;
  }

  async function loadFinancialSummary() {
    if (!selectedId || !periodInput.value) return;

    const currentVersion = ++summaryVersion;

    const companyId = selectedId;
    const [year, month] = periodInput.value.split("-");

    financialResult.hidden = true;
    summaryMessage.textContent = "Carregando indicadores...";

    try {
      const data = await advisorRequest(
        `/advisor/companies/${companyId}/summary` +
        `?year=${year}&month=${month}`
      );

      if (currentVersion !== summaryVersion) return;

      renderFinancialSummary(data);
      summaryMessage.textContent = "";

    } catch (error) {
      if (currentVersion !== summaryVersion) return;

      summaryMessage.textContent = error.message;
    }
  }

  function selectCompany(companyId) {
    const company = companies.find(
      item => item.id === companyId
    );

    if (!company) return;

    selectedId = company.id;

    setText("#selectedCompanyName", company.name);

    setText(
      "#selectedTaxProfile",
      `Perfil tributário — ${company.tax_profile || "Não informado"}`
    );

    details.hidden = false;

    renderCompanies();
    loadFinancialSummary();

    details.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function renderCompanies() {
    list.replaceChildren();

    if (!companies.length) {
      listMessage.textContent =
        "Nenhuma empresa com vínculo ativo.";

      details.hidden = true;
      return;
    }

    listMessage.textContent = "";

    for (const company of companies) {
      const card = document.createElement("article");

      card.className = "advisor-company-card";

      if (company.id === selectedId) {
        card.classList.add("selected");
      }

      const title = document.createElement("h3");
      title.textContent = company.name;

      const profile = document.createElement("span");
      profile.className = "advisor-profile";

      profile.textContent =
        company.tax_profile || "Perfil não informado";

      const button = document.createElement("button");

      button.type = "button";
      button.className = "secondary";

      button.textContent = company.id === selectedId
        ? "Selecionada"
        : "Selecionar empresa";

      button.setAttribute(
        "aria-pressed",
        String(company.id === selectedId)
      );

      button.addEventListener("click", () => {
        selectCompany(company.id);
      });

      card.append(title, profile, button);
      list.append(card);
    }
  }

  async function loadCompanies() {
    const currentVersion = ++loadVersion;

    summaryVersion++;

    details.hidden = true;
    financialResult.hidden = true;

    errorMessage.textContent = "";
    listMessage.textContent = "Carregando empresas...";

    select("#refreshCompanies").disabled = true;

    try {
      const user = await advisorRequest("/auth/me");

      if (currentVersion !== loadVersion) return;

      if (user.role !== "consultor") {
        window.location.replace("/");
        return;
      }

      const firstName = (user.name || "")
        .trim()
        .split(/\s+/)[0];

      setText(
        "#advisorGreeting",
        firstName ? `Olá, ${firstName}` : "Olá"
      );

      const result = await advisorRequest("/profiles/companies");

      if (currentVersion !== loadVersion) return;

      companies = result;

      const selectedStillExists = companies.some(
        company => company.id === selectedId
      );

      if (!selectedStillExists) {
        selectedId = null;
      }

      renderSummary();
      renderCompanies();

      if (selectedId !== null) {
        const company = companies.find(
          item => item.id === selectedId
        );

        setText("#selectedCompanyName", company.name);

        setText(
          "#selectedTaxProfile",
          `Perfil tributário — ${company.tax_profile || "Não informado"}`
        );

        details.hidden = false;
        loadFinancialSummary();
      }

    } catch (error) {
      if (currentVersion !== loadVersion) return;

      companies = [];
      selectedId = null;

      list.replaceChildren();
      details.hidden = true;

      setText("#advisorCompanyCount", "—");
      setText("#advisorMeiCount", "—");

      listMessage.textContent = "";
      errorMessage.textContent = error.message;

    } finally {
      if (currentVersion === loadVersion) {
        select("#refreshCompanies").disabled = false;
      }
    }
  }

  select("#advisorPeriodForm").addEventListener("submit", event => {
    event.preventDefault();
    loadFinancialSummary();
  });

  select("#refreshCompanies").addEventListener(
    "click",
    loadCompanies
  );

  select("#advisorLogout").addEventListener("click", () => {
    loadVersion++;
    summaryVersion++;
    goToLogin();
  });

  periodInput.value = currentMonth();

  loadCompanies();
})();