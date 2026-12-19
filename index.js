var array=[];

var catalogBase;
let selectedVolume = "";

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
    setupUnfocusedBarcodeSearch();
    setupPriceHistory();
    this.getArray().then(()=>{
        setupCatalogDownload();
        setupVolumeShortcuts();
        const addButton = document.getElementById("add-product");
        addButton.addEventListener("click", () => {
            sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
            window.location.href = "details.html?new";
        });
        addButton.disabled = false;
        const suggestionContainer = document.getElementById("suggestions");
        for (let i = 0; i < array.length; i++) {
            const button = document.createElement("button");
            const label = array[i].name?.trim() || array[i].id;
            button.textContent = label.replace(/\s+(1c|2c|4c|6c|12c)\s+(\d+(?:[.,]\d+)?\s*ml)$/i, " | $1 | $2")
                .replace(/\s+([1-9]\d*b)\s+(\d+(?:[.,]\d+)?\s*(?:ml|l))$/i, " | $1 | $2")
                .replace(/^(\d+(?:[.,]\d+)?\s*L)\s+((?:quebon|lactantia)\s+lait)\s+(\S.*)$/i, "$1 | $2 | $3");
            button.classList.add("suggestion-button");
            button.addEventListener('click',()=>{
                console.log(`${button.textContent} button clicked`)
                sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
                sessionStorage.setItem("selectedProductIndex", String(i));
                sessionStorage.setItem("pendingPriceHistoryVisit", String(i));
                window.location.href = 'details.html';
            })
            suggestionContainer.appendChild(button);
        }
        showSuggestions();
    })
}

function getProductVolumes(product) {
    const label = product.name?.trim() || product.id;
    return Array.from(label.matchAll(/\b(\d+(?:[.,]\d+)?)\s*ml\b/gi),
        match => Number(match[1].replace(",", ".")) + "ml");
}

function setupVolumeShortcuts() {
    const container = document.getElementById("volume-shortcuts");
    const shortcutVolumes = new Set(["250ml", "330ml", "355ml", "473ml", "500ml", "710ml", "740ml"]);
    const volumes = [...new Set(array.flatMap(getProductVolumes))]
        .filter(volume => shortcutVolumes.has(volume));
    volumes.sort((a, b) => parseFloat(a) - parseFloat(b));

    for (const volume of volumes) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "number-shortcut-box";
        button.dataset.volume = volume;
        button.textContent = volume;
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
            selectedVolume = selectedVolume === volume ? "" : volume;
            showSuggestions();
        });
        container.appendChild(button);
    }
    container.hidden = volumes.length === 0;
}

function setupPriceHistory() {
    const toggle = document.getElementById("price-history-toggle");
    const panel = document.getElementById("price-history");
    const clear = document.getElementById("price-history-clear");
    const empty = document.getElementById("price-history-empty");
    const list = document.getElementById("price-history-list");
    const priceFormat = new Intl.NumberFormat("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    toggle.addEventListener("click", () => {
        if (panel.hidden) {
            const recent = JSON.parse(sessionStorage.getItem("recentProductPrices") || "[]");
            const items = recent.map(({ name, price, category, product }) => {
                const item = document.createElement("li");
                const catalogProduct = category === undefined || product === undefined
                    ? array.find(row => (row.name?.trim() || row.id) === name)
                    : undefined;
                const displayPrice = Number.isFinite(price) ? priceFormat.format(price) : "Price unavailable";
                item.textContent = [
                    name,
                    displayPrice,
                    category ?? catalogProduct?.category,
                    product ?? catalogProduct?.product,
                ].filter(Boolean).join(" · ");
                return item;
            });
            list.replaceChildren(...items);
            empty.hidden = items.length > 0;
            clear.disabled = items.length === 0;
        }
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });

    clear.addEventListener("click", () => {
        sessionStorage.removeItem("recentProductPrices");
        list.replaceChildren();
        empty.hidden = false;
        clear.disabled = true;
        toggle.focus();
    });
}

function setupUnfocusedBarcodeSearch() {
    const searchBar = document.getElementById("search-bar");
    let digits = "";
    let scanTimer;

    function submitScan() {
        clearTimeout(scanTimer);
        const { prefix } = getSearchTerms();
        searchBar.value = prefix ? prefix + " " + digits : digits;
        digits = "";
        showSuggestions();
    }

    document.addEventListener("keydown", event => {
        if (event.defaultPrevented || event.isComposing || event.repeat ||
            event.ctrlKey || event.altKey || event.metaKey ||
            event.target.isContentEditable || event.target.closest?.("input, textarea, select")) {
            return;
        }

        if (/^\d$/.test(event.key)) {
            event.preventDefault();
            digits += event.key;
            clearTimeout(scanTimer);
            scanTimer = setTimeout(submitScan, 200);
        } else if (event.key === "Enter" && digits) {
            event.preventDefault();
            submitScan();
        } else if (event.key !== "Shift") {
            clearTimeout(scanTimer);
            digits = "";
        }
    });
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
    const isBarcode = /^\d+$/.test(query);
    for (const button of document.querySelectorAll("[data-package-prefix]")) {
        button.setAttribute("aria-pressed", String(button.dataset.packagePrefix === prefix));
    }

    for (const button of document.querySelectorAll("#volume-shortcuts button")) {
        button.setAttribute("aria-pressed", String(button.dataset.volume === selectedVolume));
    }

    const buttons = document.getElementById("suggestions").getElementsByTagName("button");

    for (let i = 0; i < buttons.length; i++) {
        const product = array[i];
        const productName = (product.name ?? "").trim().toLowerCase();
        const nameWithoutPack = productName.replace(/\s+(?:1|2|4|6|12)c(?=\s+\d+(?:[.,]\d+)?\s*ml$)/, "");
        const queryMatches = isBarcode
            ? String(product.id ?? "").trim() === query
            : productName.includes(query) || nameWithoutPack.includes(query);
        const nameWords = productName.split(/\s+/);
        const packBeforeSize = productName.match(/\s+(1c|2c|4c|6c|12c)\s+\d+(?:[.,]\d+)?\s*ml$/)?.[1];
        const packageMatches = !prefix || packBeforeSize === prefix ||
            nameWords[nameWords.length - 1] === prefix || nameWords[0] === prefix;
        const volumeMatches = !selectedVolume || getProductVolumes(product).includes(selectedVolume);
        buttons[i].style.display = queryMatches && packageMatches && volumeMatches ? "" : "none";
    }
}

function secretPage() {
    console.log("here we go")
    window.location.href = 'image-page.html';
}

function resetContent() {
    selectedVolume = "";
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
