function getDetails() {
    const product = JSON.parse(sessionStorage.getItem("product"));
    if (!product) {
        return;
    }

    for (const field of document.querySelectorAll(".detail-card dd[id]")) {
        const value = product[field.id];
        if (value != null && value !== "") {
            field.textContent = value;
        }
    }
}

function gomainpage() {
    window.location.href = "index.html";
}

getDetails();
