const API_URL = '/api/scadenze';
const PICKLIST_URL = '/api/picklist';

// Elementi DOM
const form = {
    id: document.getElementById('scadenzaId'),
    titolo: document.getElementById('titolo'),
    descrizione: document.getElementById('descrizione'),
    dataScadenza: document.getElementById('dataScadenza'),
    priorita: document.getElementById('priorita'),
    criticita: document.getElementById('criticita'),
    stato: document.getElementById('stato'),
    categoria: document.getElementById('categoria'),
    importo: document.getElementById('importo'),
    note: document.getElementById('note'),
    btnSalva: document.getElementById('btnSalva'),
    btnAnnulla: document.getElementById('btnAnnulla'),
    formTitolo: document.getElementById('formTitolo')
};

const listaScadenze = document.getElementById('listaScadenze');
const filterBtns = document.querySelectorAll('.filter-btn');
const btnInstall = document.getElementById('btnInstall');
const btnGestisciPicklist = document.getElementById('btnGestisciPicklist');

// Modal picklist
const modal = document.getElementById('modalPicklist');
const btnChiudiModal = document.getElementById('btnChiudiModal');
const tabBtns = document.querySelectorAll('.tab-btn');
const btnAggiungiOpzione = document.getElementById('btnAggiungiOpzione');
const nuovaOpzioneInput = document.getElementById('nuovaOpzione');
const listaOpzioni = document.getElementById('listaOpzioni');

// Stato applicazione
let scadenze = [];
let picklists = {};
let filtroAttivo = 'tutte';
let tipoPicklistAttivo = 'priorita';
let deferredPrompt;
let modalitaModifica = false;

// Inizializzazione
document.addEventListener('DOMContentLoaded', () => {
    caricaPicklists();
    caricaScadenze();
    impostaDataMinima();
    aggiungiEventListeners();
    registraServiceWorker();
});

// Imposta data minima a oggi
function impostaDataMinima() {
    const oggi = new Date().toISOString().split('T')[0];
    form.dataScadenza.min = oggi;
}

// Event listeners
function aggiungiEventListeners() {
    form.btnSalva.addEventListener('click', salvaScadenza);
    form.btnAnnulla.addEventListener('click', annullaModifica);
    
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            filtroAttivo = btn.dataset.filter;
            renderScadenze();
        });
    });
    
    // Modal picklist
    btnGestisciPicklist.addEventListener('click', apriModalPicklist);
    btnChiudiModal.addEventListener('click', chiudiModalPicklist);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) chiudiModalPicklist();
    });
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            tipoPicklistAttivo = btn.dataset.tipo;
            renderOpzioniPicklist();
        });
    });
    
    btnAggiungiOpzione.addEventListener('click', aggiungiOpzionePicklist);
    nuovaOpzioneInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') aggiungiOpzionePicklist();
    });
    
    // PWA Install
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        btnInstall.style.display = 'block';
    });
    
    btnInstall.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log(`User response: ${outcome}`);
            deferredPrompt = null;
            btnInstall.style.display = 'none';
        }
    });
}

// ==================== GESTIONE PICKLIST ====================

async function caricaPicklists() {
    try {
        const response = await fetch(PICKLIST_URL);
        picklists = await response.json();
        popolaSelect();
    } catch (error) {
        console.error('Errore nel caricamento picklist:', error);
    }
}

function popolaSelect() {
    // Popola select priorità
    form.priorita.innerHTML = picklists.priorita
        .map(opt => `<option value="${opt.valore}">${opt.valore}</option>`)
        .join('');
    
    // Popola select criticità
    form.criticita.innerHTML = picklists.criticita
        .map(opt => `<option value="${opt.valore}">${opt.valore}</option>`)
        .join('');
    
    // Popola select stato
    form.stato.innerHTML = picklists.stato
        .map(opt => `<option value="${opt.valore}">${opt.valore}</option>`)
        .join('');
    
    // Popola select categoria
    form.categoria.innerHTML = picklists.categoria
        .map(opt => `<option value="${opt.valore}">${opt.valore}</option>`)
        .join('');
}

function apriModalPicklist() {
    modal.classList.add('show');
    renderOpzioniPicklist();
}

function chiudiModalPicklist() {
    modal.classList.remove('show');
    nuovaOpzioneInput.value = '';
}

function renderOpzioniPicklist() {
    const opzioni = picklists[tipoPicklistAttivo] || [];
    
    if (opzioni.length === 0) {
        listaOpzioni.innerHTML = '<p style="text-align: center; color: #6B7280;">Nessuna opzione disponibile</p>';
        return;
    }
    
    listaOpzioni.innerHTML = opzioni.map(opt => `
        <div class="opzione-item">
            <span class="opzione-valore">${opt.valore}</span>
            <button class="btn-delete-option" onclick="eliminaOpzionePicklist(${opt.id})">
                🗑️ Elimina
            </button>
        </div>
    `).join('');
}

async function aggiungiOpzionePicklist() {
    const valore = nuovaOpzioneInput.value.trim();
    
    if (!valore) {
        alert('Inserisci un valore!');
        return;
    }
    
    try {
        const response = await fetch(`${PICKLIST_URL}/${tipoPicklistAttivo}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ valore })
        });
        
        if (response.ok) {
            nuovaOpzioneInput.value = '';
            await caricaPicklists();
            renderOpzioniPicklist();
            alert('Opzione aggiunta con successo!');
        } else {
            const error = await response.json();
            alert(error.error || 'Errore nell\'aggiunta');
        }
    } catch (error) {
        console.error('Errore:', error);
        alert('Errore nell\'aggiunta dell\'opzione');
    }
}

async function eliminaOpzionePicklist(id) {
    if (!confirm('Sei sicuro di voler eliminare questa opzione?')) {
        return;
    }
    
    try {
        const response = await fetch(`${PICKLIST_URL}/opzione/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            await caricaPicklists();
            renderOpzioniPicklist();
            alert('Opzione eliminata con successo!');
        }
    } catch (error) {
        console.error('Errore:', error);
        alert('Errore nell\'eliminazione dell\'opzione');
    }
}

// ==================== GESTIONE SCADENZE ====================

async function caricaScadenze() {
    try {
        const response = await fetch(API_URL);
        scadenze = await response.json();
        renderScadenze();
    } catch (error) {
        console.error('Errore nel caricamento:', error);
        listaScadenze.innerHTML = '<p class="loading">Errore nel caricamento delle scadenze</p>';
    }
}

async function salvaScadenza() {
    const titolo = form.titolo.value.trim();
    const dataScadenza = form.dataScadenza.value;
    
    if (!titolo || !dataScadenza) {
        alert('Titolo e data sono obbligatori!');
        return;
    }
    
    const dati = {
        titolo,
        descrizione: form.descrizione.value.trim(),
        data_scadenza: dataScadenza,
        priorita: form.priorita.value,
        criticita: form.criticita.value,
        stato: form.stato.value,
        categoria: form.categoria.value,
        importo: form.importo.value ? parseFloat(form.importo.value) : null,
        note: form.note.value.trim()
    };
    
    try {
        let response;
        
        if (modalitaModifica) {
            // Modifica esistente
            const id = form.id.value;
            response = await fetch(`${API_URL}/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dati)
            });
        } else {
            // Nuova scadenza
            response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dati)
            });
        }
        
        if (response.ok) {
            resetForm();
            caricaScadenze();
        }
    } catch (error) {
        console.error('Errore nel salvataggio:', error);
        alert('Errore nel salvataggio della scadenza');
    }
}

function modificaScadenza(id) {
    const scadenza = scadenze.find(s => s.id === id);
    if (!scadenza) return;
    
    // Imposta modalità modifica
    modalitaModifica = true;
    form.formTitolo.textContent = 'Modifica scadenza';
    form.btnSalva.textContent = '💾 Aggiorna';
    form.btnAnnulla.style.display = 'inline-block';
    
    // Popola il form
    form.id.value = scadenza.id;
    form.titolo.value = scadenza.titolo;
    form.descrizione.value = scadenza.descrizione || '';
    form.dataScadenza.value = scadenza.data_scadenza;
    form.priorita.value = scadenza.priorita;
    form.criticita.value = scadenza.criticita;
    form.stato.value = scadenza.stato;
    form.categoria.value = scadenza.categoria;
    form.importo.value = scadenza.importo || '';
    form.note.value = scadenza.note || '';
    
    // Scrolla al form
    document.querySelector('.form-container').scrollIntoView({ behavior: 'smooth' });
}

function annullaModifica() {
    resetForm();
}

function resetForm() {
    modalitaModifica = false;
    form.formTitolo.textContent = 'Aggiungi nuova scadenza';
    form.btnSalva.textContent = '💾 Salva Scadenza';
    form.btnAnnulla.style.display = 'none';
    
    form.id.value = '';
    form.titolo.value = '';
    form.descrizione.value = '';
    form.dataScadenza.value = '';
    form.importo.value = '';
    form.note.value = '';
    
    // Reset select ai valori di default
    form.priorita.value = 'Media';
    form.criticita.value = 'Normale';
    form.stato.value = 'Da fare';
    form.categoria.value = 'Personale';
}

async function eliminaScadenza(id) {
    if (!confirm('Sei sicuro di voler eliminare questa scadenza?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            caricaScadenze();
        }
    } catch (error) {
        console.error('Errore nell\'eliminazione:', error);
    }
}

// ==================== RENDERING ====================

function renderScadenze() {
    const scadenzeFiltrate = filtraScadenze();
    
    if (scadenzeFiltrate.length === 0) {
        listaScadenze.innerHTML = '<p class="loading">Nessuna scadenza trovata</p>';
        return;
    }
    
    listaScadenze.innerHTML = scadenzeFiltrate.map(scadenza => {
        const dataScadenza = new Date(scadenza.data_scadenza);
        const oggi = new Date();
        oggi.setHours(0, 0, 0, 0);
        const isScaduta = dataScadenza < oggi && scadenza.stato !== 'Completata' && scadenza.stato !== 'Annullata';
        
        return `
            <div class="scadenza-item" 
                 data-priorita="${scadenza.priorita}" 
                 data-stato="${scadenza.stato}">
                <div class="scadenza-header">
                    <div class="scadenza-titolo">${scadenza.titolo}</div>
                    <div class="scadenza-data ${isScaduta ? 'scaduta' : ''}">
                        ${formatData(scadenza.data_scadenza)}
                        ${isScaduta ? '⚠️' : ''}
                    </div>
                </div>
                
                <div class="scadenza-badges">
                    <span class="badge badge-priorita">📊 ${scadenza.priorita}</span>
                    <span class="badge badge-criticita">🔥 ${scadenza.criticita}</span>
                    <span class="badge badge-stato">📌 ${scadenza.stato}</span>
                    <span class="badge badge-categoria">🏷️ ${scadenza.categoria}</span>
                    ${scadenza.importo ? `<span class="badge badge-importo">💰 €${parseFloat(scadenza.importo).toFixed(2)}</span>` : ''}
                </div>
                
                ${scadenza.descrizione ? `<div class="scadenza-descrizione">${scadenza.descrizione}</div>` : ''}
                ${scadenza.note ? `<div class="scadenza-note">📝 ${scadenza.note}</div>` : ''}
                
                <div class="scadenza-actions">
                    <button class="btn-small btn-modifica" onclick="modificaScadenza(${scadenza.id})">
                        ✏️ Modifica
                    </button>
                    <button class="btn-small btn-elimina" onclick="eliminaScadenza(${scadenza.id})">
                        🗑️ Elimina
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function filtraScadenze() {
    if (filtroAttivo === 'tutte') {
        return scadenze;
    }
    return scadenze.filter(s => s.stato === filtroAttivo);
}

function formatData(dataStr) {
    const data = new Date(dataStr);
    const opzioni = { day: '2-digit', month: 'short', year: 'numeric' };
    return data.toLocaleDateString('it-IT', opzioni);
}

// Service Worker
function registraServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('Service Worker registrato'))
            .catch(err => console.error('Errore Service Worker:', err));
    }
}