const repository = "decorJim/pricelookupbrowser";
const editor = document.getElementById("edit-product");
const editStatus = document.getElementById("edit-status");
const publishOptions = document.getElementById("github-options");
const publishForm = document.getElementById("publish-catalog");
const publishStatus = document.getElementById("publish-status");

function normalizedId(id) {
    return id.trim().toLowerCase();
}

function getDetails() {
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    const selection = sessionStorage.getItem("selectedProductIndex");
    const product = selection === null ? null : draft?.products[Number(selection)];
    if (!product) {
        editStatus.textContent = "Go back and select a product to edit.";
        return;
    }

    editor.hidden = false;
    publishOptions.hidden = JSON.stringify(draft.products) === draft.base;
    for (const input of editor.querySelectorAll("input")) {
        if (input.type === "checkbox") {
            input.checked = product[input.name];
        } else {
            input.value = product[input.name];
        }
    }
}

editor.addEventListener("submit", event => {
    event.preventDefault();
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    const selected = Number(sessionStorage.getItem("selectedProductIndex"));
    const product = { ...draft.products[selected] };
    for (const input of editor.querySelectorAll("input")) {
        if (input.type === "checkbox") {
            product[input.name] = input.checked;
        } else if (input.type === "number") {
            product[input.name] = input.valueAsNumber;
        } else {
            product[input.name] = input.name === "id" ? input.value.trim() : input.value;
        }
    }

    const id = normalizedId(product.id);
    if (!id || draft.products.some((row, index) => index !== selected && normalizedId(row.id) === id)) {
        editStatus.textContent = "Enter an ID that is unique in the catalog.";
        return;
    }

    draft.products[selected] = product;
    sessionStorage.setItem("catalogDraft", JSON.stringify(draft));
    publishOptions.hidden = JSON.stringify(draft.products) === draft.base;
    publishStatus.replaceChildren();
    editStatus.textContent = "Saved in this tab.";
});

function decodeCatalog(file) {
    return JSON.parse(new TextDecoder().decode(
        Uint8Array.from(atob(file.content), character => character.charCodeAt(0))
    ));
}

async function createCatalogPullRequest(draft, token) {
    async function github(path, method = "GET", body, allowMissing = false) {
        const response = await fetch("https://api.github.com/repos/" + repository + path, {
            method,
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            cache: "no-store",
            redirect: "error"
        });
        if (response.status === 404 && allowMissing) {
            return null;
        }
        if (!response.ok) {
            throw new Error("GitHub returned " + response.status + ". Check your token and repository access.");
        }
        return response.json();
    }

    const compact = JSON.stringify(draft.products);
    const bytes = new TextEncoder().encode(JSON.stringify(draft.products, null, 2) + "\n");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(draft.base + "\n" + compact));
    const suffix = Array.from(new Uint8Array(digest).slice(0, 12), byte => byte.toString(16).padStart(2, "0")).join("");
    const branch = "catalog-edits/" + suffix;
    const owner = repository.split("/")[0];
    const query = "?state=all&base=main&head=" + encodeURIComponent(owner + ":" + branch);
    const existing = await github("/pulls" + query);
    if (existing.length) {
        return existing[0].number;
    }

    const main = await github("/git/ref/heads/main");
    const base = await github("/contents/temp.json?ref=" + main.object.sha);
    if (JSON.stringify(decodeCatalog(base)) !== draft.base) {
        throw new Error("The catalog on GitHub changed since this tab loaded it. Open the latest catalog in a new tab and reapply your edits.");
    }

    const ref = await github("/git/ref/heads/" + branch, "GET", undefined, true);
    if (!ref) {
        await github("/git/refs", "POST", { ref: "refs/heads/" + branch, sha: main.object.sha });
    }

    const file = await github("/contents/temp.json?ref=" + encodeURIComponent(branch));
    const branchCatalog = JSON.stringify(decodeCatalog(file));
    if (branchCatalog === draft.base) {
        let binary = "";
        for (const byte of bytes) {
            binary += String.fromCharCode(byte);
        }
        await github("/contents/temp.json", "PUT", {
            message: "Update product catalog",
            branch,
            sha: file.sha,
            content: btoa(binary)
        });
    } else if (branchCatalog !== compact) {
        throw new Error("The draft branch changed on GitHub. Your edits are still saved in this tab.");
    }

    const pullRequest = await github("/pulls", "POST", {
        title: "Update product catalog",
        head: branch,
        base: "main",
        body: "Proposes the edited product catalog from the price lookup app."
    });
    return pullRequest.number;
}

publishForm.addEventListener("submit", async event => {
    event.preventDefault();
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    if (JSON.stringify(draft.products) === draft.base) {
        publishStatus.textContent = "Save an edit in this tab first.";
        return;
    }

    const tokenInput = document.getElementById("github-token");
    const token = tokenInput.value.trim();
    tokenInput.value = "";
    const button = publishForm.querySelector("button");
    button.disabled = true;
    publishStatus.textContent = "Creating pull request…";
    try {
        const number = await createCatalogPullRequest(draft, token);
        const link = document.createElement("a");
        link.href = "https://github.com/" + repository + "/pull/" + number;
        link.textContent = "View pull request #" + number;
        publishStatus.replaceChildren(link);
    } catch (error) {
        publishStatus.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

function gomainpage() {
    window.location.href = "index.html";
}

getDetails();
