(() => {
  const loginForm = document.querySelector("#loginForm");
  const registerForm = document.querySelector("#registerForm");
  const registerError = document.querySelector("#registerError");
  const registerButton = document.querySelector("#registerButton");

  document.querySelector("#showRegister").addEventListener("click", () => {
    registerError.textContent = "";
    document.querySelector("#registerSuccess").textContent = "";
    loginForm.hidden = true;
    registerForm.hidden = false;
    document.querySelector("#registerName").focus();
  });

  document.querySelector("#backToLogin").addEventListener("click", () => {
    registerForm.hidden = true;
    loginForm.hidden = false;
    registerForm.reset();
    registerError.textContent = "";
    document.querySelector("#email").focus();
  });

  registerForm.addEventListener("submit", async event => {
    event.preventDefault();
    registerError.textContent = "";

    const form = new FormData(registerForm);
    const password = form.get("password");

    if (password !== document.querySelector("#confirmPassword").value) {
      registerError.textContent = "As senhas precisam ser iguais.";
      return;
    }

    registerButton.disabled = true;

    try {
      const response = await fetch("/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : "Confira os dados do cadastro."
        );
      }

      document.querySelector("#email").value = result.email;
      document.querySelector("#registerSuccess").textContent =
        "Conta criada. Entre com sua senha para continuar.";

      registerForm.reset();
      registerForm.hidden = true;
      loginForm.hidden = false;
      document.querySelector("#password").focus();
    } catch (error) {
      registerError.textContent = error.message;
    } finally {
      registerButton.disabled = false;
    }
  });
})();