(() => {
    icons.connections = `
        <path d="M8 12h8"/>
        <path d="M9 8H6a4 4 0 0 0 0 8h3"/>
        <path d="M15 8h3a4 4 0 0 1 0 8h-3"/>
    `;

    pages.push({
        route: "conexoes",
        title: "Conexões",
        icon: "connections",
        description: "Solicitações e conversas."
    });

    const base = "/profiles/connections";
    const esc = escapeHTML;

    let connections = [];
    let directoryResults = [];
    let activeThread = null;
    let chatVersion = 0;
    let chatBusy = false;

    const statusLabels = {
        pendente: "Pendente",
        aceita: "Vínculo ativo",
        recusada: "Recusada",
        encerrada: "Encerrado"
    };

    function advisor() {
        return currentUser.role === "consultor";
    }

    function connectionCard(item, index) {
        const name = advisor()
            ? item.company_name
            : item.advisor_name;

        const status = statusLabels[item.status] || item.status;

        return `
            <article class="connect-card">
                <div class="connect-card-top">
                    <h3>${esc(name)}</h3>

                    <span class="connect-status ${esc(item.status)}">
                        ${esc(status)}
                    </span>
                </div>

                <p>
                    ${item.initiator_role === currentUser.role
                        ? "Solicitação iniciada por você"
                        : item.initiator_role
                            ? "Solicitação recebida"
                            : "Vínculo existente"}
                </p>

                <div class="connect-actions">
                    <button
                        type="button"
                        class="secondary-button"
                        data-connect-chat="${index}"
                    >
                        Conversar
                    </button>

                    ${item.can_respond ? `
                        <button
                            type="button"
                            class="primary-button"
                            data-connect-accept="${index}"
                        >
                            Aceitar
                        </button>

                        <button
                            type="button"
                            class="connect-danger"
                            data-connect-reject="${index}"
                        >
                            Recusar
                        </button>
                    ` : ""}

                    ${item.status === "aceita" ? `
                        <button
                            type="button"
                            class="connect-danger"
                            data-connect-end="${index}"
                        >
                            Encerrar vínculo
                        </button>
                    ` : ""}
                </div>
            </article>
        `;
    }

    pageRenderers.conexoes = async function () {
        const data = await PrumoAPI.request(base);

        connections = Array.isArray(data) ? data : [];
        directoryResults = [];
        activeThread = null;
        chatVersion++;

        const incoming = connections.filter(
            item => item.can_respond
        ).length;

        return `
            <div class="connect-ui">
                <section class="connect-banner">
                    <span class="connect-eyebrow">COLABORAÇÃO</span>
                    <h2>Conexões</h2>
                    <p>
                        ${advisor()
                            ? "Encontre empresas e acompanhe suas solicitações."
                            : "Encontre consultores e acompanhe suas solicitações."}
                    </p>
                </section>

                <div class="connect-summary">
                    <article class="connect-stat">
                        <span>Respostas pendentes</span>
                        <strong>${incoming}</strong>
                    </article>

                    <article class="connect-stat">
                        <span>Vínculos ativos</span>
                        <strong>
                            ${connections.filter(
                                item => item.status === "aceita"
                            ).length}
                        </strong>
                    </article>
                </div>

                <section class="connect-panel">
                    <h3>${advisor() ? "Buscar empresa" : "Buscar consultor"}</h3>

                    <form id="connectSearch" class="connect-search">
                        <label>
                            ${advisor() ? "Nome ou CNPJ" : "Nome do consultor"}
                            <input
                                name="query"
                                minlength="2"
                                maxlength="160"
                                required
                            >
                        </label>

                        <button class="primary-button" type="submit">
                            Buscar
                        </button>
                    </form>

                    <div id="connectResults" role="status"></div>
                </section>

                <section class="connect-panel">
                    <div class="connect-card-top">
                        <h3>Solicitações e vínculos</h3>

                        <button
                            type="button"
                            class="secondary-button"
                            data-connect-refresh
                        >
                            Atualizar
                        </button>
                    </div>

                    <div class="connect-grid">
                        ${connections.length
                            ? connections.map(connectionCard).join("")
                            : `<p class="muted">Nenhuma conexão encontrada.</p>`}
                    </div>
                </section>

                <p id="connectFeedback" role="status"></p>

                <section id="connectChat" class="connect-panel" hidden>
                    <h3 id="connectChatTitle">Conversa</h3>

                    <div
                        id="connectMessages"
                        class="connect-messages"
                        role="log"
                        aria-label="Mensagens"
                    ></div>

                    <form id="connectMessageForm" class="connect-search">
                        <label>
                            Mensagem
                            <input
                                name="body"
                                maxlength="2000"
                                autocomplete="off"
                                required
                            >
                        </label>

                        <button type="submit" class="primary-button">
                            Enviar
                        </button>
                    </form>
                </section>
            </div>
        `;
    };

    function feedback(text) {
        const element = document.getElementById("connectFeedback");

        if (element) {
            element.textContent = text;
        }
    }

    async function loadMessages(thread, version) {
        if (chatBusy) return;

        chatBusy = true;

        try {
            const messages = await PrumoAPI.request(
                `${base}/${thread}/messages`
            );

            if (version !== chatVersion) return;

            const list = document.getElementById("connectMessages");
            if (!list) return;

            const signature = JSON.stringify(messages);

            if (list.dataset.signature === signature) return;

            const nearBottom =
                list.scrollHeight - list.scrollTop - list.clientHeight < 40;

            list.dataset.signature = signature;
            list.replaceChildren();

            if (!messages.length) {
                const empty = document.createElement("p");
                empty.textContent = "Ainda não há mensagens.";
                list.append(empty);
            }

            for (const message of messages) {
                const bubble = document.createElement("article");

                bubble.className = Number(message.sender_id) ===
                    Number(currentUser.id)
                    ? "connect-bubble mine"
                    : "connect-bubble";

                const text = document.createElement("p");
                text.textContent = message.body;

                const time = document.createElement("small");
                time.textContent = new Date(
                    message.created_at
                ).toLocaleString("pt-BR");

                bubble.append(text, time);
                list.append(bubble);
            }

            if (nearBottom || messages.length <= 1) {
                list.scrollTop = list.scrollHeight;
            }

        } catch (error) {
            if (version === chatVersion) feedback(error.message);
        } finally {
            chatBusy = false;
        }
    }

    async function openChat(index) {
        let item = connections[index];
        if (!item) return;

        const version = ++chatVersion;

        if (item.id == null) {
            item = await PrumoAPI.request(
                `${base}/threads/${item.assignment_id}`,
                { method: "POST" }
            );

            if (version !== chatVersion) return;

            connections[index] = item;
        }

        activeThread = item.id;

        const panel = document.getElementById("connectChat");
        const form = document.getElementById("connectMessageForm");
        const list = document.getElementById("connectMessages");

        if (!panel || !form || !list) return;

        document.getElementById("connectChatTitle").textContent =
            `Conversa · ${advisor()
                ? item.company_name
                : item.advisor_name}`;

        list.replaceChildren();
        delete list.dataset.signature;

        form.reset();
        form.hidden = !item.can_message;
        panel.hidden = false;

        await loadMessages(activeThread, version);

        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    document.addEventListener("submit", async event => {
        const form = event.target;

        if (form.id === "connectSearch") {
            event.preventDefault();

            const query = String(
                new FormData(form).get("query") || ""
            ).trim();

            const results = document.getElementById("connectResults");
            results.textContent = "Buscando...";

            try {
                const data = await PrumoAPI.request(
                    `${base}/directory?q=${encodeURIComponent(query)}`
                );

                if (!results.isConnected) return;

                directoryResults = data;

                results.innerHTML = `
                    ${!advisor() ? `
                        <label class="connect-own-company">
                            Sua empresa
                            <select id="connectOwnCompany">
                                ${companies.map(company => `
                                    <option value="${Number(company.id)}">
                                        ${esc(company.name)}
                                    </option>
                                `).join("")}
                            </select>
                        </label>
                    ` : ""}

                    <div class="connect-grid">
                        ${data.length ? data.map((item, index) => `
                            <article class="connect-card">
                                <h3>${esc(item.name)}</h3>
                                ${item.cnpj
                                    ? `<p>CNPJ ${esc(item.cnpj)}</p>`
                                    : ""}

                                <button
                                    type="button"
                                    class="secondary-button"
                                    data-connect-request="${index}"
                                >
                                    Enviar solicitação
                                </button>
                            </article>
                        `).join("") : `<p>Nenhum resultado.</p>`}
                    </div>
                `;

            } catch (error) {
                results.textContent = error.message;
            }
        }

        if (form.id === "connectMessageForm") {
            event.preventDefault();

            if (!activeThread) return;

            const body = String(
                new FormData(form).get("body") || ""
            ).trim();

            if (!body) return;

            const button = form.querySelector("button");
            const thread = activeThread;
            const version = chatVersion;

            button.disabled = true;

            try {
                await PrumoAPI.request(
                    `${base}/${thread}/messages`,
                    {
                        method: "POST",
                        body: JSON.stringify({ body })
                    }
                );

                if (version !== chatVersion) return;

                form.reset();

                const list = document.getElementById("connectMessages");
                if (list) list.scrollTop = list.scrollHeight;

                await loadMessages(thread, version);

            } catch (error) {
                feedback(error.message);
            } finally {
                button.disabled = false;
            }
        }
    });

    document.addEventListener("click", async event => {
        const button = event.target.closest("button");
        if (!button || getRoute() !== "conexoes") return;

        const data = button.dataset;

        if (button.hasAttribute("data-connect-refresh")) {
            await renderPage();
            return;
        }

        button.disabled = true;

        try {
            if (data.connectChat !== undefined) {
                await openChat(Number(data.connectChat));
            }

            if (data.connectRequest !== undefined) {
                const target = directoryResults[
                    Number(data.connectRequest)
                ];

                if (!target) return;

                const ownCompany = document.getElementById(
                    "connectOwnCompany"
                );

                const payload = advisor()
                    ? {
                        company_id: target.id,
                        advisor_id: currentUser.id
                    }
                    : {
                        company_id: Number(ownCompany?.value),
                        advisor_id: target.id
                    };

                if (!payload.company_id) {
                    feedback("Cadastre e selecione sua empresa.");
                    return;
                }

                await PrumoAPI.request(base, {
                    method: "POST",
                    body: JSON.stringify(payload)
                });

                await renderPage();
                feedback("Solicitação enviada.");
            }

            if (
                data.connectAccept !== undefined ||
                data.connectReject !== undefined
            ) {
                const accept = data.connectAccept !== undefined;
                const index = Number(
                    accept ? data.connectAccept : data.connectReject
                );

                const item = connections[index];
                if (!item?.id) return;

                await PrumoAPI.request(
                    `${base}/${item.id}/response`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({ accept })
                    }
                );

                await renderPage();
                feedback(accept ? "Vínculo aprovado." : "Solicitação recusada.");
            }

            if (data.connectEnd !== undefined) {
                const item = connections[Number(data.connectEnd)];

                if (!item?.assignment_id) return;

                if (!window.confirm("Encerrar o acesso deste vínculo?")) {
                    return;
                }

                await PrumoAPI.request(
                    `/profiles/assignments/${item.assignment_id}/status`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({ status: "encerrado" })
                    }
                );

                await renderPage();
                feedback("Vínculo encerrado.");
            }

        } catch (error) {
            feedback(error.message);
        } finally {
            button.disabled = false;
        }
    });

    window.setInterval(() => {
        const panel = document.getElementById("connectChat");

        if (
            getRoute() === "conexoes" &&
            panel &&
            !panel.hidden &&
            activeThread
        ) {
            loadMessages(activeThread, chatVersion);
        }
    }, 10000);
})();