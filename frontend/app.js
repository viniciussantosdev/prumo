const loginPanel = document.querySelector("#loginPanel");
const dashboardPanel = document.querySelector("#dashboardPanel");
const loginForm = document.querySelector("#loginForm");
const periodForm = document.querySelector("#periodForm");
const tokenKey = "prumo_access_token";

const money = value =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value ?? 0));

function showError(selector, message = "") {
  document.querySelector(selector).textContent = message;
}

function showDashboard() {
  loginPanel.hidden = true;
  dashboardPanel.hidden = false;
}

function showLogin() {
  dashboardPanel.hidden = true;
  loginPanel.hidden = false;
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
    if (response.status === 401) {
      sessionStorage.removeItem(tokenKey);
      showLogin();
    }
    throw new Error(result.detail || "Não foi possível completar a solicitação.");
  }

  return result;
}

function currentPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

async function loadDashboard() {
  showError("#dashboardError");

  const period = document.querySelector("#period").value || currentPeriod();
  const [year, month] = period.split("-");
  const data = await request(`/dashboard?year=${year}&month=${month}`);

  document.querySelector("#revenue").textContent = money(data.revenue_recorded);
  document.querySelector("#received").textContent = money(data.income_received);
  document.querySelector("#expenses").textContent = money(data.expenses_paid);
  document.querySelector("#cashFlow").textContent = money(data.cash_flow);
  document.querySelector("#incomePending").textContent = money(data.income_pending);
  document.querySelector("#expensePending").textContent = money(data.expenses_pending);
  document.querySelector("#periodLabel").textContent =
    `${data.start_date} a ${data.end_date}`;
  document.querySelector("#explanation").textContent = data.explanation;
  document.querySelector("#entriesCount").textContent =
    `Lançamentos considerados: ${data.entries_count}`;

  document.querySelector("#incomeBarValue").textContent =
    money(data.income_received);
  document.querySelector("#expenseBarValue").textContent =
    money(data.expenses_paid);

  const maxAmount = Math.max(
    Number(data.income_received),
    Number(data.expenses_paid),
    1
  );

  document.querySelector("#incomeBar").style.width =
    `${(Number(data.income_received) / maxAmount) * 100}%`;
  document.querySelector("#expenseBar").style.width =
    `${(Number(data.expenses_paid) / maxAmount) * 100}%`;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  showError("#loginError");

  const form = new FormData(loginForm);

  try {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
      }),
    });

    sessionStorage.setItem(tokenKey, result.access_token);
    showDashboard();
    await loadDashboard();
  } catch (error) {
    showError("#loginError", error.message);
  }
});

periodForm.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await loadDashboard();
  } catch (error) {
    showError("#dashboardError", error.message);
  }
});

document.querySelector("#logoutButton").addEventListener("click", () => {
  sessionStorage.removeItem(tokenKey);
  loginForm.reset();
  showLogin();
});

document.querySelector("#period").value = currentPeriod();

if (sessionStorage.getItem(tokenKey)) {
  showDashboard();
  loadDashboard().catch(error => showError("#dashboardError", error.message));
} else {
  showLogin();
}