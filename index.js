var array=[];

var catalogBase;

async function getArray() {
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    if (draft && JSON.stringify(draft.products) !== draft.base) {
        catalogBase = draft.base;
        array = draft.products;
        return;
    }

    const response = await fetch("temp.json", { cache: "no-cache" });
    if (!response.ok) {
        throw new Error("Could not load the product catalog.");
    }

    array = await response.json();
    catalogBase = JSON.stringify(array);
}

function getItems() {
    this.getArray().then(()=>{
        setupCatalogDownload();
        const addButton = document.getElementById("add-product");
        addButton.addEventListener("click", () => {
            sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
            window.location.href = "details.html?new";
        });
        addButton.disabled = false;
        const suggestionContainer = document.getElementById("suggestions");
        for (let i = 0; i < array.length; i++) {
            const button = document.createElement("button");
            button.textContent = array[i].name?.trim() || array[i].id;
            button.classList.add("suggestion-button");
            button.addEventListener('click',()=>{
                console.log(`${button.textContent} button clicked`)
                sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
                sessionStorage.setItem("selectedProductIndex", String(i));
                window.location.href = 'details.html';
            })
            suggestionContainer.appendChild(button);
        }
        showSuggestions();
    })
}

function getSearchTerms() {
    const query = document.getElementById("search-bar").value.trim();
    const firstWord = query.split(/\s+/, 1)[0].toLowerCase();
    const shortcuts = document.querySelectorAll("[data-package-prefix]");
    const prefix = Array.from(shortcuts).some(button => button.dataset.packagePrefix === firstWord)
        ? firstWord
        : "";
    const name = prefix ? query.slice(prefix.length).trimStart() : query;
    return { prefix, name };
}

function showSuggestions() {
    const { prefix, name } = getSearchTerms();
    const query = name.toLowerCase();
    for (const button of document.querySelectorAll("[data-package-prefix]")) {
        button.setAttribute("aria-pressed", String(button.dataset.packagePrefix === prefix));
    }

    const buttons = document.getElementById("suggestions").getElementsByTagName("button");

    for (let i = 0; i < buttons.length; i++) {
        const product = array[i];
        const nameMatches = (product.name ?? "").toLowerCase().includes(query);
        const idWords = product.id.trim().toLowerCase().split(/\s+/);
        const packageMatches = !prefix || idWords[idWords.length - 1] === prefix || idWords[0] === prefix;
        buttons[i].style.display = nameMatches && packageMatches ? "" : "none";
    }
}

function secretPage() {
    console.log("here we go")
    window.location.href = 'image-page.html';
}

function resetContent() {
    document.getElementById("search-bar").value = "";
    showSuggestions();
}

function addNumber(prefix) {
    const searchBar = document.getElementById("search-bar");
    const current = getSearchTerms();
    searchBar.value = current.prefix === prefix ? current.name : `${prefix} ${current.name}`;
    searchBar.focus();
    showSuggestions();
}

function setupCatalogDownload() {
    const saveButton = document.getElementById("save-json");
    saveButton.hidden = JSON.stringify(array) === catalogBase;
    saveButton.addEventListener("click", downloadCatalog);

}

function downloadCatalog() {
    const contents = JSON.stringify(array, null, 2) + "\n";
    const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "temp.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
