const API_URL = "https://localhost:7060/api/Auth/register";

console.log("register.js caricato");

document.addEventListener("DOMContentLoaded", () => {
    console.log("DOM pronto");

    const form = document.getElementById("registerForm");
    if (!form) {
        console.error("registerForm NON trovato");
        return;
    }

    console.log("registerForm trovato");

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        console.log("Submit intercettato");

        const name = document.getElementById("name")?.value.trim();
        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value.trim();
        const confirmPassword = document.getElementById("confirmPassword")?.value.trim();
        const terms = document.getElementById("terms")?.checked;

        console.log("📨 Dati:", { name, email, password, confirmPassword, terms });

        const errorBox = document.getElementById("error");
        const successBox = document.getElementById("success");

        errorBox.style.display = "none";
        successBox.style.display = "none";

        if (!name || !email || !password || !confirmPassword) {
            return showError("Compila tutti i campi.");
        }

        if (password !== confirmPassword) {
            return showError("Le password non coincidono.");
        }

        if (!terms) {
            return showError("Devi accettare i termini.");
        }

        try {
            console.log("Invio richiesta POST");

            const response = await apiFetch("/Auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password })
            });

            console.log("Status risposta:", response.status);

            const data = await response.json();
            console.log("Risposta server:", data);

            if (!response.ok) {
                return showError(data.error || "Errore durante la registrazione.");
            }

            showSuccess("Registrazione completata! Redirect al login…");

            setTimeout(() => {
                window.location.href = "../HTML/login.html";
            }, 1500);

        } catch (err) {
            console.error("Errore fetch:", err);
            showError("Server non raggiungibile.");
        }
    });
});

function showError(msg) {
    const errorBox = document.getElementById("error");
    errorBox.textContent = msg;
    errorBox.style.display = "block";
    errorBox.style.color = "#d9534f";
}

function showSuccess(msg) {
    const successBox = document.getElementById("success");
    successBox.textContent = msg;
    successBox.style.display = "block";
    successBox.style.color = "#28a745";
}
