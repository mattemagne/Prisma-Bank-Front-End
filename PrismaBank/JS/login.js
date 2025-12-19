const endpoint = "/Auth/login"; 

// Quando il form viene inviato
document.getElementById("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault(); // Blocca il submit normale

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();
    const rememberMe = document.getElementById("remember").checked;
    const errorBox = document.getElementById("error");

    errorBox.textContent = ""; 
    errorBox.style.display = "none";

    if (!email || !password) {
        return showError("Inserisci email e password.");
    }

    try {
        const response = await apiFetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: email,
                password: password,
                rememberMe: rememberMe
            })
        });

        const data = await response.json();
        console.log("Risposta login:", data);

        if (!response.ok) {
            return showError(data.error || "Credenziali non valide.");
        }

        // Salva il token e i dati utente
        localStorage.setItem("token", data.token);
        localStorage.setItem("userName", data.name);
        localStorage.setItem("userId", data.userId);
        localStorage.setItem("refreshToken", data.refreshToken);

        // Redirect verso la dashboard
        window.location.href = "../HTML/Dashboard.html";

    } catch (err) {
        console.error("Errore chiamata:", err);
        showError("Server non raggiungibile.");
    }
});


function showError(msg) {
    const errorBox = document.getElementById("error");
    errorBox.textContent = msg;
    errorBox.style.display = "block";
    errorBox.style.color = "#d9534f";
}
