const PrumoAPI = {
    getToken() {
        return sessionStorage.getItem("prumo_access_token");
    },

    saveToken(token) {
        sessionStorage.setItem("prumo_access_token", token);
    },

    clearSession() {
        sessionStorage.removeItem("prumo_access_token");
    },

    async request(path, options = {}) {
        const headers = new Headers(options.headers || {});
        const token = this.getToken();

        if (options.body && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
        }

        if (token) {
            headers.set("Authorization", `Bearer ${token}`);
        }

        const controller = new AbortController();

        const timeout = window.setTimeout(() => {
            controller.abort();
        }, 15000);

        const signal = options.signal
            ? AbortSignal.any([options.signal, controller.signal])
            : controller.signal;

        try {
            const response = await fetch(path, {
                ...options,
                headers,
                signal
            });

            const contentType =
                response.headers.get("content-type") || "";

            const data = contentType.includes("application/json")
                ? await response.json()
                : await response.text();

            if (!response.ok) {
                let message =
                    "Não foi possível concluir a operação.";

                if (typeof data?.detail === "string") {
                    message = data.detail;
                } else if (Array.isArray(data?.detail)) {
                    message = data.detail
                        .map(item => item.msg)
                        .join(" | ");
                }

                const error = new Error(message);
                error.status = response.status;

                throw error;
            }

            return data;

        } catch (error) {
            if (controller.signal.aborted) {
                throw new Error(
                    "O servidor demorou para responder. " +
                    "Confira se ele está ligado e tente novamente."
                );
            }

            throw error;

        } finally {
            window.clearTimeout(timeout);
        }
    }
};


function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );
}


function formatMoney(value) {
    if (value === null || value === undefined || value === "") {
        return "—";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return number.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


function formatDate(value) {
    if (!value) {
        return "—";
    }

    const parts = String(value).slice(0, 10).split("-");

    if (parts.length !== 3) {
        return "—";
    }

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}


/* Proteção da inicialização do workspace */

function showSessionStartupError(message) {
    const boot = document.getElementById("bootMessage");
    const shell = document.getElementById("workspaceShell");

    if (!boot || !shell || !shell.hidden) {
        return;
    }

    boot.replaceChildren();

    const title = document.createElement("h2");
    title.textContent = "Não foi possível abrir o Prumo";

    const description = document.createElement("p");
    description.textContent = message;

    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "primary-button";
    retry.textContent = "Tentar novamente";
    retry.addEventListener("click", () => location.reload());

    const login = document.createElement("a");
    login.href = "/";
    login.className = "secondary-button";
    login.textContent = "Voltar ao login";
    login.style.marginLeft = "12px";

    login.addEventListener("click", () => {
        PrumoAPI.clearSession();
    });

    boot.append(title, description, retry, login);
}


window.addEventListener("error", event => {
    if (event instanceof ErrorEvent) {
        showSessionStartupError(
            "Uma parte da interface não carregou. " +
            "Recarregue a página ou volte ao login."
        );
    }
});


document.addEventListener("DOMContentLoaded", () => {
    window.setTimeout(() => {
        showSessionStartupError(
            "A verificação da sessão não terminou. " +
            "Confira o servidor e tente novamente."
        );
    }, 20000);
});