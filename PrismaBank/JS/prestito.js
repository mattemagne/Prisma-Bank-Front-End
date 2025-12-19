//#region Costanti e variabili
// esempio mappatura
const contrattoMap = {
  "Apprendistato": 0,
  "Indeterminato": 1,
  "Determinato": 2,
  "PIVA": 3,
  "Disoccupato": 4
};

const importoInput = document.getElementById("importo");
const anniInput = document.getElementById("anni");
const anniVal = document.getElementById("anni-val");
const tassoEl = document.getElementById("tasso");
const rataEl = document.getElementById("rata");

const errorBox = document.getElementById("error-box");
const ctx = document.getElementById("interestChart");

let chart;
let prestiti = [];
let richiestaPrestito = null;
let prestitoSelezionato = null;
//#endregion

//#region Gestione Badge
const badge = document.getElementById("risk-badge");
function aggiornaBadge() {
  const contratto = document.getElementById("contratto")?.value;
  const stipendio = Number(document.getElementById("stipendio")?.value);
  const eta = Number(document.getElementById("eta")?.value);
  const assunzione = document.getElementById("assunzione")?.value;

  if (!contratto || !stipendio || !eta || !assunzione) {
    setBadge("neutral", "Inserisci i dati per la valutazione", "circle-info");
    return;
  }

  const mesiLavoro =
    (new Date() - new Date(assunzione)) / (1000 * 60 * 60 * 24 * 30);

  let score = 0;

  // contratto
  if (contratto === "Indeterminato") score += 3;
  else if (contratto === "Determinato") score += 2;
  else if (contratto === "PIVA") score += 1;
  else score -= 3;

  // età
  if (eta >= 25 && eta <= 60) score += 2;
  else score -= 2;

  // anzianità
  if (mesiLavoro >= 12) score += 2;
  else if (mesiLavoro >= 6) score += 1;
  else score -= 2;

  // stipendio vs rata
  if (stipendio > richiestaPrestito?.rata * 2) score += 3;
  else if (stipendio > richiestaPrestito?.rata * 1.5) score += 1;
  else score -= 3;

  if (score >= 6)
    setBadge("ok", "Alta probabilità di approvazione", "check-circle");
  else if (score >= 2)
    setBadge("warn", "Verifica necessaria", "triangle-exclamation");
  else
    setBadge("danger", "Rischio elevato", "xmark-circle");
}

function setBadge(type, text, icon) {
  badge.className = `risk-badge ${type}`;
  badge.innerHTML = `<i class="fa-solid fa-${icon}"></i><span>${text}</span>`;
}

["contratto", "stipendio", "eta", "assunzione"].forEach(id => { document.getElementById(id)?.addEventListener("input", aggiornaBadge); });
//#endregion

// ---------- MOSTRA FROM NASCOSTO ----------
document.getElementById("prosegui-btn").addEventListener("click", () => {
  const importo = Number(importoInput.value);
  const anni = Number(anniInput.value);

  if (!importo || importo < 1000 || importo > 50000) {
    alert("Inserisci un importo valido");
    return;
  }

  const tasso = calcolaTasso(anni);
  const rata = calcolaRata(importo, anni, tasso);

  // salvo i dati già calcolati
  richiestaPrestito = {
    importo,
    anni,
    tasso,
    rata
  };

  // mostro la card hidden
  document.getElementById("richiesta-form").classList.remove("hidden");
  document.getElementById("prosegui-btn").style.display = "none";
  document.getElementById("richiesta-form").scrollIntoView({ behavior: "smooth" });
});

// ---------- INVIA RICHIESTA DI PRESTITO ----------
document.getElementById("invia-prestito-btn").addEventListener("click", async () => 
{
  errorBox.classList.add("hidden");
  errorBox.textContent = "";

    if (!richiestaPrestito) {
      alert("Errore: dati prestito mancanti");
      return;
    }

    const payload = {
      importo: richiestaPrestito.importo,
      durataMesi: richiestaPrestito.anni * 12,
      tassoAnnuo: richiestaPrestito.tasso,

      eta: Number(document.getElementById("eta").value),
      redditoMensile: Number(document.getElementById("stipendio").value),
      dataDiAssunzione: document.getElementById("assunzione").value,

      tipoContratto: document.getElementById("contratto").value
    };

    payload.tipoContratto = contrattoMap[payload.tipoContratto];

    // validazioni base
    if (!payload.tipoContratto) { alert("Seleziona la tipologia di contratto"); return; }
    if (!payload.dataDiAssunzione && payload.tipoContratto != contrattoMap.Disoccupato) { alert("Inseriasci la data di assunzione"); return; }
    if (!payload.eta) { alert("Inserisci l'età del richiedente"); return; }
    if (!payload.redditoMensile && payload.tipoContratto != contrattoMap.Disoccupato) { alert("Inserisci lo stipendio del richiedente"); return; }

    try {
      await apiFetch("/loan/request", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      // successo
      document.getElementById("richiesta-form").classList.add("hidden");
      document.getElementById("prosegui-btn").style.display = "block";
      richiestaPrestito = null;

      caricaPrestiti();
    } catch (e) 
    {
      // mostra errore backend
      errorBox.textContent =
        typeof e === "string"
          ? e
          : "Impossibile completare la richiesta";

      errorBox.classList.remove("hidden");
    }
});


//#region Calcolo tasso e rata
function calcolaTasso(anni) {
  if (anni <= 3) return 3.2;
  if (anni <= 5) return 4.1;
  if (anni <= 7) return 5.0;
  return 5.8;
}

function calcolaRata(importo, anni, tasso) {
  const mesi = anni * 12;
  const r = tasso / 100 / 12;
  return (importo * r) / (1 - Math.pow(1 + r, -mesi));
}
//#endregion

//#region Aggiorna Preview e grafico
function aggiorna() {
  const importo = Number(importoInput.value);
  const anni = Number(anniInput.value);

  anniVal.textContent = anni;

  // controllo importo valido
  if (!importo || importo <= 0) return;

  if (importo < 1000 || importo > 50000) {
    rataEl.textContent = "—";
    tassoEl.textContent = "—";
    return;
  }

  const tasso = calcolaTasso(anni);
  const rata = calcolaRata(importo, anni, tasso);

  tassoEl.textContent = tasso.toFixed(2) + "%";
  rataEl.textContent = rata.toLocaleString("it-IT", {
    style: "currency",
    currency: "EUR"
  });

  aggiornaGrafico(importo, anni, tasso);
}

function aggiornaGrafico(importo, anni, tasso) {
  const labels = [];
  const interessiCumulati = [];

  const interesseAnnuale = importo * (tasso / 100);
  let totale = 0;

  for (let i = 1; i <= anni; i++) {
    totale += interesseAnnuale;
    labels.push(`Anno ${i}`);
    interessiCumulati.push(totale.toFixed(0));
  }

  if (chart) chart.destroy();

  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Interessi cumulati (€)",
        data: interessiCumulati,
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx =>
              ctx.raw.toLocaleString("it-IT") + " €"
          }
        }
      },
      scales: {
        y: {
          ticks: {
            callback: v => v.toLocaleString("it-IT") + " €"
          }
        }
      }
    }
  });
}
//#endregion

//#region Richiesta prestito
async function richiediPrestito() {
  const body = {
    importo: Number(importoInput.value),
    durataMesi: Number(anniInput.value) * 12,
    tassoAnnuo: calcolaTasso(Number(anniInput.value)),
    eta: Number(document.getElementById("eta").value),
    redditoMensile: Number(document.getElementById("stipendio").value),
    dataDiAssunzione: document.getElementById("assunzione").value,
    tipoContratto: "Indeterminato" // o valore reale
  };

  try {
    await apiFetch("/loan/request", {
      method: "POST",
      body: JSON.stringify(body)
    });

    alert("Prestito approvato");
    caricaPrestiti();

  } catch (e) 
  {
    alert(e.message);
  }
}
//#endregion

//#region Prestiti
async function caricaPrestiti() {
  try {
    const res = await apiFetch("/loan/active");

    if (!res.ok) {
      throw new Error("Errore nel caricamento prestiti");
    }

    prestiti = await res.json(); 

    console.log("Prestiti ricevuti:", prestiti);
    console.log("È array?", Array.isArray(prestiti));

    renderPrestiti();
  } catch (e) {
    mostraErrore(e.message);
    console.error(e);
  }
}


function renderPrestiti() {
  const list = document.querySelector(".loan-list");
  list.innerHTML = "";

  if (prestiti.length === 0) {
    list.innerHTML = `<p>Nessun prestito attivo</p>`;
    return;
  }

  prestiti.forEach((p, i) => {
    list.innerHTML += `
      <div class="loan-item" data-id="${p.id}">
        <div>
          <strong>Prestito #${i + 1}</strong>
          <div class="loan-sub">
            € ${p.importo.toLocaleString("it-IT")} · ${p.durataMesi / 12} anni
          </div>
        </div>
        <span class="loan-status attivo">Attivo</span>
      </div>
    `;
  });
}
//#endregion

//#region RepilogoPrestito
async function mostraPrestito(loanId) {
  const grid = document.getElementById("prestitiGrid");
  const detail = document.getElementById("loan-detail");
  const installments = document.getElementById("installments-section");

  // TOGGLE: stesso prestito cliccato
  if (prestitoSelezionato === loanId) {
    prestitoSelezionato = null;

    grid.classList.remove("expanded");
    grid.classList.add("initial");

    detail.classList.add("hidden");
    installments.classList.add("hidden");
    return;
  }

  prestitoSelezionato = loanId;

  try {
    const data = await (await apiFetch(`/loan/${loanId}/summary`)).json();

    document.getElementById("d-importo").textContent =
      data.importoRichiesto.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

    document.getElementById("d-restituito").textContent =
      data.importoRestituito.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

    document.getElementById("d-pagate").textContent = data.ratePagate;
    document.getElementById("d-mancanti").textContent = data.rateMancanti;

    grid.classList.remove("initial");
    grid.classList.add("expanded");

    detail.classList.remove("hidden");
    installments.classList.remove("hidden");

    await caricaRate(loanId);

  } catch (e) {
    console.error(e);
  }
}
//#endregion

//#region Rate
async function caricaRate(loanId) 
{
  const body = document.getElementById("installments-body");
  body.innerHTML = "";

  const res = await apiFetch(`/loan/${loanId}/installments`);

  if (!res.ok) 
  {
    const msg = await res.text();
    throw new Error(msg || "Errore nel caricamento del prestito");
  }

  renderRate(await res.json(), loanId);

  document.getElementById("installments-section")
    .classList.remove("hidden");
}

function renderRate(rate, loanId) {
  const tbody = document.getElementById("installments-body");
  tbody.innerHTML = "";

  if (!Array.isArray(rate) || rate.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5">Nessuna rata</td></tr>`;
    return;
  }

  const prossimaRata = rate.find(r => !r.pagata);

  rate.forEach((r, i) => {
    const tr = document.createElement("tr");

    if (r === prossimaRata) {
      tr.classList.add("next-installment");
    }

    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${new Date(r.scadenza).toLocaleDateString("it-IT")}</td>
      <td>€ ${r.importo.toFixed(2)}</td>
      <td class="${r.pagata ? "badge-paid" : ""}">
        ${r.pagata ? "Pagata" : "Da pagare"}
      </td>
      <td>
        <button class="pay-btn"
          ${r.pagata ? "disabled" : ""}
          onclick="pagaRata('${r.id}', '${loanId}')">
          Paga
        </button>
      </td>
    `;

    tbody.appendChild(tr);
  });
}

function getProssimaRata(rate) 
{
  return rate
    .filter(r => r.stato !== "Paid" && r.stato !== "Pagata")
    .sort((a, b) => new Date(a.scadenza) - new Date(b.scadenza))[0];
}

async function pagaRata(installmentId, loanId) {
  if (!confirm("Confermi il pagamento della rata?")) return;

  try {
    await apiFetch(`/loan/installment/${installmentId}/pay`, {
      method: "POST"
    });

    await mostraPrestito(loanId); // refresh tutto
  } catch (e) {
    alert(e.message);
  }
}
//#endregion

//#region Errori
function mostraErrore(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove("hidden");
}

function nascondiErrore() {
  errorBox.classList.add("hidden");
}
//#endregion

// ---------- EVENTI ----------
importoInput.addEventListener("input", aggiorna);
anniInput.addEventListener("input", aggiorna);
document.addEventListener("DOMContentLoaded", caricaPrestiti);
document.addEventListener("click", e => 
{
  const item = e.target.closest(".loan-item");
  if (!item) return;

  e.preventDefault();
  e.stopPropagation();

  mostraPrestito(item.dataset.id);
});
