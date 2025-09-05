// Configurazione Supabase
const SUPABASE_CONFIG = {
    url: 'https://your-project.supabase.co', // Sostituisci con il tuo URL Supabase
    anonKey: 'your-anon-key-here' // Sostituisci con la tua chiave anonima Supabase
};

// IMPORTANTE: Queste sono credenziali di esempio!
// Per utilizzare l'applicazione, devi:
// 1. Creare un progetto su supabase.com
// 2. Sostituire URL e chiave con i tuoi valori reali
// 3. Eseguire lo schema SQL nel tuo database
console.warn('⚠️ ATTENZIONE: Stai usando credenziali Supabase di esempio!');
console.warn('📋 Segui le istruzioni in SUPABASE_SETUP.md per configurare il tuo progetto');

// Inizializzazione client Supabase
let supabase = null;

// Funzione per inizializzare Supabase
function initSupabase() {
    try {
        // Verifica che le credenziali siano state configurate
        if (!SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey || 
            SUPABASE_CONFIG.url === 'YOUR_SUPABASE_URL' || 
            SUPABASE_CONFIG.anonKey === 'YOUR_SUPABASE_ANON_KEY' ||
            SUPABASE_CONFIG.url === 'https://your-project.supabase.co' ||
            SUPABASE_CONFIG.anonKey === 'your-anon-key-here') {
            
            console.warn('⚠️ CONFIGURAZIONE SUPABASE NON COMPLETATA');
            console.warn('📋 L\'applicazione funzionerà in modalità localStorage (demo)');
            console.warn('🔧 Per abilitare Supabase, segui le istruzioni in SUPABASE_SETUP.md');
            return null;
        }
        
        // Inizializza il client Supabase
        supabase = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
        
        console.log('✅ Supabase inizializzato correttamente');
        return supabase;
        
    } catch (error) {
        console.error('❌ Errore durante l\'inizializzazione di Supabase:', error);
        console.warn('🔄 Fallback a modalità localStorage');
        return null;
    }
}

// Esporta configurazione per uso globale
window.SUPABASE_CONFIG = SUPABASE_CONFIG;
window.initSupabase = initSupabase;

// Auto-inizializzazione quando il DOM è pronto
document.addEventListener('DOMContentLoaded', function() {
    // Aspetta che la libreria Supabase sia caricata
    if (window.supabase) {
        initSupabase();
    } else {
        // Retry dopo 1 secondo se la libreria non è ancora caricata
        setTimeout(() => {
            if (window.supabase) {
                initSupabase();
            }
        }, 1000);
    }
});