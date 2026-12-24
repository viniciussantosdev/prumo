(() => {
    const base = "/profiles/connections";
    const originalRequest = PrumoAPI.request.bind(PrumoAPI);

    let directoryResults = [];
    let connectionResults = [];
    let activeProfile = null;
    let opening = false;

    const cardProfiles = new WeakMap();

    const style = document.createElement("style");

    style.textContent = `
        .public-profile-button {
            margin: 8px 8px 0 0;
            padding: 8px 11px;
            border: 1px solid #40505b;
            border-radius: 9px;
            background: #202a30;
            color: #dcecf6;
            cursor: pointer;
            font: inherit;
            font-size: 13px;
        }

        .public-profile-button:hover {
            border-color: #69aaff;
            background: #257de0;
            color: white;
        }

        #publicProfileDialog {
            width: min(480px, calc(100vw - 28px));
            max-height: 86vh;
            padding: 0;
            overflow: auto;
            border: 1px solid #3d4c55;
            border-radius: 18px;
            background: #202426;
            color: #f1f5f7;
            box-shadow: 0 20px 70px #0008;
        }

        #publicProfileDialog::backdrop {
            background: #0009;
            backdrop-filter: blur(3px);
        }

        .pp-head {
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 22px;
            border-bottom: 1px solid #38434a;
        }

        .pp-avatar {
            width: 72px;
            height: 72px;
            flex: 0 0 72px;
            display: grid;
            place-items: center;
            overflow: hidden;
            border: 2px solid #257de0;
            border-radius: 50%;
            background: #182b3d;
            color: #9ccaff;
            font-size: 24px;
            font-weight: 700;
        }

        .pp-avatar img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        .pp-head h2 {
            margin: 0 0 6px;
            font-size: 21px;
        }

        .pp-head p,
        .pp-muted {
            margin: 0;
            color: #a6b3bd;
            font-size: 13px;
        }

        .pp-body {
            padding: 20px 22px;
        }

        .pp-row {
            padding: 12px 0;
            border-bottom: 1px solid #ffffff12;
        }

        .pp-row span {
            display: block;
            margin-bottom: 5px;
            color: #9eabb4;
            font-size: 12px;
        }

        .pp-row strong {
            font-size: 14px;
            overflow-wrap: anywhere;
        }

        .pp-bio {
            margin-top: 18px;
            line-height: 1.6;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
        }

        .pp-footer {
            display: flex;
            justify-content: flex-end;
            padding: 0 22px 20px;
        }

        .pp-close {
            padding: 10px 16px;
            border: 0;
            border-radius: 9px;
            background: #257de0;
            color: white;
            font: inherit;
            cursor: pointer;
        }
    `;

    document.head.append(style);

    const dialog = document.createElement("dialog");

    dialog.id = "publicProfileDialog";
    dialog.setAttribute(
        "aria-labelledby",
        "publicProfileName"
    );

    dialog.innerHTML = `
        <div class="pp-head">
            <div class="pp-avatar" id="ppAvatar"></div>

            <div>
                <h2 id="publicProfileName">Perfil</h2>
                <p id="ppRole"></p>
            </div>
        </div>

        <div class="pp-body" id="ppBody">
            <p class="pp-muted">Carregando perfil...</p>
        </div>

        <div class="pp-footer">
            <button type="button" class="pp-close">Fechar</button>
        </div>
    `;

    document.body.append(dialog);

    const avatar = dialog.querySelector("#ppAvatar");
    const profileName = dialog.querySelector("#publicProfileName");
    const profileRole = dialog.querySelector("#ppRole");
    const profileBody = dialog.querySelector("#ppBody");

    dialog.querySelector(".pp-close").addEventListener(
        "click",
        () => dialog.close()
    );

    PrumoAPI.request = async function (path, options = {}) {
        const result = await originalRequest(path, options);
        const cleanPath = String(path).split("?")[0];

        if (cleanPath === base) {
            connectionResults = Array.isArray(result)
                ? result
                : [];
        }

        if (cleanPath === `${base}/directory`) {
            directoryResults = Array.isArray(result)
                ? result
                : [];
        }

        return result;
    };

    function addProfileButton(card, profile) {
        if (!profile || card.querySelector("[data-public-profile]")) {
            return;
        }

        cardProfiles.set(card, profile);

        const button = document.createElement("button");

        button.type = "button";
        button.className = "public-profile-button";
        button.dataset.publicProfile = "true";
        button.textContent = "Ver perfil";

        card.append(button);
    }

    function decorateWorkspaceCards() {
        const oldCards = document.querySelectorAll(
            "#pageContent .connect-card"
        );

        oldCards.forEach(card => {
            const requestButton = card.querySelector(
                "[data-connect-request]"
            );

            const chatButton = card.querySelector(
                "[data-connect-chat]"
            );

            if (requestButton) {
                const index = Number(
                    requestButton.dataset.connectRequest
                );

                const item = directoryResults[index];

                if (item) {
                    addProfileButton(card, {
                        id: item.id,
                        role: currentUser?.role === "consultor"
                            ? "empresa"
                            : "consultor"
                    });
                }
            } else if (chatButton) {
                const index = Number(
                    chatButton.dataset.connectChat
                );

                const item = connectionResults[index];

                if (item) {
                    addProfileButton(card, {
                        id: currentUser?.role === "consultor"
                            ? item.company_id
                            : item.advisor_id,
                        role: currentUser?.role === "consultor"
                            ? "empresa"
                            : "consultor"
                    });
                }
            }
        });

        const headerCards = document.querySelectorAll(
            "#hcView .hc-card"
        );

        let searchIndex = 0;
        let connectionIndex = 0;

        headerCards.forEach(card => {
            const buttons = Array.from(
                card.querySelectorAll("button")
            );

            const isSearchResult = buttons.some(button =>
                button.textContent.trim() === "Solicitar vínculo"
            );

            if (isSearchResult) {
                const item = directoryResults[searchIndex++];

                if (item) {
                    addProfileButton(card, {
                        id: item.id,
                        role: currentUser?.role === "consultor"
                            ? "empresa"
                            : "consultor"
                    });
                }

                return;
            }

            const item = connectionResults[connectionIndex++];

            if (item) {
                addProfileButton(card, {
                    id: currentUser?.role === "consultor"
                        ? item.company_id
                        : item.advisor_id,
                    role: currentUser?.role === "consultor"
                        ? "empresa"
                        : "consultor"
                });
            }
        });

        addConversationProfileButton();
    }

    function addConversationProfileButton() {
        if (!activeProfile) return;

        const headerChat = document.querySelector(
            "#headerChat .hc-head > div"
        );

        if (
            headerChat &&
            document.querySelector("#headerChat .hc-messages")
        ) {
            addStandaloneButton(
                headerChat,
                activeProfile,
                "Ver perfil",
                "header"
            );
        }

        const workspaceChat = document.getElementById("connectChat");
        const chatTitle = document.getElementById("connectChatTitle");

        if (
            workspaceChat &&
            !workspaceChat.hidden &&
            chatTitle
        ) {
            addStandaloneButton(
                chatTitle.parentElement || chatTitle,
                activeProfile,
                "Ver perfil",
                "workspace"
            );
        }
    }

    function addStandaloneButton(parent, profile, label, location) {
        const selector =
            `[data-public-profile="${location}"]`;

        if (parent.querySelector(selector)) return;

        const button = document.createElement("button");

        button.type = "button";
        button.className = "public-profile-button";
        button.dataset.publicProfile = location;
        button.dataset.profileId = String(profile.id);
        button.dataset.profileRole = profile.role;
        button.textContent = label;

        parent.append(button);
    }

    function addRow(label, value) {
        if (!value) return null;

        const row = document.createElement("div");
        row.className = "pp-row";

        const caption = document.createElement("span");
        caption.textContent = label;

        const content = document.createElement("strong");
        content.textContent = value;

        row.append(caption, content);

        return row;
    }

    async function showProfile(profile) {
        if (!profile || !profile.id || opening) return;

        opening = true;

        profileBody.replaceChildren(
            Object.assign(
                document.createElement("p"),
                {
                    className: "pp-muted",
                    textContent: "Carregando perfil..."
                }
            )
        );

        profileName.textContent = "Perfil";
        profileRole.textContent = "";
        avatar.replaceChildren();

        dialog.showModal();

        try {
            const data = await originalRequest(
                `${base}/directory/${profile.role}/${profile.id}`
            );

            profileName.textContent = data.name || "Perfil";

            profileRole.textContent =
                data.profile_role === "empresa"
                    ? "Perfil da empresa"
                    : "Perfil do consultor";

            avatar.textContent = String(data.name || "P")
                .trim()
                .charAt(0)
                .toUpperCase();

            if (data.photo_data_url) {
                const image = document.createElement("img");

                image.src = data.photo_data_url;
                image.alt = `Foto de ${data.name}`;

                avatar.replaceChildren(image);
            }

            profileBody.replaceChildren();

            const fields = data.profile_role === "empresa"
                ? [
                    ["Nome da empresa", data.name],
                    ["Razão social", data.legal_name],
                    ["CNPJ", data.cnpj],
                    ["Perfil tributário", data.tax_profile]
                ]
                : [
                    ["Nome do consultor", data.name],
                    ["Registro CRC", data.crc]
                ];

            for (const [label, value] of fields) {
                const row = addRow(label, value);
                if (row) profileBody.append(row);
            }

            if (data.bio) {
                const bio = document.createElement("p");
                bio.className = "pp-bio";
                bio.textContent = data.bio;
                profileBody.append(bio);
            }

            if (!profileBody.children.length) {
                profileBody.append(
                    Object.assign(
                        document.createElement("p"),
                        {
                            className: "pp-muted",
                            textContent:
                                "Ainda não há outros detalhes públicos."
                        }
                    )
                );
            }

        } catch (error) {
            profileBody.replaceChildren(
                Object.assign(
                    document.createElement("p"),
                    {
                        className: "pp-muted",
                        textContent: error.message
                    }
                )
            );
        } finally {
            opening = false;
        }
    }

    document.addEventListener("click", event => {
        const button = event.target.closest(
            "[data-public-profile]"
        );

        if (button) {
            event.preventDefault();
            event.stopPropagation();

            const profile = button.dataset.profileId
                ? {
                    id: Number(button.dataset.profileId),
                    role: button.dataset.profileRole
                }
                : cardProfiles.get(
                    button.closest(".connect-card, .hc-card")
                );

            showProfile(profile);
            return;
        }

        const chatButton = event.target.closest(
            "[data-connect-chat], #hcView .hc-card button"
        );

        if (!chatButton) return;

        const card = chatButton.closest(
            ".connect-card, .hc-card"
        );

        const profile = cardProfiles.get(card);

        if (!profile) return;

        const opensConversation =
            chatButton.hasAttribute("data-connect-chat") ||
            chatButton.textContent.trim() === "Conversar";

        if (opensConversation) {
            activeProfile = profile;
        }
    }, true);

    const observer = new MutationObserver(() => {
        if (typeof currentUser !== "undefined" && currentUser) {
            decorateWorkspaceCards();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
})();