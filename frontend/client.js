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

        const response = await fetch(path, {
            ...options,
            headers
        });

        const contentType = response.headers.get("content-type") || "";

        const data = contentType.includes("application/json")
            ? await response.json()
            : await response.text();

        if (!response.ok) {
            let message = "Não foi possível concluir a operação.";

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