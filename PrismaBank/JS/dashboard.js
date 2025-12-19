let myChart = null;
let allTransactions = []; // Salviamo i dati per non rifare la fetch ogni volta che cambiamo filtro

// evento di carico form, controllo validità del token fornito
// Per evitare race condition tra caricamento DOM e binding degli eventi JS
document.addEventListener("DOMContentLoaded", async () => 
{
initChart(); // Inizializza il grafico vuoto

	const timeframeSelector = document.getElementById('timeframeSelector');
	timeframeSelector.addEventListener('change', (e) => updateChartUI(e.target.value));

    //#region Autenticazione
    const token = localStorage.getItem("token");

    console.log("Token trovato:", token);

    // non c'è token, rimando al login
    if (!token) 
    {
        console.warn("Nessun token → redirect login");
        return redirectToLogin();
    }

    // controllo il token, verfico se valido altrimenti esco
    try 
    {
        const response = await apiFetch("/dashboard/me");

        console.log("Status API /me:", response.status);

        if (response.status === 401) {
            console.warn("Token non valido / scaduto");
            return redirectToLogin();
        }

        const user = await response.json();
        console.log("Utente autenticato:", user);

        // Greeting dinamico
        const greetingEl = document.querySelector(".greeting");

        // setto il nome e il saluto in base all'orario
        if (greetingEl && user.name) 
        {
            greetingEl.innerHTML = `${getGreeting()}, <span id="userName">${user.name}</span>`;
        }

        // Nome intestatario carta
        const cardHolder = document.getElementById("cardHolderName");

        // setto il nome della carta
        if (cardHolder && user.name) 
        {
            cardHolder.textContent = user.name.toUpperCase();
        }
    } 
    catch (err) 
    {
        console.error("Errore chiamata dashboard:", err);
        redirectToLogin();
        return;
    }

    // funzione per redirizzare al login
    function redirectToLogin() {
        console.log("Redirect a login.html");
        window.location.href = "../HTML/login.html";
    }

    function getGreeting()
    {
        const h = new Date().getHours();
        if (h < 12) return "Buongiorno";
        if (h < 18) return "Buon pomeriggio";
        return "Buonasera";
    }
    //#endregion
    
    // carico il saldo contabile e le transazioni
    await loadSummary();
    await loadTransactions();

    //#region FlipCard e mostra/nascondi dati
    // costanti con collegamento alla UI
    const btnToggleData = document.querySelector('.js-toggle-data');
    const btnFlipCard = document.querySelector('.js-flip-card');
    const card = document.querySelector('.js-credit-card');
    
    const cardNumber = document.querySelector('.card-number');
    const expiryDate = document.querySelector('.card-expiry-date');
    const cvvBox = document.querySelector('.cvv-value');

    // variabili della carta per evitare api inutili
    let api_cardNumber = null; let api_cardExpire = null; let api_cardCVV = null; 

    // variabile per conoscere lo stato della visibilità
    let dataVisible = false;
    
    // funzione per mostrare o nascondere i dati della carta
    btnToggleData.addEventListener('click', async () => {
        
        // inverto la visibilità dei dati
        dataVisible = !dataVisible;

        // in base allo stato sistemo il tasto mostra/nascondi dati
        if (dataVisible) 
        {
            // carico i dati della crarta daòòe api se vuoti
            if(!api_cardNumber || !api_cardExpire || !api_cardCVV)
            {
                const res = await apiFetch("/card");
                const text = await res.text();

                // leggo i valoriu e li salvo
                const api_card = JSON.parse(text);
                api_cardNumber = api_card.cardNumber; api_cardExpire = api_card.expiry, api_cardCVV = api_card.cvv;
            }

            // setto i valori letti dalle api
            cardNumber.textContent = api_cardNumber;
            expiryDate.textContent = api_cardExpire;
            cvvBox.textContent = api_cardCVV;
        } 
        else 
        {
            // nascondo i valori
            cardNumber.textContent = cardNumber.dataset.hidden;
            expiryDate.textContent = expiryDate.dataset.hidden;
            cvvBox.textContent = cvvBox.dataset.hidden;
        }
        
        // aggiorno il testo del pulsante in base alla visibilità 
        btnToggleData.textContent = dataVisible ? 'Nascondi dati' : 'Mostra dati';
    });

    // funzione per flippare la carta
    btnFlipCard.addEventListener('click', () => 
    {
        cvvBox.textContent = dataVisible ? api_cardCVV : cvvBox.dataset.hidden;
    });

    // ============================================================
    //#endregion

    //#region Gestione tasti side menu
    // collegamento al bottone
    const bonificoNav = document.querySelector(".js-nav-bonifico");
    const prestitoNav = document.querySelector(".js-nav-prestito");
    const logoutNav = document.querySelector(".js-nav-logout");

    // tasto per effetturare un bonifico
    bonificoNav.addEventListener("click", (e) => {
        e.preventDefault();

        window.location.href = "../HTML/bonifico.html";
    });

    // tasto per effetturare un prestito
    prestitoNav.addEventListener("click", (e) => {
        e.preventDefault();

        window.location.href = "../HTML/prestito.html";
    });

    // tasto per effetturare il logout
    logoutNav.addEventListener("click", (e) => {
        e.preventDefault();
        Logout();
    });
    //#endregion

    //#region Carico saldo contabile, entrate e usicte mensili
    async function loadSummary() {
        console.log("Chiamo /summary");

        try {
            const res = await apiFetch("/dashboard/summary");

            console.log("Status summary:", res.status);

            const data = await res.json();
            console.log("Summary data:", data);

            document.getElementById("balance").textContent =
                `€ ${data.balance.toFixed(2)}`;

            document.getElementById("incomeMonth").textContent =
                `€ ${data.incomeMonth.toFixed(2)}`;

            document.getElementById("expenseMonth").textContent =
                `€ ${data.expenseMonth.toFixed(2)}`;

        } catch (err) {
            console.error("Errore summary:", err);
        }
    }

    // carico le transizioni restituite dalle api
    async function loadTransactions() {
        try 
        {
        	console.log("Carico movimenti");

            const res = await apiFetch("/dashboard/transactions");
            console.log("📡 STATUS TRANSACTIONS:", res.status);

            allTransactions = await res.json(); // Salviamo in variabile globale
        
            console.log("📄 Movimenti:", allTransactions);
            renderTransactions(allTransactions); // Tua funzione esistente
            updateChartUI(timeframeSelector.value); // Aggiorna il grafico
        } catch (e) {
            console.error("❌ FETCH FALLITA (rete / CORS)", e);
            return;
        }
    }

    function renderTransactions(transactions) {
        const container = document.getElementById("transactionsList");
        if (!container) return;

        // Se l'array è vuoto, mostra un messaggio invece di una tabella vuota
        if (!transactions || transactions.length === 0) {
            container.innerHTML = "<p>Nessun movimento trovato.</p>";
            return;
        }

        container.innerHTML = `
            <table class="transaction-table">
                <thead>
                    <tr>
                        <th>Data</th>
                        <th>Descrizione</th>
                        <th>Importo</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        `;

        const tbody = container.querySelector("tbody");

        transactions.forEach(tx => {
            // Controllo nomi proprietà (se il backend usa Maiuscole, correggi qui)
            const date = tx.createdAt  || tx.createdAt;
            const desc = tx.description || tx.Description;
            const amt = tx.amount || tx.Amount || 0;
            const dir = tx.direction !== undefined ? tx.direction : tx.Direction;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${date ? new Date(date).toLocaleDateString('it-IT') : '---'}</td>
                <td>${desc}</td>
                <td class="amount ${dir === 0 ? 'neg' : 'pos'}">
                    ${dir === 0 ? '-' : '+'}€ ${parseFloat(amt).toFixed(2)}
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
    //#endregion
});

function initChart() {
    const ctx = document.getElementById('transactionChart').getContext('2d');
    
    // Creazione gradienti per un look più "Apple/FinTech"
    const gradIn = ctx.createLinearGradient(0, 0, 0, 400);
    gradIn.addColorStop(0, '#2dbf78');
    gradIn.addColorStop(1, 'rgba(45, 191, 120, 0.1)');

    const gradOut = ctx.createLinearGradient(0, 0, 0, 400);
    gradOut.addColorStop(0, '#f36c6c');
    gradOut.addColorStop(1, 'rgba(243, 108, 108, 0.1)');

    myChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { 
                    label: ' Entrate  ', 
                    backgroundColor: gradIn, 
                    borderColor: '#2dbf78',
                    borderWidth: 2,
                    borderRadius: 8,
                    data: [],
                    barPercentage: 0.6
                },
                { 
                    label: ' Uscite  ', 
                    backgroundColor: gradOut, 
                    borderColor: '#f36c6c',
                    borderWidth: 2,
                    borderRadius: 8,
                    data: [],
                    barPercentage: 0.6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { 
                    display: true, 
                    position: 'top',
                    align: 'end',
                    labels: { usePointStyle: true, boxWidth: 6, font: { family: 'Inter', size: 12 } }
                },
                tooltip: {
                    backgroundColor: '#262a39',
                    padding: 12,
                    bodyFont: { size: 14 },
                    callbacks: {
                        label: (context) => ` ${context.dataset.label}: € ${context.raw.toFixed(2)}`
                    }
                }
            },
            scales: {
                y: { 
                    beginAtZero: true, 
                    grid: { color: 'rgba(0,0,0,0.03)', drawBorder: false },
                    ticks: { callback: (value) => '€' + value }
                },
                x: { grid: { display: false } }
            }
        }
    });
}

function updateChartUI(timeframe) {
    const mesiNomi = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
    const giorniNomi = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
    
    let labels = [];
    let incomeData = [];
    let expenseData = [];

    if (timeframe === 'day') {
        labels = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'];
        incomeData = new Array(6).fill(0);
        expenseData = new Array(6).fill(0);
        allTransactions.forEach(t => {
            const d = new Date(t.createdAt);
            if (d.toDateString() === new Date().toDateString()) {
                const slot = Math.floor(d.getHours() / 4);
                if (t.direction == 1) incomeData[slot] += Number(t.amount);
                else expenseData[slot] += Number(t.amount);
            }
        });
    } 
    else if (timeframe === 'week') {
        labels = giorniNomi;
        incomeData = new Array(7).fill(0);
        expenseData = new Array(7).fill(0);
        allTransactions.forEach(t => {
            const d = new Date(t.createdAt);
            let day = d.getDay(); 
            day = day === 0 ? 6 : day - 1; 
            if (t.direction == 1) incomeData[day] += Number(t.amount);
            else expenseData[day] += Number(t.amount);
        });
    } 
    else if (timeframe === 'month') {
        // Mostra tutti i 12 mesi dell'anno corrente
        labels = mesiNomi;
        incomeData = new Array(12).fill(0);
        expenseData = new Array(12).fill(0);
        const currentYear = new Date().getFullYear();
        
        allTransactions.forEach(t => {
            const d = new Date(t.createdAt);
            if (d.getFullYear() === currentYear) {
                const monthIdx = d.getMonth();
                if (t.direction == 1) incomeData[monthIdx] += Number(t.amount);
                else expenseData[monthIdx] += Number(t.amount);
            }
        });
    } 
    else if (timeframe === 'year') {
        const years = [...new Set(allTransactions.map(t => new Date(t.createdAt).getFullYear()))].sort();
        labels = years.map(String);
        incomeData = new Array(years.length).fill(0);
        expenseData = new Array(years.length).fill(0);
        allTransactions.forEach(t => {
            const idx = years.indexOf(new Date(t.createdAt).getFullYear());
            if (t.direction == 1) incomeData[idx] += Number(t.amount);
            else expenseData[idx] += Number(t.amount);
        });
    }

    myChart.data.labels = labels;
    myChart.data.datasets[0].data = incomeData;
    myChart.data.datasets[1].data = expenseData;
    myChart.update();
}