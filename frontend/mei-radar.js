(() => {
  const companySelect = document.querySelector("#meiCompany");
  const yearInput = document.querySelector("#meiYear");
  const filterForm = document.querySelector("#meiFilterForm");
  const updateButton = document.querySelector("#meiUpdateButton");

  const message = document.querySelector("#meiMessage");
  const resultPanel = document.querySelector("#meiResult");

  const appShell = document.querySelector("#appShell");

  let generation = 0;
  let requestId = 0;

  const statusLabels = {
    normal: "Normal",
    atencao: "Atenção",
    limite_atingido: "Limite atingido",
    limite_ultrapassado: "Limite ultrapassado",
  };

  function setText(selector, value) {
    document.querySelector(selector).textContent = value;
  }

  function formatDate(value) {
    return value.split("-").reverse().join("/");
  }

  function resetRadar() {
    generation++;
    requestId++;

    resultPanel.hidden = true;
    updateButton.disabled = true;

    companySelect.replaceChildren();
    message.textContent = "";

    yearInput.value = new Date().getFullYear();
  }

  function renderRadar(data) {
    setText("#meiCompanyName", data.company_name);

    setText("#meiRevenue", money(data.recorded_revenue));
    setText("#meiLimit", money(data.annual_limit));
    setText("#meiRemaining", money(data.remaining_amount));

    setText(
      "#meiProjection",
      data.estimated_revenue === null
        ? "Sem estimativa"
        : money(data.estimated_revenue)
    );

    const percent = Number(data.used_percent);

    setText(
      "#meiPercent",
      `${percent.toLocaleString("pt-BR", {
        maximumFractionDigits: 2,
      })}%`
    );

    const status = document.querySelector("#meiStatus");

    status.textContent = statusLabels[data.status] || data.status;
    status.className = `mei-status ${data.status}`;

    const boundedPercent = Math.max(0, Math.min(percent, 100));

    const bar = document.querySelector("#meiProgressBar");
    const track = document.querySelector("#meiProgressTrack");

    bar.style.width = `${boundedPercent}%`;

    if (
      data.status === "limite_atingido" ||
      data.status === "limite_ultrapassado"
    ) {
      bar.style.background = "#e5484d";
    } else if (data.status === "atencao") {
      bar.style.background = "#f5b323";
    } else {
      bar.style.background = "#00b894";
    }

    track.setAttribute("aria-valuenow", String(boundedPercent));
    track.setAttribute("aria-valuetext", `${percent}%`);

    setText(
      "#meiExplanation",
      `${data.explanation} ` +
      `Referência: ${formatDate(data.reference_date)}. ` +
      `Receitas consideradas: ${data.entries_count}.`
    );

    const review = data.review_status === "demonstrativo"
      ? "Demonstrativo"
      : "Revisado";

    setText(
      "#meiSource",
      `Fonte: ${data.source}. ` +
      `Vigência: ${formatDate(data.valid_from)} a ` +
      `${formatDate(data.valid_until)}. ` +
      `Status: ${review}.`
    );

    resultPanel.hidden = false;
  }

  async function loadRadar() {
    const companyId = companySelect.value;
    const year = yearInput.value;

    if (!companyId || !year) return;

    const currentGeneration = generation;
    const currentRequest = ++requestId;

    resultPanel.hidden = true;
    message.textContent = "Consultando radar...";

    try {
      const data = await request(
        `/mei-radar/${companyId}?year=${year}`
      );

      if (
        currentGeneration !== generation ||
        currentRequest !== requestId
      ) return;

      renderRadar(data);
      message.textContent = "";

    } catch (error) {
      if (
        currentGeneration !== generation ||
        currentRequest !== requestId
      ) return;

      message.textContent = error.message;
    }
  }

  async function loadCompanies() {
    resetRadar();

    const currentGeneration = generation;

    message.textContent = "Carregando empresas...";

    try {
      const companies = await request("/profiles/companies");

      if (currentGeneration !== generation) return;

      const meiCompanies = companies.filter(company =>
        (company.tax_profile || "").trim().toUpperCase() === "MEI"
      );

      if (!meiCompanies.length) {
        message.textContent =
          "Nenhuma empresa com perfil MEI disponível.";
        return;
      }

      for (const company of meiCompanies) {
        const option = document.createElement("option");

        option.value = company.id;
        option.textContent = company.name;

        companySelect.append(option);
      }

      updateButton.disabled = false;

      await loadRadar();

    } catch (error) {
      if (currentGeneration !== generation) return;

      message.textContent = error.message;
    }
  }

  filterForm.addEventListener("submit", event => {
    event.preventDefault();
    loadRadar();
  });

  companySelect.addEventListener("change", () => {
    loadRadar();
  });

  const observer = new MutationObserver(() => {
    if (appShell.hidden) {
      resetRadar();
    } else {
      loadCompanies();
    }
  });

  observer.observe(appShell, {
    attributes: true,
    attributeFilter: ["hidden"],
  });

  if (!appShell.hidden) {
    loadCompanies();
  }
})();