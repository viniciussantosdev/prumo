const $ = selector => document.querySelector(selector);
const tokenKey = "prumo_access_token";
const dialog = $("#goalDialog");
const goalForm = $("#goalForm");

const money = value => new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
}).format(Number(value ?? 0));

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function showLogin() {
  $("#appShell").hidden = true;
  $("#loginPanel").hidden = false;

  if (dialog.open) dialog.close();
}

function showDashboard() {
  $("#loginPanel").hidden = true;
  $("#appShell").hidden = false;
}

function message(selector, text = "") {
  $(selector).textContent = text;
}

function updateGreeting(user) {
  const firstName = (user.name || "").trim().split(/\s+/)[0];

  $(".page-header .eyebrow").textContent = "DASHBOARD FINANCEIRO";

  $(".page-header h1").textContent = firstName
    ? `Olá, ${firstName}`
    : "Olá";
}

async function request(path, options = {}) {
  const token = sessionStorage.getItem(tokenKey);

  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && path !== "/auth/login") {
      sessionStorage.removeItem(tokenKey);
      showLogin();
    }

    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Confira os dados informados e tente novamente."
    );
  }

  return result;
}

async function loadDashboard() {
  message("#dashboardError");

  const period = $("#period").value;
  const [year, month] = period.split("-");

  const data = await request(
    `/dashboard?year=${year}&month=${month}`
  );

  $("#revenue").textContent = money(data.revenue_recorded);
  $("#received").textContent = money(data.income_received);
  $("#expenses").textContent = money(data.expenses_paid);
  $("#cashFlow").textContent = money(data.cash_flow);

  $("#incomePending").textContent = money(data.income_pending);
  $("#expensePending").textContent = money(data.expenses_pending);

  $("#incomeBarValue").textContent = money(data.income_received);
  $("#expenseBarValue").textContent = money(data.expenses_paid);

  $("#periodLabel").textContent =
    `${data.start_date} a ${data.end_date}`;

  $("#explanation").textContent = data.explanation;

  $("#entriesCount").textContent =
    `Lançamentos considerados: ${data.entries_count}`;

  const max = Math.max(
    Number(data.income_received),
    Number(data.expenses_paid),
    1
  );

  $("#incomeBar").style.width =
    `${Number(data.income_received) / max * 100}%`;

  $("#expenseBar").style.width =
    `${Number(data.expenses_paid) / max * 100}%`;
}

function renderGoals(goals) {
  const list = $("#goalsList");
  list.replaceChildren();

  if (!goals.length) {
    const empty = document.createElement("p");

    empty.className = "empty-state";
    empty.textContent = "Nenhuma meta cadastrada para seu perfil.";

    list.append(empty);
    return;
  }

  for (const goal of goals) {
    const card = document.createElement("article");

    card.className = "goal-card";

    card.innerHTML = `
      <h3></h3>
      <p class="muted company"></p>
      <strong class="goal-value"></strong>

      <div class="track" role="progressbar"
           aria-valuemin="0" aria-valuemax="100">
        <span class="teal-fill"></span>
      </div>

      <div class="goal-meta">
        <span class="saved"></span>
        <span class="percent"></span>
      </div>

      <div class="goal-footer">
        <p class="remaining"></p>
        <p class="monthly"></p>
        <p class="deadline muted"></p>
      </div>
    `;

    const percent = Math.max(
      0,
      Math.min(Number(goal.progress_percent), 100)
    );

    card.querySelector("h3").textContent = goal.title;

    card.querySelector(".company").textContent =
      `Empresa ${goal.company_id}`;

    card.querySelector(".goal-value").textContent =
      money(goal.target_amount);

    const track = card.querySelector(".track");

    track.setAttribute("aria-label", `Progresso de ${goal.title}`);
    track.setAttribute("aria-valuenow", String(percent));
    track.firstElementChild.style.width = `${percent}%`;

    card.querySelector(".saved").textContent =
      `${money(goal.saved_amount)} guardados`;

    card.querySelector(".percent").textContent = `${percent}%`;

    card.querySelector(".remaining").textContent =
      `Restante: ${money(goal.remaining_amount)}`;

    card.querySelector(".monthly").textContent =
      goal.monthly_saving === null
        ? "Prazo vencido. Revise a data para uma nova estimativa."
        : `Estimativa mensal: ${money(goal.monthly_saving)}`;

    card.querySelector(".deadline").textContent =
      `Prazo: ${goal.deadline.split("-").reverse().join("/")}`;

    list.append(card);
  }
}

async function loadGoals() {
  message("#goalError");

  const [user, companies, goals] = await Promise.all([
    request("/auth/me"),
    request("/profiles/companies"),
    request("/goals"),
  ]);

  $("#openGoalDialog").hidden = user.role !== "cliente";
  $("#openGoalDialog").disabled = companies.length === 0;

  const select = $("#goalCompany");
  select.replaceChildren();

  for (const company of companies) {
    const option = document.createElement("option");

    option.value = company.id;
    option.textContent = company.name;

    select.append(option);
  }

  if (user.role === "cliente" && !companies.length) {
    message(
      "#goalError",
      "Cadastre uma empresa antes de criar uma meta."
    );
  }

  renderGoals(goals);
}

async function loadPage() {
  const user = await request("/auth/me");

  if (user.role === "consultor") {
    window.location.replace("/contador.html");
    return false;
  }

  updateGreeting(user);

  await Promise.all([
    loadDashboard(),
    loadGoals(),
  ]);

  return true;
}

$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  message("#loginError");
  message("#registerSuccess");

  const form = new FormData(event.currentTarget);
  const submitButton = event.currentTarget.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;

  try {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
        role: form.get("role"),
      }),
    });

    sessionStorage.setItem(tokenKey, result.access_token);

    const loaded = await loadPage();

    if (loaded) {
      showDashboard();
      $("#loginForm").reset();
    }

  } catch (error) {
    sessionStorage.removeItem(tokenKey);
    showLogin();
    message("#loginError", error.message);

  } finally {
    submitButton.disabled = false;
  }
});

$("#periodForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await loadDashboard();
  } catch (error) {
    message("#dashboardError", error.message);
  }
});

$("#openGoalDialog").addEventListener("click", () => {
  message("#formError");

  $("#goalDeadline").min = localDate(new Date());

  dialog.showModal();
});

$("#closeGoalDialog").addEventListener("click", () => {
  dialog.close();
});

goalForm.addEventListener("submit", async event => {
  event.preventDefault();

  message("#formError");

  const form = new FormData(goalForm);

  const payload = {
    company_id: Number(form.get("company_id")),
    title: form.get("title"),
    target_amount: Number(form.get("target_amount")),
    saved_amount: Number(form.get("saved_amount")),
    deadline: form.get("deadline"),
  };

  try {
    await request("/goals", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    dialog.close();
    goalForm.reset();

    await loadGoals();

  } catch (error) {
    message(
      dialog.open ? "#formError" : "#goalError",
      error.message
    );
  }
});

$("#logoutButton").addEventListener("click", () => {
  sessionStorage.removeItem(tokenKey);
  showLogin();
});

$("#period").value = localDate(new Date()).slice(0, 7);

if (sessionStorage.getItem(tokenKey)) {
  loadPage()
    .then(loaded => {
      if (loaded) showDashboard();
    })
    .catch(error => {
      sessionStorage.removeItem(tokenKey);
      showLogin();
      message("#loginError", error.message);
    });
} else {
  showLogin();
}