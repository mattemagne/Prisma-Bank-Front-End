const API_BASE = "https://localhost:7060/api";

async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem("token");
    const refreshToken = localStorage.getItem("refreshToken"); // Recuperalo subito

    let res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
    });

    // MODIFICA QUI: Se è 401 MA non è il login e abbiamo un refreshToken, allora prova il refresh
    if (res.status === 401 && endpoint !== "/Auth/login" && refreshToken) {
        console.warn("Token scaduto → tentativo di refresh");

        const refreshRes = await fetch(`${API_BASE}/Auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken })
        });

        if (refreshRes.ok) {
            const tokens = await refreshRes.json();
            localStorage.setItem("token", tokens.token);
            localStorage.setItem("refreshToken", tokens.refreshToken);

            // Riprova la chiamata originale con il nuovo token
            return fetch(`${API_BASE}${endpoint}`, {
                ...options,
                headers: {
                    ...options.headers,
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${tokens.token}`
                }
            });
        } else {
            console.error("Refresh fallito → logout");
            Logout();
            throw new Error("Sessione scaduta");
        }
    }

    // Se non è un 401 o se è il login, restituisci la risposta originale così com'è
    return res; 
}

function Logout()
{
    console.log("Logout");

    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("userName");

    window.location.href = "../HTML/login.html";
}