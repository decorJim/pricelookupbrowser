var array=[];
var searchText="";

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
        setupCatalogPublishing();
        const addButton = document.getElementById("add-product");
        addButton.addEventListener("click", () => {
            sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
            window.location.href = "details.html?new";
        });
        addButton.disabled = false;
        const suggestionContainer = document.getElementById("suggestions");
        for (let i = 0; i < array.length; i++) {
            const button = document.createElement("button");
            button.textContent = array[i].id;
            if (array[i].id.includes(button.textContent)) {
                button.classList.add('suggestion-button');
            }
            button.addEventListener('click',()=>{
                console.log(`${button.textContent} button clicked`)
                sessionStorage.setItem("catalogDraft", JSON.stringify({ base: catalogBase, products: array }));
                sessionStorage.setItem("selectedProductIndex", String(i));
                window.location.href = 'details.html';
            })
            suggestionContainer.appendChild(button);
        }
    })
}

function showSuggestions() {
    const suggestionContainer = document.getElementById("suggestions");
    searchText = document.getElementById("search-bar").value.toLowerCase();
    const buttons = suggestionContainer.getElementsByTagName("button");

    for (let i = 0; i < buttons.length; i++) {
          const button = buttons[i];
          const buttonText = button.textContent.toLowerCase();
          if (buttonText.includes(searchText)) {
            button.style.display = "block";
          } else {
            button.style.display = "none";
          }
    }
}

function secretPage() {
    console.log("here we go")
    window.location.href = 'image-page.html';
}

function resetContent() {
    searchText="";
    document.getElementById("search-bar").value="";
    const suggestionContainer = document.getElementById("suggestions");
    const buttons = suggestionContainer.getElementsByTagName("button");
    console.log(buttons.length);
    console.log(array.length);
    for(let i=0;i<buttons.length;i++) {
        buttons[i].style.display = "block";
    }
}

function addNumber(num) {
    searchText+=num+"";
    document.getElementById("search-bar").value=searchText;
    showSuggestions();
    console.log(searchText);
}

const repository = "decorJim/pricelookupbrowser";

function setupCatalogPublishing() {
    const original = JSON.parse(catalogBase);
    const count = array.filter((product, index) => JSON.stringify(product) !== JSON.stringify(original[index])).length;
    const saveButton = document.getElementById("save-json");
    saveButton.hidden = count === 0;
    saveButton.addEventListener("click", downloadCatalog);
    const options = document.getElementById("github-options");
    options.hidden = count === 0;
    document.getElementById("publish-summary").textContent =
        "Publish " + count + (count === 1 ? " changed product" : " edited products");
    document.getElementById("publish-catalog").addEventListener("submit", publishCatalog);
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

async function publishCatalog(event) {
    const publishForm = event.currentTarget;
    const publishStatus = document.getElementById("publish-status");
    event.preventDefault();
    const draft = JSON.parse(sessionStorage.getItem("catalogDraft"));
    if (!draft || JSON.stringify(draft.products) === draft.base) {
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
}
