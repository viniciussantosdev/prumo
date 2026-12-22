const loginSection = document.getElementById("loginSection");

const registerSection = document.getElementById(
    "registerSection"
);

const loginForm = document.getElementById("loginForm");

const registerForm = document.getElementById(
    "registerForm"
);

const authMessage = document.getElementById(
    "authMessage"
);


function showMessage(message, type = "error") {
    authMessage.textContent = message;
    authMessage.className = `form-message ${type}`;
}


function showLogin() {
    loginSection.hidden = false;
    registerSection.hidden = true;

    showMessage("");
}


function showRegister() {
    loginSection.hidden = true;
    registerSection.hidden = false;

    showMessage("");
}


async function openAuthenticatedArea() {
    let destination = "/workspace.html#/visao-geral";

    try {
        const status = await PrumoAPI.request(
            "/onboarding/status"
        );

        if (status.needs_setup) {
            destination = "/cadastro.html";
        }

    } catch (error) {
        if (error.status === 401) {
            PrumoAPI.clearSession();

            showMessage(
                "Sua sessão expirou. Entre novamente."
            );

            return;
        }
    }

    window.location.replace(destination);
}


document
    .getElementById("showRegister")
    .addEventListener("click", showRegister);


document
    .getElementById("showLogin")
    .addEventListener("click", showLogin);


loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = loginForm.querySelector(
        "button[type='submit']"
    );

    const payload = {
        email: document.getElementById(
            "loginEmail"
        ).value.trim(),

        password: document.getElementById(
            "loginPassword"
        ).value,

        role: document.getElementById(
            "loginRole"
        ).value
    };

    button.disabled = true;

    showMessage("Entrando...", "info");

    try {
        const result = await PrumoAPI.request(
            "/auth/login",
            {
                method: "POST",
                body: JSON.stringify(payload)
            }
        );

        if (!result.access_token) {
            throw new Error(
                "A API não retornou um token de acesso."
            );
        }

        PrumoAPI.saveToken(result.access_token);

        await openAuthenticatedArea();

    } catch (error) {
        showMessage(error.message);

    } finally {
        button.disabled = false;
    }
});


registerForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = registerForm.querySelector(
        "button[type='submit']"
    );

    const payload = {
        name: document.getElementById(
            "registerName"
        ).value.trim(),

        email: document.getElementById(
            "registerEmail"
        ).value.trim(),

        password: document.getElementById(
            "registerPassword"
        ).value,

        role: document.getElementById(
            "registerRole"
        ).value
    };

    button.disabled = true;

    showMessage("Criando conta...", "info");

    try {
        await PrumoAPI.request(
            "/auth/register",
            {
                method: "POST",
                body: JSON.stringify(payload)
            }
        );

        document.getElementById(
            "loginEmail"
        ).value = payload.email;

        document.getElementById(
            "loginRole"
        ).value = payload.role;

        registerForm.reset();

        showLogin();

        showMessage(
            "Conta criada. Entre com seus dados.",
            "success"
        );

    } catch (error) {
        showMessage(error.message);

    } finally {
        button.disabled = false;
    }
});


async function checkExistingSession() {
    if (!PrumoAPI.getToken()) {
        return;
    }

    try {
        await PrumoAPI.request("/auth/me");

        await openAuthenticatedArea();

    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            PrumoAPI.clearSession();

        } else {
            showMessage(
                "Não foi possível verificar sua sessão."
            );
        }
    }
}


checkExistingSession();