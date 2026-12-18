const addingProduct = new URLSearchParams(window.location.search).has("new");
const editor = document.getElementById("edit-product");
const editActions = document.getElementById("edit-actions");
const editStatus = document.getElementById("edit-status");
const deleteButton = document.getElementById("delete-product");

function normalizedName(name) {
    return (name ?? "").trim().toLowerCase();
}

function getDetails() {
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    const selection = sessionStorage.getItem("selectedProductIndex");
    const pendingVisit = sessionStorage.getItem("pendingPriceHistoryVisit");
    sessionStorage.removeItem("pendingPriceHistoryVisit");
    const product = addingProduct
        ? draft && { id: "", name: "", num: "", category: "", product: "", price: "", taxe: false }
        : selection === null ? null : draft?.products[Number(selection)];
    if (!product) {
        editStatus.textContent = "Go back and select a product to edit.";
        return;
    }

    if (!addingProduct && pendingVisit !== null && pendingVisit === selection) {
        const recent = JSON.parse(sessionStorage.getItem("recentProductPrices") || "[]");
        recent.unshift({
            name: product.name?.trim() || product.id,
            price: product.price,
            category: product.category ?? "",
            product: product.product ?? "",
        });
        sessionStorage.setItem("recentProductPrices", JSON.stringify(recent.slice(0, 10)));
    }

    editor.hidden = false;
    editActions.hidden = false;
    deleteButton.hidden = addingProduct;
    if (addingProduct) {
        document.title = "Add product";
        document.getElementById("details-title").textContent = "Add product";
        editActions.querySelector("button[type=submit]").textContent = "Add to catalog";
    }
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
    const selected = addingProduct
        ? draft.products.length
        : Number(sessionStorage.getItem("selectedProductIndex"));
    const product = { ...draft.products[selected] };
    for (const input of editor.querySelectorAll("input")) {
        if (input.type === "checkbox") {
            product[input.name] = input.checked;
        } else if (input.type === "number") {
            product[input.name] = input.valueAsNumber;
        } else {
            product[input.name] = ["id", "name"].includes(input.name) ? input.value.trim() : input.value;
        }
    }

    const name = normalizedName(product.name);
    if (!name || draft.products.some((row, index) => index !== selected && normalizedName(row.name) === name)) {
        editStatus.textContent = "Enter a product name that is unique in the catalog.";
        return;
    }

    draft.products[selected] = product;
    sessionStorage.setItem("catalogDraft", JSON.stringify(draft));
    if (addingProduct) {
        gomainpage();
        return;
    }
    editStatus.textContent = "Saved in this tab. Use Save JSON on the lookup page to download your catalog.";
});

deleteButton.addEventListener("click", () => {
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    const selection = sessionStorage.getItem("selectedProductIndex");
    const index = Number(selection);
    const product = selection === null ? null : draft?.products[index];
    if (addingProduct || !product) {
        return;
    }

    if (!window.confirm('Delete "' + (product.name?.trim() || product.id) + '" from this catalog? The deletion will be included when you use Save JSON.')) {
        return;
    }

    draft.products.splice(index, 1);
    sessionStorage.setItem("catalogDraft", JSON.stringify(draft));
    sessionStorage.removeItem("selectedProductIndex");
    window.location.replace("index.html");
});

function gomainpage() {
    window.location.href = "index.html";
}

getDetails();
