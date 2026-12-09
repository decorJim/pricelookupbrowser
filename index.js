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
