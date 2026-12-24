(() => {
    const shell = document.getElementById("workspaceShell");
    const badge = document.getElementById("userBadge");
    const companySelect = document.getElementById("companySelect");

    let user = null;
    let advisorPhoto = null;
    let requestVersion = 0;

    function showBadgePhoto(url, name) {
        badge.replaceChildren();

        if (url) {
            const image = document.createElement("img");

            image.src = url;
            image.alt = "";

            badge.appendChild(image);
        } else {
            badge.textContent = String(name || "P")
                .trim()
                .charAt(0)
                .toUpperCase() || "P";
        }
    }

    async function updateHeaderPhoto() {
        const version = ++requestVersion;
        const companyId = companySelect.value;

        if (user.role === "consultor") {
            badge.href = "/cadastro.html";
            badge.title = "Editar perfil do consultor";
            badge.setAttribute("aria-label", badge.title);

            showBadgePhoto(advisorPhoto, user.name);

            return;
        }

        badge.href = companyId
            ? `/cadastro.html?company_id=${encodeURIComponent(companyId)}`
            : "/cadastro.html";

        badge.title = companyId
            ? "Editar empresa"
            : "Cadastrar empresa";

        badge.setAttribute("aria-label", badge.title);

        const companyName = companyId
            ? companySelect.selectedOptions[0]?.textContent
            : user.name;

        showBadgePhoto(null, companyName);

        if (!companyId) {
            return;
        }

        try {
            const company = await PrumoAPI.request(
                `/onboarding/companies/${companyId}/workspace-photo`,
                { cache: "no-store" }
            );

            if (version !== requestVersion) {
                return;
            }

            showBadgePhoto(
                company.photo_data_url,
                company.name
            );

        } catch (error) {
            if (version !== requestVersion) {
                return;
            }

            console.error(
                "Falha ao carregar a foto da empresa.",
                error.message
            );
        }
    }

    async function initializeProfileHeader() {
        try {
            user = await PrumoAPI.request("/auth/me");

            if (user.role === "consultor") {
                try {
                    const profile = await PrumoAPI.request(
                        "/onboarding/advisor-profile",
                        { cache: "no-store" }
                    );

                    advisorPhoto = profile.photo_data_url;

                } catch (error) {
                    console.error(
                        "Falha ao carregar a foto do consultor.",
                        error.message
                    );
                }
            }

            companySelect.addEventListener(
                "change",
                updateHeaderPhoto
            );

            await updateHeaderPhoto();

        } catch (error) {
            console.error(
                "Falha ao carregar o perfil.",
                error.message
            );
        }
    }

    function startWhenWorkspaceIsReady() {
        if (!shell.hidden) {
            initializeProfileHeader();
            return;
        }

        const observer = new MutationObserver(() => {
            if (!shell.hidden) {
                observer.disconnect();
                initializeProfileHeader();
            }
        });

        observer.observe(shell, {
            attributes: true,
            attributeFilter: ["hidden"]
        });
    }

    function loadPublicProfileInterface() {
        const script = document.createElement("script");

        script.src = "/public-profile-ui.js?v=1";
        script.async = true;

        document.body.append(script);
    }

    startWhenWorkspaceIsReady();

    window.addEventListener(
        "load",
        loadPublicProfileInterface,
        { once: true }
    );
})();