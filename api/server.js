const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ==================== API SCADENZE ====================

// GET - Ottenere tutte le scadenze
app.get('/api/scadenze', (req, res) => {
  try {
    const scadenze = db.getAllScadenze();
    res.json(scadenze);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Ottenere una scadenza specifica
app.get('/api/scadenze/:id', (req, res) => {
  try {
    const scadenza = db.getScadenzaById(req.params.id);
    if (scadenza) {
      res.json(scadenza);
    } else {
      res.status(404).json({ error: 'Scadenza non trovata' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Creare una nuova scadenza
app.post('/api/scadenze', (req, res) => {
  try {
    const { titolo, data_scadenza } = req.body;
    
    if (!titolo || !data_scadenza) {
      return res.status(400).json({ error: 'Titolo e data sono obbligatori' });
    }
    
    const id = db.createScadenza(req.body);
    res.status(201).json({ id, message: 'Scadenza creata con successo' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT - Aggiornare una scadenza esistente
app.put('/api/scadenze/:id', (req, res) => {
  try {
    const success = db.updateScadenza(req.params.id, req.body);
    
    if (success) {
      res.json({ message: 'Scadenza aggiornata con successo' });
    } else {
      res.status(404).json({ error: 'Scadenza non trovata' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE - Eliminare una scadenza
app.delete('/api/scadenze/:id', (req, res) => {
  try {
    const success = db.deleteScadenza(req.params.id);
    if (success) {
      res.json({ message: 'Scadenza eliminata con successo' });
    } else {
      res.status(404).json({ error: 'Scadenza non trovata' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==================== API PICKLIST ====================

// GET - Ottenere tutte le opzioni delle picklist
app.get('/api/picklist', (req, res) => {
  try {
    const opzioni = db.getAllPicklistOpzioni();
    
    // Organizza per tipo
    const organizzate = {
      priorita: opzioni.filter(o => o.tipo === 'priorita'),
      criticita: opzioni.filter(o => o.tipo === 'criticita'),
      stato: opzioni.filter(o => o.tipo === 'stato'),
      categoria: opzioni.filter(o => o.tipo === 'categoria')
    };
    
    res.json(organizzate);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Ottenere opzioni di una specifica picklist
app.get('/api/picklist/:tipo', (req, res) => {
  try {
    const opzioni = db.getPicklistOpzioni(req.params.tipo);
    res.json(opzioni);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Aggiungere una nuova opzione alla picklist
app.post('/api/picklist/:tipo', (req, res) => {
  try {
    const { valore } = req.body;
    
    if (!valore) {
      return res.status(400).json({ error: 'Il valore è obbligatorio' });
    }
    
    const id = db.addPicklistOpzione(req.params.tipo, valore);
    res.status(201).json({ id, message: 'Opzione aggiunta con successo' });
  } catch (error) {
    if (error.message.includes('esiste già')) {
      res.status(409).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// DELETE - Eliminare un'opzione dalla picklist
app.delete('/api/picklist/opzione/:id', (req, res) => {
  try {
    const success = db.deletePicklistOpzione(req.params.id);
    if (success) {
      res.json({ message: 'Opzione disattivata con successo' });
    } else {
      res.status(404).json({ error: 'Opzione non trovata' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Avvia il server
app.listen(PORT, () => {
  console.log(`🚀 Server avviato su http://localhost:${PORT}`);
  console.log(`📊 Database inizializzato con successo`);
});