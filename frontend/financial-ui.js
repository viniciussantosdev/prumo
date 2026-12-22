(() => {
    const byId = id => document.getElementById(id);

    const shell = byId("workspaceShell");
    const toolbar = byId("financialToolbar");
    const dialog = byId("financialDialog");

    const companySelect = byId("companySelect");
    const monthSelect = byId("monthSelect");

    const form = byId("financialForm");
    const list = byId("financialList");
    const title = byId("financialDialogTitle");

    const message = byId("financialMessage");
    const feedback = byId("financialFeedback");

    const newButton = byId("newFinancialRecord");
    const manageButton = byId("manageFinancialRecords");
    const backButton = byId("backToFinancialList");
    const closeButton = byId("closeFinancialDialog");

    const field = name => form.elements.namedItem(name);

    let user = null;
    let mode = null;
    let editingId = null;
    let context = null;
    let records = [];
    let busy = false;


    function setMessage(text, type = "error") {
        message.textContent = text;
        message.className = `form-message ${type}`;
    }


    function setBusy(value) {
        busy = value;

        form.inert = value;
        list.inert = value;
        closeButton.disabled = value;
    }


    function currentMode() {
        const route = window.location.hash
            .replace(/^#\/?/, "")
            .split("?")[0];

        if (route === "lancamentos") {
            return "entries";
        }

        if (route === "orcamentos") {
            return "budgets";
        }

        return null;
    }


    function updateToolbar() {
        const selectedMode = currentMode();

        toolbar.hidden = !(
            user?.role === "cliente" &&
            companySelect.value &&
            selectedMode
        );

        if (toolbar.hidden) return;

        newButton.textContent =
            selectedMode === "entries"
                ? "Novo lançamento"
                : "Novo orçamento";

        manageButton.textContent =
            selectedMode === "entries"
                ? "Gerenciar lançamentos"
                : "Gerenciar orçamentos";
    }


    function captureContext() {
        mode = currentMode();

        context = {
            companyId: Number(companySelect.value),
            month: monthSelect.value
        };

        return Boolean(
            mode &&
            context.companyId &&
            context.month
        );
    }


    function defaultEntryDate() {
        const now = new Date();

        const today = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");

        return today.startsWith(context.month)
            ? today
            : `${context.month}-01`;
    }


    function validatePeriod(period) {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
            throw new Error(
                "Informe um mês e ano válidos."
            );
        }

        const year = Number(period.slice(0, 4));

        if (year < 2000 || year > 2100) {
            throw new Error(
                "O ano deve estar entre 2000 e 2100."
            );
        }
    }


    function configureForm() {
        const isEntry = mode === "entries";

        byId("entryKindField").hidden = !isEntry;
        byId("entryDescriptionField").hidden = !isEntry;
        byId("entryDateField").hidden = !isEntry;
        byId("entryPaidField").hidden = !isEntry;
        byId("budgetMonthField").hidden = isEntry;

        field("description").required = isEntry;
        field("description").disabled = !isEntry;

        field("entry_date").required = isEntry;
        field("entry_date").disabled = !isEntry;

        field("month").required = !isEntry;
        field("month").disabled = isEntry;

        field("entry_date").min = "2000-01-01";
        field("entry_date").max = "2100-12-31";

        field("month").min = "2000-01";
        field("month").max = "2100-12";
    }


    function openDialog() {
        setMessage("");

        if (!dialog.open) {
            dialog.showModal();
        }
    }


    function showForm(record = null) {
        editingId = record
            ? Number(record.id)
            : null;

        form.reset();
        configureForm();

        list.hidden = true;
        form.hidden = false;
        backButton.hidden = !record;

        const isEntry = mode === "entries";

        title.textContent = record
            ? (
                isEntry
                    ? "Editar lançamento"
                    : "Editar orçamento"
            )
            : (
                isEntry
                    ? "Novo lançamento"
                    : "Novo orçamento"
            );

        field("category").value =
            record?.category || "";

        field("amount").value = record
            ? (
                isEntry
                    ? record.amount
                    : record.planned_amount
            )
            : "";

        if (isEntry) {
            field("kind").value =
                record?.kind || "income";

            field("description").value =
                record?.description || "";

            field("entry_date").value =
                record?.entry_date || defaultEntryDate();

            field("paid").checked =
                Boolean(record?.paid);

        } else {
            field("month").value =
                record?.month || context.month;
        }

        setMessage("");
    }


    async function fetchRecords() {
        if (mode === "entries") {
            const data = await PrumoAPI.request(
                "/entries",
                { cache: "no-store" }
            );

            return data.filter(
                item =>
                    Number(item.company_id) ===
                    context.companyId
            );
        }

        const query = new URLSearchParams({
            company_id: String(context.companyId)
        });

        return PrumoAPI.request(
            `/financial-management/budgets?${query}`,
            { cache: "no-store" }
        );
    }


    function recordDescription(record) {
        if (mode === "entries") {
            return {
                title: record.description,

                detail: [
                    record.kind === "income"
                        ? "Receita"
                        : "Despesa",

                    record.category,
                    formatDate(record.entry_date),
                    formatMoney(record.amount),

                    record.paid
                        ? "Concluído"
                        : "Pendente"
                ].join(" · ")
            };
        }

        return {
            title: record.category,

            detail: [
                record.month,
                formatMoney(record.planned_amount)
            ].join(" · ")
        };
    }


    function renderRecordList() {
        form.hidden = true;
        list.hidden = false;

        title.textContent = mode === "entries"
            ? "Gerenciar lançamentos"
            : "Gerenciar orçamentos";

        list.replaceChildren();

        if (!records.length) {
            const empty = document.createElement("p");

            empty.className = "empty-state";
            empty.textContent =
                "Nenhum registro encontrado.";

            list.appendChild(empty);
            return;
        }

        for (const record of records) {
            const description = recordDescription(record);

            const card = document.createElement("article");
            card.className = "financial-record";

            const name = document.createElement("strong");
            name.textContent = description.title;

            const details = document.createElement("p");
            details.textContent = description.detail;

            const actions = document.createElement("div");
            actions.className = "inline-actions";

            const edit = document.createElement("button");

            edit.type = "button";
            edit.className = "secondary-button";
            edit.textContent = "Editar";

            edit.addEventListener("click", () => {
                if (!busy) {
                    showForm(record);
                }
            });

            const remove = document.createElement("button");

            remove.type = "button";
            remove.className =
                "secondary-button financial-delete";

            remove.textContent = "Excluir";

            remove.addEventListener("click", () => {
                removeRecord(record);
            });

            actions.append(edit, remove);
            card.append(name, details, actions);
            list.appendChild(card);
        }
    }


    async function openList() {
        openDialog();
        setBusy(true);
        setMessage("Carregando registros...", "info");

        try {
            records = await fetchRecords();

            renderRecordList();
            setMessage("");

        } catch (error) {
            form.hidden = true;
            list.hidden = true;

            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    }


    function refreshWorkspace(
        text,
        selectedPeriod = null
    ) {
        if (
            selectedPeriod &&
            monthSelect.value !== selectedPeriod
        ) {
            monthSelect.value = selectedPeriod;

            monthSelect.dispatchEvent(
                new Event("change", {
                    bubbles: true
                })
            );

        } else if (typeof renderPage === "function") {
            renderPage();
        }

        feedback.textContent = text;
    }


    async function removeRecord(record) {
        if (busy) return;

        const confirmed = window.confirm(
            "Deseja excluir este registro? " +
            "A exclusão não poderá ser desfeita."
        );

        if (!confirmed) return;

        setBusy(true);

        try {
            await PrumoAPI.request(
                `/financial-management/${mode}/${record.id}`,
                { method: "DELETE" }
            );

            records = records.filter(
                item => item.id !== record.id
            );

            renderRecordList();

            setMessage(
                "Registro excluído.",
                "success"
            );

            refreshWorkspace(
                "Registro excluído com sucesso."
            );

        } catch (error) {
            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    }


    function buildPayload() {
        const fields = new FormData(form);

        const category = String(
            fields.get("category") || ""
        ).trim();

        const amount = String(
            fields.get("amount") || ""
        );

        if (!category) {
            throw new Error(
                "Informe a categoria."
            );
        }

        const payload = {
            company_id: context.companyId,
            category
        };

        if (mode === "entries") {
            const description = String(
                fields.get("description") || ""
            ).trim();

            const entryDate = String(
                fields.get("entry_date") || ""
            );

            if (!description) {
                throw new Error(
                    "Informe a descrição."
                );
            }

            validatePeriod(
                entryDate.slice(0, 7)
            );

            payload.kind = fields.get("kind");
            payload.description = description;
            payload.amount = amount;
            payload.entry_date = entryDate;
            payload.paid = fields.get("paid") === "on";

        } else {
            const month = String(
                fields.get("month") || ""
            );

            validatePeriod(month);

            payload.month = month;
            payload.planned_amount = amount;
        }

        return payload;
    }


    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (busy) return;

        let payload;

        try {
            payload = buildPayload();

        } catch (error) {
            setMessage(error.message);
            return;
        }

        const path = editingId
            ? `/financial-management/${mode}/${editingId}`
            : `/${mode}`;

        const selectedPeriod = mode === "entries"
            ? payload.entry_date.slice(0, 7)
            : payload.month;

        setBusy(true);
        setMessage("Salvando registro...", "info");

        try {
            await PrumoAPI.request(path, {
                method: editingId ? "PUT" : "POST",
                body: JSON.stringify(payload)
            });

            dialog.close();

            refreshWorkspace(
                "Registro salvo. Período atualizado.",
                selectedPeriod
            );

        } catch (error) {
            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    });


    newButton.addEventListener("click", () => {
        if (busy || !captureContext()) return;

        openDialog();
        showForm();
    });


    manageButton.addEventListener("click", async () => {
        if (busy || !captureContext()) return;

        await openList();
    });


    backButton.addEventListener("click", async () => {
        if (busy) return;

        await openList();
    });


    closeButton.addEventListener("click", () => {
        if (!busy) {
            dialog.close();
        }
    });


    dialog.addEventListener("cancel", event => {
        if (busy) {
            event.preventDefault();
        }
    });


    window.addEventListener(
        "hashchange",
        updateToolbar
    );

    companySelect.addEventListener(
        "change",
        updateToolbar
    );

    monthSelect.addEventListener(
        "change",
        updateToolbar
    );


    async function initializeFinancialControls() {
        try {
            user = await PrumoAPI.request("/auth/me");
            updateToolbar();

        } catch (error) {
            toolbar.hidden = true;

            console.error(
                "Falha ao carregar controles financeiros.",
                error.message
            );
        }
    }


    if (!shell.hidden) {
        initializeFinancialControls();
        return;
    }

    const observer = new MutationObserver(() => {
        if (!shell.hidden) {
            observer.disconnect();
            initializeFinancialControls();
        }
    });

    observer.observe(shell, {
        attributes: true,
        attributeFilter: ["hidden"]
    });
})();