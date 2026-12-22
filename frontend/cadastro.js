const cadastroMessage = document.getElementById("cadastroMessage");
const companySection = document.getElementById("companySection");
const advisorSection = document.getElementById("advisorSection");
const companyForm = document.getElementById("companyForm");
const companyPicker = document.getElementById("companyPicker");
const advisorForm = document.getElementById("advisorForm");

const advisorName = document.getElementById("advisorName");
const advisorEmail = document.getElementById("advisorEmail");
const passwordField = document.getElementById("passwordField");

let myCompanies = [];
let editingCompanyId = null;
let originalAdvisorEmail = "";
let advisorPhotoUrl = null;
let pendingCompanyPhoto = null;
let busy = false;


function showCadastroMessage(message, type = "error") {
    cadastroMessage.textContent = message;
    cadastroMessage.className = `form-message ${type}`;
}


function handleCadastroError(error) {
    if (error.status === 401) {
        PrumoAPI.clearSession();
        window.location.replace("/");
        return;
    }

    showCadastroMessage(error.message);
}


function setBusy(value) {
    busy = value;

    companySection.inert = value;
    advisorSection.inert = value;
}


function displayPhoto(previewId, placeholderId, url, name) {
    const preview = document.getElementById(previewId);
    const placeholder = document.getElementById(placeholderId);

    if (url) {
        preview.src = url;
        preview.hidden = false;
        placeholder.hidden = true;
    } else {
        preview.removeAttribute("src");
        preview.hidden = true;
        placeholder.hidden = false;

        placeholder.textContent = String(name || "P")
            .trim()
            .charAt(0)
            .toUpperCase() || "P";
    }
}


function showCompanyPhoto(url, name) {
    displayPhoto(
        "companyPhotoPreview",
        "companyPhotoPlaceholder",
        url,
        name || "Empresa"
    );
}


function showAdvisorPhoto(url, name) {
    displayPhoto(
        "photoPreview",
        "photoPlaceholder",
        url,
        name || advisorName.value
    );
}


function readImageFile(file) {
    return new Promise((resolve, reject) => {
        if (!["image/jpeg", "image/png"].includes(file.type)) {
            reject(new Error("Escolha uma imagem JPG ou PNG."));
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            reject(new Error("A imagem deve ter até 2 MB."));
            return;
        }

        const reader = new FileReader();

        reader.onload = () => resolve(String(reader.result));

        reader.onerror = () => reject(
            new Error("Não foi possível ler a imagem.")
        );

        reader.readAsDataURL(file);
    });
}


function fillCompanyForm(company = null) {
    companyForm.reset();

    editingCompanyId = company ? Number(company.id) : null;
    pendingCompanyPhoto = null;

    companyPicker.value = company ? String(company.id) : "";

    document.getElementById("companyFormTitle").textContent =
        company ? "Editar empresa" : "Cadastrar empresa";

    const fields = companyForm.elements;

    fields.namedItem("name").value = company?.name || "";
    fields.namedItem("legal_name").value = company?.legal_name || "";
    fields.namedItem("cnpj").value = company?.cnpj || "";
    fields.namedItem("contact_email").value =
        company?.contact_email || "";
    fields.namedItem("phone").value = company?.phone || "";

    const taxSelect = fields.namedItem("tax_profile");
    const taxProfile = company?.tax_profile || "Demonstrativo";

    if (!Array.from(taxSelect.options).some(
        option => option.value === taxProfile
    )) {
        taxSelect.add(new Option(taxProfile, taxProfile));
    }

    taxSelect.value = taxProfile;

    showCompanyPhoto(
        company?.photo_data_url,
        company?.name
    );
}


async function loadCompanies(selectedId = null) {
    myCompanies = await PrumoAPI.request("/onboarding/companies");

    companyPicker.replaceChildren(
        new Option("Nova empresa", "")
    );

    for (const company of myCompanies) {
        companyPicker.add(
            new Option(
                `${company.name} · ${company.cnpj || "Incompleto"}`,
                String(company.id)
            )
        );
    }

    const selected = myCompanies.find(
        company => String(company.id) === String(selectedId)
    );

    fillCompanyForm(selected || myCompanies[0] || null);
}


function updateCachedCompany(saved) {
    myCompanies = myCompanies.map(company =>
        company.id === saved.id ? saved : company
    );
}


companyPicker.addEventListener("change", () => {
    const company = myCompanies.find(
        item => String(item.id) === companyPicker.value
    );

    fillCompanyForm(company || null);
    showCadastroMessage("");
});


document.getElementById("newCompanyButton")
    .addEventListener("click", () => {
        fillCompanyForm(null);
        showCadastroMessage("");
    });


companyForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (busy) return;

    const fields = new FormData(companyForm);
    const id = editingCompanyId;

    const payload = {
        name: String(fields.get("name") || "").trim(),
        legal_name: String(fields.get("legal_name") || "").trim(),
        cnpj: String(fields.get("cnpj") || "").trim(),
        tax_profile: fields.get("tax_profile"),

        contact_email: String(
            fields.get("contact_email") || ""
        ).trim() || null,

        phone: String(fields.get("phone") || "").trim() || null,

        photo_base64: !id ? pendingCompanyPhoto : null
    };

    const path = id
        ? `/onboarding/companies/${id}`
        : "/onboarding/companies";

    setBusy(true);
    showCadastroMessage("Salvando empresa...", "info");

    try {
        const saved = await PrumoAPI.request(path, {
            method: id ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        await loadCompanies(saved.id);

        showCadastroMessage(
            "Empresa salva com sucesso.",
            "success"
        );

    } catch (error) {
        handleCadastroError(error);

    } finally {
        setBusy(false);
    }
});


function fillAdvisorForm(profile) {
    advisorName.value = profile.name || "";
    advisorEmail.value = profile.email || "";

    originalAdvisorEmail = (profile.email || "").toLowerCase();

    advisorForm.elements.namedItem("crc").value =
        profile.crc || "";

    advisorForm.elements.namedItem("phone").value =
        profile.phone || "";

    advisorForm.elements.namedItem("bio").value =
        profile.bio || "";

    advisorForm.elements.namedItem("current_password").value = "";

    passwordField.hidden = true;

    advisorPhotoUrl = profile.photo_data_url || null;

    showAdvisorPhoto(advisorPhotoUrl, profile.name);
}


advisorEmail.addEventListener("input", () => {
    const changed = advisorEmail.value.trim().toLowerCase()
        !== originalAdvisorEmail;

    passwordField.hidden = !changed;

    const password = advisorForm.elements.namedItem(
        "current_password"
    );

    password.required = changed;

    if (!changed) {
        password.value = "";
    }
});


advisorForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (busy) return;

    const fields = new FormData(advisorForm);

    const payload = {
        name: String(fields.get("name") || "").trim(),
        email: String(fields.get("email") || "").trim(),
        crc: String(fields.get("crc") || "").trim() || null,
        phone: String(fields.get("phone") || "").trim() || null,
        bio: String(fields.get("bio") || "").trim() || null,

        current_password:
            fields.get("current_password") || null
    };

    setBusy(true);
    showCadastroMessage("Salvando perfil...", "info");

    try {
        const profile = await PrumoAPI.request(
            "/onboarding/advisor-profile",
            {
                method: "PUT",
                body: JSON.stringify(payload)
            }
        );

        fillAdvisorForm(profile);

        showCadastroMessage(
            "Perfil atualizado com sucesso.",
            "success"
        );

    } catch (error) {
        handleCadastroError(error);

    } finally {
        setBusy(false);
    }
});


/* FOTO DA EMPRESA */

document.getElementById("companyPhotoInput")
    .addEventListener("change", async event => {
        const input = event.target;
        const file = input.files[0];

        if (!file || busy) return;

        setBusy(true);

        try {
            const dataUrl = await readImageFile(file);
            const encoded = dataUrl.split(",")[1];

            showCompanyPhoto(
                dataUrl,
                companyForm.elements.namedItem("name").value
            );

            if (!editingCompanyId) {
                pendingCompanyPhoto = encoded;

                showCadastroMessage(
                    "Imagem selecionada. Salve a empresa para confirmar.",
                    "info"
                );

                return;
            }

            showCadastroMessage(
                "Salvando imagem da empresa...",
                "info"
            );

            const saved = await PrumoAPI.request(
                `/onboarding/companies/${editingCompanyId}/photo`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        photo_base64: encoded
                    })
                }
            );

            updateCachedCompany(saved);

            showCompanyPhoto(saved.photo_data_url, saved.name);

            showCadastroMessage(
                "Imagem da empresa atualizada.",
                "success"
            );

        } catch (error) {
            const company = myCompanies.find(
                item => item.id === editingCompanyId
            );

            if (company) {
                showCompanyPhoto(
                    company.photo_data_url,
                    company.name
                );
            }

            handleCadastroError(error);

        } finally {
            input.value = "";
            setBusy(false);
        }
    });


document.getElementById("removeCompanyPhoto")
    .addEventListener("click", async () => {
        if (busy) return;

        if (!editingCompanyId) {
            pendingCompanyPhoto = null;
            showCompanyPhoto(null);

            showCadastroMessage("Imagem removida.", "success");
            return;
        }

        setBusy(true);

        try {
            const saved = await PrumoAPI.request(
                `/onboarding/companies/${editingCompanyId}/photo`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        remove_photo: true
                    })
                }
            );

            updateCachedCompany(saved);
            showCompanyPhoto(null, saved.name);

            showCadastroMessage(
                "Imagem da empresa removida.",
                "success"
            );

        } catch (error) {
            handleCadastroError(error);

        } finally {
            setBusy(false);
        }
    });


/* FOTO DO CONSULTOR */

document.getElementById("photoInput")
    .addEventListener("change", async event => {
        const input = event.target;
        const file = input.files[0];

        if (!file || busy) return;

        setBusy(true);

        try {
            const dataUrl = await readImageFile(file);
            const encoded = dataUrl.split(",")[1];

            showAdvisorPhoto(dataUrl);

            showCadastroMessage(
                "Salvando foto de perfil...",
                "info"
            );

            const profile = await PrumoAPI.request(
                "/onboarding/advisor-photo",
                {
                    method: "PUT",
                    body: JSON.stringify({
                        photo_base64: encoded
                    })
                }
            );

            advisorPhotoUrl = profile.photo_data_url;

            showAdvisorPhoto(
                advisorPhotoUrl,
                advisorName.value
            );

            showCadastroMessage(
                "Foto de perfil atualizada.",
                "success"
            );

        } catch (error) {
            showAdvisorPhoto(advisorPhotoUrl);
            handleCadastroError(error);

        } finally {
            input.value = "";
            setBusy(false);
        }
    });


document.getElementById("removePhotoButton")
    .addEventListener("click", async () => {
        if (busy) return;

        setBusy(true);

        try {
            await PrumoAPI.request(
                "/onboarding/advisor-photo",
                {
                    method: "PUT",
                    body: JSON.stringify({
                        remove_photo: true
                    })
                }
            );

            advisorPhotoUrl = null;
            showAdvisorPhoto(null);

            showCadastroMessage(
                "Foto de perfil removida.",
                "success"
            );

        } catch (error) {
            handleCadastroError(error);

        } finally {
            setBusy(false);
        }
    });


/* INICIALIZAÇÃO */

async function initializeCadastro() {
    if (!PrumoAPI.getToken()) {
        window.location.replace("/");
        return;
    }

    try {
        const user = await PrumoAPI.request("/auth/me");

        document.getElementById(
            "cadastroSubtitle"
        ).textContent = `Conta de ${user.name}`;

        if (user.role === "cliente") {
            await loadCompanies();
            companySection.hidden = false;
            return;
        }

        if (user.role === "consultor") {
            const profile = await PrumoAPI.request(
                "/onboarding/advisor-profile"
            );

            fillAdvisorForm(profile);
            advisorSection.hidden = false;
            return;
        }

        showCadastroMessage("Perfil de acesso desconhecido.");

    } catch (error) {
        handleCadastroError(error);
    }
}


initializeCadastro();