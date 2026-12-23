(() => {
    const controls = document.querySelector(".header-controls");
    const badge = document.getElementById("userBadge");

    if (!controls || !badge) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "header-chat-button";
    button.title = "Conexões e mensagens";
    button.setAttribute("aria-label", "Conexões e mensagens");
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");

    button.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round"
             aria-hidden="true">
            <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l1.5-4
                     A8.5 8.5 0 1 1 21 11.5Z"/>
            <path d="M8.5 10h8M8.5 13.5h5"/>
        </svg>

        <span class="header-chat-count" hidden></span>
    `;

    controls.insertBefore(button, badge);

    const count = button.querySelector(".header-chat-count");

    const dialog = document.createElement("dialog");
    dialog.id = "headerChat";
    dialog.setAttribute("aria-labelledby", "hcTitle");

    dialog.innerHTML = `
        <div class="hc-head">
            <div>
                <h2 id="hcTitle">Conexões</h2>
                <p id="hcSubtitle">Conversas e solicitações</p>
            </div>

            <button type="button" id="hcClose"
                    aria-label="Fechar painel">✕</button>
        </div>

        <div class="hc-body">
            <div id="hcView"></div>

            <p id="hcFeedback" class="hc-feedback"
               role="status" aria-live="polite"></p>
        </div>
    `;

    document.body.append(dialog);

    const view = dialog.querySelector("#hcView");
    const title = dialog.querySelector("#hcTitle");
    const subtitle = dialog.querySelector("#hcSubtitle");
    const feedback = dialog.querySelector("#hcFeedback");

    const base = "/profiles/connections";

    let thread = null;
    let version = 0;
    let polling = false;
    let checkingUnread = false;
    let mode = "closed";
    let unreadTotal = 0;
    let toastTimer = null;

    function make(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;

        return element;
    }

    function action(label, handler, primary = false) {
        const element = make(
            "button",
            primary ? "hc-primary" : "",
            label
        );

        element.type = "button";

        element.addEventListener("click", async () => {
            element.disabled = true;
            feedback.textContent = "";

            try {
                await handler();
            } catch (error) {
                feedback.textContent = error.message;
            } finally {
                element.disabled = false;
            }
        });

        return element;
    }

    function nameOf(item) {
        return currentUser?.role === "consultor"
            ? item.company_name
            : item.advisor_name;
    }

    /* Controle local de mensagens lidas */

    function storageKey() {
        return `prumo_chat_read_${currentUser.id}`;
    }

    function readState() {
        try {
            const raw = localStorage.getItem(storageKey());

            return raw
                ? JSON.parse(raw)
                : { initialized: false, threads: {} };
        } catch {
            return { initialized: false, threads: {} };
        }
    }

    function saveState(state) {
        try {
            localStorage.setItem(
                storageKey(),
                JSON.stringify(state)
            );
        } catch {
            feedback.textContent =
                "Não foi possível salvar o controle de leitura neste navegador.";
        }
    }

    function markRead(id, messages) {
        if (!currentUser || id == null || !messages.length) {
            return;
        }

        const state = readState();

        state.threads ||= {};

        const lastId = Math.max(
            ...messages.map(message => Number(message.id) || 0)
        );

        state.threads[id] = Math.max(
            Number(state.threads[id]) || 0,
            lastId
        );

        saveState(state);
    }

    /* Alerta visual */

    const toast = make("div", "", "");
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");

    Object.assign(toast.style, {
        position: "fixed",
        right: "20px",
        bottom: "20px",
        zIndex: "9999",
        maxWidth: "min(340px, calc(100vw - 40px))",
        padding: "16px 20px",
        borderRadius: "14px",
        background: "#1b63b8",
        color: "#ffffff",
        boxShadow: "0 10px 35px #0006",
        fontSize: "14px",
        fontWeight: "600",
        cursor: "pointer",
        display: "none"
    });

    document.body.append(toast);

    function showAlert(total) {
        toast.textContent =
            `Você tem ${total} mensagens não lidas. ` +
            "Clique para abrir as conversas.";

        toast.style.display = "block";

        window.clearTimeout(toastTimer);

        toastTimer = window.setTimeout(() => {
            toast.style.display = "none";
        }, 8000);
    }

    toast.addEventListener("click", () => {
        toast.style.display = "none";
        button.click();
    });

    function updateBadge(total) {
        const previous = unreadTotal;

        unreadTotal = total;

        count.hidden = total === 0;

        count.textContent = total > 9
            ? "9+"
            : String(total);

        button.title = total
            ? `${total} mensagens não lidas`
            : "Conexões e mensagens";

        button.setAttribute(
            "aria-label",
            total
                ? `Conversas, ${total} mensagens não lidas`
                : "Conexões e mensagens"
        );

        if (total > 9 && previous <= 9) {
            showAlert(total);
        }
    }

    /* Verificação de mensagens recebidas */

    async function checkUnread() {
        const shell = document.getElementById("workspaceShell");

        if (
            checkingUnread ||
            document.hidden ||
            !shell ||
            shell.hidden ||
            typeof currentUser === "undefined" ||
            !currentUser ||
            !PrumoAPI.getToken()
        ) {
            return;
        }

        checkingUnread = true;

        try {
            const result = await PrumoAPI.request(base);

            const records = Array.isArray(result)
                ? result
                : [];

            const conversations = records.filter(item =>
                item.id != null && item.can_message
            );

            const snapshots = await Promise.all(
                conversations.map(async item => {
                    const messages = await PrumoAPI.request(
                        `${base}/${item.id}/messages`
                    );

                    return {
                        id: item.id,
                        messages: Array.isArray(messages)
                            ? messages
                            : []
                    };
                })
            );

            const state = readState();
            state.threads ||= {};

            /*
             * Na primeira utilização, o histórico existente
             * começa como lido.
             */
            if (!state.initialized) {
                for (const snapshot of snapshots) {
                    const lastId = Math.max(
                        0,
                        ...snapshot.messages.map(
                            message => Number(message.id) || 0
                        )
                    );

                    state.threads[snapshot.id] = lastId;
                }

                state.initialized = true;
                saveState(state);
                updateBadge(0);
                return;
            }

            let total = 0;

            for (const snapshot of snapshots) {
                /*
                 * Uma conversa aberta é atualizada
                 * pela própria janela de chat.
                 */
                if (
                    dialog.open &&
                    mode === "chat" &&
                    Number(thread) === Number(snapshot.id)
                ) {
                    continue;
                }

                const lastRead = Number(
                    state.threads[snapshot.id] || 0
                );

                total += snapshot.messages.filter(message =>
                    Number(message.id) > lastRead &&
                    Number(message.sender_id) !== Number(currentUser.id)
                ).length;
            }

            updateBadge(total);

        } catch {
            /*
             * Uma falha temporária não encerra a sessão.
             * A próxima verificação tenta novamente.
             */
        } finally {
            checkingUnread = false;
        }
    }

    function resetView(nextMode) {
        version++;
        mode = nextMode;
        thread = null;

        view.replaceChildren();
        feedback.textContent = "";
    }

    /* Lista de conexões */

    async function loadList() {
        resetView("list");

        const requestVersion = version;

        title.textContent = "Conexões";
        subtitle.textContent = "Conversas e solicitações";

        view.append(make(
            "p",
            "hc-muted",
            "Carregando conexões..."
        ));

        try {
            const result = await PrumoAPI.request(base);

            if (requestVersion !== version || !dialog.open) {
                return;
            }

            const records = Array.isArray(result)
                ? result
                : [];

            view.replaceChildren();

            const tabs = make("div", "hc-tabs");

            tabs.append(
                action("Conversas", loadList, true),
                action("Buscar contato", showSearch)
            );

            view.append(tabs);

            if (!records.length) {
                view.append(make(
                    "p",
                    "hc-muted",
                    "Nenhuma conexão ainda."
                ));
            }

            for (const item of records) {
                const card = make("article", "hc-card");

                card.append(make(
                    "h3",
                    "",
                    nameOf(item) || "Contato"
                ));

                const labels = {
                    pendente: "Solicitação pendente",
                    aceita: "Vínculo ativo",
                    recusada: "Recusada",
                    encerrada: "Encerrada"
                };

                card.append(make(
                    "span",
                    "hc-status" +
                        (item.status === "aceita" ? " ativa" : ""),
                    labels[item.status] || item.status
                ));

                const actions = make("div", "hc-actions");

                if (item.can_message) {
                    actions.append(action(
                        "Conversar",
                        () => openChat(item),
                        true
                    ));
                }

                if (item.can_respond && item.id != null) {
                    const respond = async accept => {
                        await PrumoAPI.request(
                            `${base}/${item.id}/response`,
                            {
                                method: "PATCH",
                                body: JSON.stringify({ accept })
                            }
                        );

                        await loadList();

                        feedback.textContent = accept
                            ? "Solicitação aceita."
                            : "Solicitação recusada.";
                    };

                    actions.append(
                        action("Aceitar", () => respond(true)),
                        action("Recusar", () => respond(false))
                    );
                }

                card.append(actions);
                view.append(card);
            }

        } catch (error) {
            if (requestVersion !== version) return;

            view.replaceChildren(action(
                "Tentar novamente",
                loadList
            ));

            feedback.textContent = error.message;
        }
    }

    /* Busca de contatos */

    function showSearch() {
        resetView("search");

        title.textContent = "Buscar contato";

        subtitle.textContent = currentUser?.role === "consultor"
            ? "Pesquise uma empresa por nome ou CNPJ."
            : "Pesquise um consultor pelo nome.";

        view.append(action("Voltar", loadList));

        const form = make("form", "hc-search");
        const input = make("input");

        input.required = true;
        input.minLength = 2;
        input.maxLength = 160;

        input.placeholder = currentUser?.role === "consultor"
            ? "Nome ou CNPJ"
            : "Nome do consultor";

        input.setAttribute("aria-label", input.placeholder);

        const submit = make(
            "button",
            "hc-primary",
            "Buscar"
        );

        submit.type = "submit";

        form.append(input, submit);

        const results = make("div");

        view.append(form, results);

        form.addEventListener("submit", async event => {
            event.preventDefault();

            const query = input.value.trim();

            if (query.length < 2) return;

            const requestVersion = version;

            submit.disabled = true;

            results.replaceChildren(make(
                "p",
                "hc-muted",
                "Buscando..."
            ));

            try {
                const data = await PrumoAPI.request(
                    `${base}/directory?q=${encodeURIComponent(query)}`
                );

                if (requestVersion !== version) return;

                results.replaceChildren();

                if (!data.length) {
                    results.append(make(
                        "p",
                        "hc-muted",
                        "Nenhum resultado."
                    ));
                }

                for (const item of data) {
                    const card = make("article", "hc-card");

                    card.append(make("h3", "", item.name));

                    if (item.cnpj) {
                        card.append(make(
                            "p",
                            "hc-muted",
                            item.cnpj
                        ));
                    }

                    card.append(action(
                        "Solicitar vínculo",
                        async () => {
                            const advisor =
                                currentUser.role === "consultor";

                            const companyId = advisor
                                ? Number(item.id)
                                : Number(currentCompanyId);

                            const advisorId = advisor
                                ? Number(currentUser.id)
                                : Number(item.id);

                            if (!companyId || !advisorId) {
                                throw new Error(
                                    "Selecione uma empresa no cabeçalho."
                                );
                            }

                            await PrumoAPI.request(base, {
                                method: "POST",
                                body: JSON.stringify({
                                    company_id: companyId,
                                    advisor_id: advisorId
                                })
                            });

                            await loadList();

                            feedback.textContent =
                                "Solicitação enviada.";
                        },
                        true
                    ));

                    results.append(card);
                }

            } catch (error) {
                feedback.textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });
    }

    /* Atualização das mensagens */

    async function refreshMessages() {
        if (
            !dialog.open ||
            mode !== "chat" ||
            thread == null ||
            polling
        ) {
            return;
        }

        const requestVersion = version;
        const id = thread;

        polling = true;

        try {
            const data = await PrumoAPI.request(
                `${base}/${id}/messages`
            );

            if (requestVersion !== version) return;

            const list = view.querySelector(".hc-messages");

            if (!list) return;

            const messages = Array.isArray(data)
                ? data
                : [];

            const signature = JSON.stringify(messages);

            if (list.dataset.signature !== signature) {
                const nearBottom =
                    list.scrollHeight -
                    list.scrollTop -
                    list.clientHeight < 60;

                list.dataset.signature = signature;
                list.replaceChildren();

                if (!messages.length) {
                    list.append(make(
                        "p",
                        "hc-muted",
                        "Ainda não há mensagens."
                    ));
                }

                for (const message of messages) {
                    const mine =
                        Number(message.sender_id) ===
                        Number(currentUser.id);

                    const bubble = make(
                        "div",
                        "hc-bubble" + (mine ? " mine" : ""),
                        message.body
                    );

                    const date = new Date(
                        message.created_at
                    );

                    if (!Number.isNaN(date.getTime())) {
                        bubble.append(make(
                            "small",
                            "",
                            date.toLocaleString("pt-BR", {
                                dateStyle: "short",
                                timeStyle: "short"
                            })
                        ));
                    }

                    list.append(bubble);
                }

                if (nearBottom) {
                    list.scrollTop = list.scrollHeight;
                }
            }

            /*
             * As mensagens carregadas na conversa aberta
             * são registradas como lidas.
             */
            markRead(id, messages);

        } catch (error) {
            if (requestVersion === version) {
                feedback.textContent = error.message;
            }
        } finally {
            polling = false;
        }
    }

    /* Abrir conversa */

    async function openChat(item) {
        resetView("chat");

        const requestVersion = version;

        title.textContent = nameOf(item) || "Conversa";
        subtitle.textContent = "Conversa privada";

        view.append(make(
            "p",
            "hc-muted",
            "Abrindo conversa..."
        ));

        try {
            let resolved = item;

            if (
                resolved.id == null &&
                resolved.assignment_id
            ) {
                resolved = await PrumoAPI.request(
                    `${base}/threads/${resolved.assignment_id}`,
                    { method: "POST" }
                );
            }

            if (requestVersion !== version) return;

            if (resolved.id == null) {
                throw new Error(
                    "Não foi possível abrir esta conversa."
                );
            }

            thread = resolved.id;

            view.replaceChildren(action(
                "Voltar",
                async () => {
                    await loadList();
                    await checkUnread();
                }
            ));

            const messages = make(
                "div",
                "hc-messages"
            );

            messages.setAttribute("role", "log");
            messages.setAttribute(
                "aria-label",
                "Mensagens da conversa"
            );

            view.append(messages);

            if (resolved.can_message !== false) {
                const form = make("form", "hc-send");
                const input = make("input");

                input.placeholder = "Escreva uma mensagem";
                input.setAttribute("aria-label", "Mensagem");
                input.maxLength = 2000;
                input.required = true;

                const send = make(
                    "button",
                    "hc-primary",
                    "Enviar"
                );

                send.type = "submit";

                form.append(input, send);
                view.append(form);

                form.addEventListener("submit", async event => {
                    event.preventDefault();

                    const body = input.value.trim();

                    if (!body || thread == null) return;

                    const id = thread;
                    const sendVersion = version;

                    send.disabled = true;

                    try {
                        await PrumoAPI.request(
                            `${base}/${id}/messages`,
                            {
                                method: "POST",
                                body: JSON.stringify({ body })
                            }
                        );

                        if (sendVersion !== version) return;

                        input.value = "";

                        await refreshMessages();
                        input.focus();

                    } catch (error) {
                        feedback.textContent = error.message;
                    } finally {
                        send.disabled = false;
                    }
                });
            }

            await refreshMessages();

        } catch (error) {
            if (requestVersion !== version) return;

            view.replaceChildren(action(
                "Voltar",
                loadList
            ));

            feedback.textContent = error.message;
        }
    }

    /* Abrir e fechar painel */

    button.addEventListener("click", () => {
        if (dialog.open) {
            dialog.close();
            return;
        }

        toast.style.display = "none";

        dialog.showModal();

        button.setAttribute(
            "aria-expanded",
            "true"
        );

        loadList();
    });

    dialog.querySelector("#hcClose")
        .addEventListener("click", () => {
            dialog.close();
        });

    dialog.addEventListener("close", () => {
        version++;
        thread = null;
        mode = "closed";

        button.setAttribute(
            "aria-expanded",
            "false"
        );

        button.focus();
        checkUnread();
    });

    dialog.addEventListener("click", event => {
        if (event.target !== dialog) return;

        const rect = dialog.getBoundingClientRect();

        if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
        ) {
            dialog.close();
        }
    });

    /* Atualização periódica */

    window.setInterval(() => {
        if (
            !document.hidden &&
            dialog.open &&
            mode === "chat"
        ) {
            refreshMessages();
        }
    }, 10000);

    window.setInterval(checkUnread, 30000);

    window.setTimeout(checkUnread, 3000);

    document.addEventListener(
        "visibilitychange",
        () => {
            if (!document.hidden) {
                checkUnread();
            }
        }
    );
})();