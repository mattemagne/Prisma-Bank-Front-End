document.addEventListener("DOMContentLoaded", () => 
{
    const form = document.getElementById("bonifico-form");
    const importoInput = document.getElementById("importo");

    // impedisco la scelta di una data precednete a quella odierna
    const today = new Date().toISOString().split("T")[0];
    document.getElementById("data").setAttribute("min", today);

    // tasto di invio al riepilogo
    form.addEventListener("submit", (e) => 
    {
        e.preventDefault();

        const beneficiario = document.getElementById("beneficiario").value.trim();
        const iban = document.getElementById("iban").value.replace(/\s+/g, "");
        const importo = document.getElementById("importo").value;
        const data = document.getElementById("data").value;
        const causale = document.getElementById("causale").value.trim();

        // 1️⃣ campi obbligatori
        if (!beneficiario || !iban || !importo || !data || !causale) {
        alert("Compila tutti i campi per procedere.");
        return;
        }

        // verifica della data 
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const selectedDate = new Date(data);

        if (selectedDate < today) {
        alert("La data di esecuzione non può essere precedente a oggi.");
        return;
        }

        // 2️⃣ verifica IBAN (formale)
        if (!isValidIBAN(iban)) {
        alert("IBAN non valido. Verifica il formato.");
        return;
        }

        // 3salva dati (simulazione)
        sessionStorage.setItem("bonifico", JSON.stringify({
        beneficiario,
        iban,
        importo,
        data,
        causale
        }));

        // 4vai al riepilogo
        window.location.href = "../HTML/RepilogoBonifico.html";
    });

    // funzione usata per settare due decimali nell'importo
    importoInput.addEventListener("blur", () => 
    {
        let valore = parseFloat(importoInput.value.replace(",", "."));

        if (isNaN(valore)) {
            importoInput.value = "";
            return;
        }

        // forza due decimali
        importoInput.value = valore.toFixed(2);
    });

    // Autocompilazione da contatti
    document.querySelectorAll(".contact-item").forEach(contact => 
    {
        contact.addEventListener("click", () => 
        {
            document.getElementById("beneficiario").value = contact.dataset.name;
            document.getElementById("iban").value = contact.dataset.iban;
        });
    });

    // chiamata
    renderStorico();
});

function isValidIBAN(iban) 
{
  iban = iban.toUpperCase();

  const regex = /^[A-Z]{2}[0-9A-Z]{13,32}$/;
  if (!regex.test(iban)) return false;

  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const converted = rearranged.replace(/[A-Z]/g, ch => ch.charCodeAt(0) - 55);

  let remainder = converted;
  let block;

  while (remainder.length > 2) {
    block = remainder.slice(0, 9);
    remainder = (parseInt(block, 10) % 97) + remainder.slice(block.length);
  }

  return parseInt(remainder, 10) % 97 === 1;
}

async function renderStorico() 
{
    const container = document.getElementById("storico-list");
    if (!container) return;

    container.innerHTML = "<p class='muted'>Caricamento...</p>";

    try {
        const res = await apiFetch("/WireTransfer/GetHistoricalTransfers");

        if (!res.ok) {
            throw new Error("Errore caricamento storico");
        }

        const storico = await res.json();

        if (storico.length === 0) {
            container.innerHTML = '<p class="muted">Nessun bonifico effettuato</p>';
            return;
        }

        container.innerHTML = storico.map(b => `
            <div class="history-item">
                <div>
                    <strong>${b.nomeDestinatario}</strong>
                    <span>${new Date(b.data).toLocaleDateString("it-IT")}</span>
                </div>
                <span class="amount negative">
                    - ${Number(b.importo).toLocaleString("it-IT", {
                        style: "currency",
                        currency: "EUR"
                    })}
                </span>
            </div>
        `).join("");

    } 
    catch (err) {
        console.error("Storico bonifici:", err);
        container.innerHTML = '<p class="error">Errore nel caricamento</p>';
    }
}

