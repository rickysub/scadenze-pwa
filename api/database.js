const Database = require('better-sqlite3');
const path = require('path');

// Crea/apre il database
const db = new Database(path.join(__dirname, 'scadenze.db'));

// Abilita foreign keys
db.pragma('foreign_keys = ON');

// Crea la tabella scadenze con i nuovi campi
db.exec(`
  CREATE TABLE IF NOT EXISTS scadenze (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titolo TEXT NOT NULL,
    descrizione TEXT,
    data_scadenza TEXT NOT NULL,
    priorita TEXT DEFAULT 'Media',
    criticita TEXT DEFAULT 'Normale',
    stato TEXT DEFAULT 'Da fare',
    categoria TEXT DEFAULT 'Personale',
    importo REAL,
    note TEXT,
    creata_il TEXT DEFAULT CURRENT_TIMESTAMP,
    modificata_il TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

// Crea tabella per gestire le opzioni delle picklist
db.exec(`
  CREATE TABLE IF NOT EXISTS picklist_opzioni (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL,
    valore TEXT NOT NULL,
    ordine INTEGER DEFAULT 0,
    attiva INTEGER DEFAULT 1,
    UNIQUE(tipo, valore)
  )
`);

// Inserisci valori predefiniti per le picklist (solo se non esistono)
const insertDefaultPicklist = db.prepare(`
  INSERT OR IGNORE INTO picklist_opzioni (tipo, valore, ordine) 
  VALUES (?, ?, ?)
`);

const defaultOptions = [
  // Priorità
  { tipo: 'priorita', valore: 'Bassa', ordine: 1 },
  { tipo: 'priorita', valore: 'Media', ordine: 2 },
  { tipo: 'priorita', valore: 'Alta', ordine: 3 },
  
  // Criticità
  { tipo: 'criticita', valore: 'Minore', ordine: 1 },
  { tipo: 'criticita', valore: 'Normale', ordine: 2 },
  { tipo: 'criticita', valore: 'Grave', ordine: 3 },
  { tipo: 'criticita', valore: 'Critica', ordine: 4 },
  
  // Stato
  { tipo: 'stato', valore: 'Da fare', ordine: 1 },
  { tipo: 'stato', valore: 'In corso', ordine: 2 },
  { tipo: 'stato', valore: 'Completata', ordine: 3 },
  { tipo: 'stato', valore: 'Annullata', ordine: 4 },
  
  // Categoria
  { tipo: 'categoria', valore: 'Lavoro', ordine: 1 },
  { tipo: 'categoria', valore: 'Personale', ordine: 2 },
  { tipo: 'categoria', valore: 'Bollette', ordine: 3 },
  { tipo: 'categoria', valore: 'Salute', ordine: 4 },
  { tipo: 'categoria', valore: 'Altro', ordine: 5 }
];

const insertMany = db.transaction((options) => {
  for (const opt of options) {
    insertDefaultPicklist.run(opt.tipo, opt.valore, opt.ordine);
  }
});

insertMany(defaultOptions);

// ==================== FUNZIONI SCADENZE ====================

// Ottenere tutte le scadenze
const getAllScadenze = () => {
  return db.prepare('SELECT * FROM scadenze ORDER BY data_scadenza ASC').all();
};

// Ottenere una scadenza per ID
const getScadenzaById = (id) => {
  return db.prepare('SELECT * FROM scadenze WHERE id = ?').get(id);
};

// Creare una nuova scadenza
const createScadenza = (data) => {
  const stmt = db.prepare(`
    INSERT INTO scadenze (
      titolo, descrizione, data_scadenza, 
      priorita, criticita, stato, categoria, 
      importo, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(
    data.titolo,
    data.descrizione || '',
    data.data_scadenza,
    data.priorita || 'Media',
    data.criticita || 'Normale',
    data.stato || 'Da fare',
    data.categoria || 'Personale',
    data.importo || null,
    data.note || ''
  );
  
  return result.lastInsertRowid;
};

// Aggiornare una scadenza
const updateScadenza = (id, data) => {
  const stmt = db.prepare(`
    UPDATE scadenze 
    SET titolo = ?, 
        descrizione = ?, 
        data_scadenza = ?,
        priorita = ?,
        criticita = ?,
        stato = ?,
        categoria = ?,
        importo = ?,
        note = ?,
        modificata_il = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  
  const result = stmt.run(
    data.titolo,
    data.descrizione || '',
    data.data_scadenza,
    data.priorita,
    data.criticita,
    data.stato,
    data.categoria,
    data.importo || null,
    data.note || '',
    id
  );
  
  return result.changes > 0;
};

// Eliminare una scadenza
const deleteScadenza = (id) => {
  const stmt = db.prepare('DELETE FROM scadenze WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
};

// ==================== FUNZIONI PICKLIST ====================

// Ottenere tutte le opzioni di una picklist
const getPicklistOpzioni = (tipo) => {
  return db.prepare(
    'SELECT * FROM picklist_opzioni WHERE tipo = ? AND attiva = 1 ORDER BY ordine ASC'
  ).all(tipo);
};

// Ottenere tutte le picklist
const getAllPicklistOpzioni = () => {
  return db.prepare(
    'SELECT * FROM picklist_opzioni WHERE attiva = 1 ORDER BY tipo, ordine ASC'
  ).all();
};

// Aggiungere una nuova opzione alla picklist
const addPicklistOpzione = (tipo, valore) => {
  // Trova l'ordine massimo per questo tipo
  const maxOrdine = db.prepare(
    'SELECT MAX(ordine) as max FROM picklist_opzioni WHERE tipo = ?'
  ).get(tipo);
  
  const nuovoOrdine = (maxOrdine.max || 0) + 1;
  
  const stmt = db.prepare(
    'INSERT INTO picklist_opzioni (tipo, valore, ordine) VALUES (?, ?, ?)'
  );
  
  try {
    const result = stmt.run(tipo, valore, nuovoOrdine);
    return result.lastInsertRowid;
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      throw new Error('Questa opzione esiste già');
    }
    throw error;
  }
};

// Eliminare un'opzione dalla picklist (soft delete)
const deletePicklistOpzione = (id) => {
  const stmt = db.prepare('UPDATE picklist_opzioni SET attiva = 0 WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
};

// Riattivare un'opzione
const reactivatePicklistOpzione = (id) => {
  const stmt = db.prepare('UPDATE picklist_opzioni SET attiva = 1 WHERE id = ?');
  const result = stmt.run(id);
  return result.changes > 0;
};

// Esporta tutte le funzioni
module.exports = {
  // Scadenze
  getAllScadenze,
  getScadenzaById,
  createScadenza,
  updateScadenza,
  deleteScadenza,
  
  // Picklist
  getPicklistOpzioni,
  getAllPicklistOpzioni,
  addPicklistOpzione,
  deletePicklistOpzione,
  reactivatePicklistOpzione
};