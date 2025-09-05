# 🚀 Guida Setup Supabase per Chat

## 1. Creazione Progetto Supabase

1. Vai su [supabase.com](https://supabase.com)
2. Clicca "Start your project" e registrati/accedi
3. Clicca "New Project"
4. Scegli:
   - **Organization**: La tua organizzazione
   - **Name**: `chat-contratto` (o nome a tua scelta)
   - **Database Password**: Crea una password sicura e salvala!
   - **Region**: Europe (West) - per migliori prestazioni in Italia
   - **Pricing Plan**: Free (perfetto per iniziare)

5. Clicca "Create new project" e aspetta 2-3 minuti

## 2. Configurazione Database

### Passo 1: Esegui lo Schema SQL
1. Nel dashboard Supabase, vai su **SQL Editor** (icona </> nella sidebar)
2. Clicca "New Query"
3. Copia tutto il contenuto del file `supabase-schema.sql`
4. Incolla nel editor SQL
5. Clicca "Run" per eseguire lo script

✅ **Risultato**: Verrai create 4 tabelle:
- `profiles` - Profili utenti
- `messages` - Messaggi chat
- `user_presence` - Stato online/offline
- `chat_rooms` - Stanze chat (per future espansioni)

### Passo 2: Verifica Tabelle
1. Vai su **Table Editor** nella sidebar
2. Dovresti vedere le 4 tabelle create
3. Clicca su ogni tabella per verificare le colonne

## 3. Configurazione Autenticazione

1. Vai su **Authentication** > **Settings**
2. In **Site URL** aggiungi: `http://localhost:8000`
3. In **Redirect URLs** aggiungi: `http://localhost:8000/index.html`
4. Salva le modificazioni

## 4. Ottieni le Credenziali API

1. Vai su **Settings** > **API**
2. Copia questi valori:
   - **Project URL**: `https://xxx.supabase.co`
   - **anon public key**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

## 5. Aggiorna Configurazione Locale

1. Apri il file `supabase-config.js`
2. Sostituisci:
   ```javascript
   const SUPABASE_CONFIG = {
       url: 'https://TUO-PROJECT-ID.supabase.co',
       anonKey: 'TUA-ANON-KEY-QUI'
   };
   ```

3. Salva il file

## 6. Test Connessione

1. Apri la console del browser (F12)
2. Ricarica la pagina `http://localhost:8000`
3. Dovresti vedere: `✅ SupabaseChat inizializzato`

## 7. Configurazione Real-time (Opzionale)

1. Vai su **Database** > **Replication**
2. Abilita replication per le tabelle:
   - `messages`
   - `user_presence`
3. Questo permetterà aggiornamenti in tempo reale

## 🔧 Risoluzione Problemi

### Errore "Invalid API Key"
- Verifica che l'anon key sia copiata correttamente
- Controlla che non ci siano spazi extra

### Errore "Table doesn't exist"
- Ricontrolla che lo script SQL sia stato eseguito completamente
- Verifica nella Table Editor che le tabelle esistano

### Errore CORS
- Aggiungi `http://localhost:8000` nelle Redirect URLs
- Riavvia il server locale

## 📋 Checklist Completamento

- [ ] Progetto Supabase creato
- [ ] Schema SQL eseguito (4 tabelle create)
- [ ] Autenticazione configurata
- [ ] Credenziali API copiate
- [ ] File `supabase-config.js` aggiornato
- [ ] Test connessione riuscito
- [ ] Real-time abilitato

## 🎯 Prossimi Passi

Dopo aver completato questo setup:
1. Testeremo la registrazione utenti
2. Migreremo i messaggi da localStorage
3. Implementeremo la chat real-time
4. Gestiremo gli utenti online

---

💡 **Suggerimento**: Salva le credenziali Supabase in un posto sicuro - ti serviranno per il deploy su Vercel!