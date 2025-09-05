// Utilità Supabase per Chat
// Questo file contiene tutte le funzioni per interagire con Supabase

class SupabaseChat {
    constructor() {
        this.supabase = null;
        this.currentUser = null;
        this.messageSubscription = null;
        this.presenceSubscription = null;
        this.isInitialized = false;
    }

    // Inizializza Supabase
    async init() {
        if (typeof window.supabase === 'undefined') {
            throw new Error('Supabase client non caricato');
        }

        if (!window.SUPABASE_CONFIG || window.SUPABASE_CONFIG.url === 'YOUR_SUPABASE_URL_HERE') {
            throw new Error('Configurazione Supabase mancante. Aggiorna supabase-config.js');
        }

        this.supabase = window.supabase.createClient(
            window.SUPABASE_CONFIG.url,
            window.SUPABASE_CONFIG.anonKey
        );

        // Controlla se c'è già un utente loggato
        const { data: { session } } = await this.supabase.auth.getSession();
        if (session) {
            this.currentUser = session.user;
            await this.updateUserPresence('online');
        }

        this.isInitialized = true;
        console.log('✅ SupabaseChat inizializzato');
        return this;
    }

    // AUTENTICAZIONE
    
    // Registrazione utente
    async signUp(email, password, nickname, firstName = '', lastName = '') {
        try {
            const { data, error } = await this.supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        nickname,
                        first_name: firstName,
                        last_name: lastName
                    }
                }
            });

            if (error) throw error;

            console.log('✅ Utente registrato:', data.user?.email);
            return { success: true, user: data.user };
        } catch (error) {
            console.error('❌ Errore registrazione:', error.message);
            return { success: false, error: error.message };
        }
    }

    // Login utente
    async signIn(email, password) {
        try {
            const { data, error } = await this.supabase.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            this.currentUser = data.user;
            await this.updateUserPresence('online');
            
            console.log('✅ Login effettuato:', data.user.email);
            return { success: true, user: data.user };
        } catch (error) {
            console.error('❌ Errore login:', error.message);
            return { success: false, error: error.message };
        }
    }

    // Logout utente
    async signOut() {
        try {
            await this.updateUserPresence('offline');
            const { error } = await this.supabase.auth.signOut();
            if (error) throw error;

            this.currentUser = null;
            this.cleanup();
            
            console.log('✅ Logout effettuato');
            return { success: true };
        } catch (error) {
            console.error('❌ Errore logout:', error.message);
            return { success: false, error: error.message };
        }
    }

    // Ottieni profilo utente corrente
    async getCurrentProfile() {
        if (!this.currentUser) return null;

        try {
            const { data, error } = await this.supabase
                .from('profiles')
                .select('*')
                .eq('id', this.currentUser.id)
                .single();

            if (error) throw error;
            return data;
        } catch (error) {
            console.error('❌ Errore recupero profilo:', error.message);
            return null;
        }
    }

    // MESSAGGI

    // Invia messaggio
    async sendMessage(content, roomId = 'Chat Globale', messageType = 'user') {
        if (!this.currentUser) {
            throw new Error('Utente non autenticato');
        }

        try {
            const { data, error } = await this.supabase
                .from('messages')
                .insert({
                    user_id: this.currentUser.id,
                    content,
                    room_id: roomId,
                    message_type: messageType
                })
                .select(`
                    *,
                    profiles:user_id (
                        nickname,
                        email,
                        is_admin
                    )
                `)
                .single();

            if (error) throw error;

            console.log('✅ Messaggio inviato:', content);
            return { success: true, message: data };
        } catch (error) {
            console.error('❌ Errore invio messaggio:', error.message);
            return { success: false, error: error.message };
        }
    }

    // Ottieni messaggi recenti
    async getRecentMessages(roomId = 'Chat Globale', limit = 50) {
        try {
            const { data, error } = await this.supabase
                .from('messages')
                .select(`
                    *,
                    profiles:user_id (
                        nickname,
                        email,
                        is_admin
                    )
                `)
                .eq('room_id', roomId)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) throw error;

            // Inverti l'ordine per mostrare i più vecchi prima
            return data.reverse();
        } catch (error) {
            console.error('❌ Errore recupero messaggi:', error.message);
            return [];
        }
    }

    // Sottoscrivi ai nuovi messaggi (real-time)
    subscribeToMessages(roomId = 'Chat Globale', callback) {
        if (this.messageSubscription) {
            this.messageSubscription.unsubscribe();
        }

        this.messageSubscription = this.supabase
            .channel('messages')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `room_id=eq.${roomId}`
                },
                async (payload) => {
                    // Ottieni i dettagli completi del messaggio con il profilo
                    const { data } = await this.supabase
                        .from('messages')
                        .select(`
                            *,
                            profiles:user_id (
                                nickname,
                                email,
                                is_admin
                            )
                        `)
                        .eq('id', payload.new.id)
                        .single();

                    if (data && callback) {
                        callback(data);
                    }
                }
            )
            .subscribe();

        console.log('✅ Sottoscrizione messaggi attiva per:', roomId);
    }

    // PRESENZA UTENTI

    // Aggiorna presenza utente
    async updateUserPresence(status = 'online') {
        if (!this.currentUser) return;

        try {
            const { error } = await this.supabase
                .from('user_presence')
                .upsert({
                    user_id: this.currentUser.id,
                    status,
                    last_seen: new Date().toISOString()
                });

            if (error) throw error;
        } catch (error) {
            console.error('❌ Errore aggiornamento presenza:', error.message);
        }
    }

    // Ottieni utenti online
    async getOnlineUsers() {
        try {
            const { data, error } = await this.supabase
                .from('profiles')
                .select(`
                    *,
                    user_presence (
                        status,
                        last_seen
                    )
                `)
                .not('user_presence.status', 'is', null)
                .eq('user_presence.status', 'online');

            if (error) throw error;

            // Filtra utenti attivi negli ultimi 5 minuti
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
            return data.filter(user => {
                const lastSeen = new Date(user.user_presence?.last_seen || 0);
                return lastSeen > fiveMinutesAgo;
            });
        } catch (error) {
            console.error('❌ Errore recupero utenti online:', error.message);
            return [];
        }
    }

    // Sottoscrivi ai cambiamenti di presenza
    subscribeToPresence(callback) {
        if (this.presenceSubscription) {
            this.presenceSubscription.unsubscribe();
        }

        this.presenceSubscription = this.supabase
            .channel('user_presence')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'user_presence'
                },
                () => {
                    // Ricarica la lista utenti quando cambia la presenza
                    if (callback) {
                        this.getOnlineUsers().then(callback);
                    }
                }
            )
            .subscribe();

        console.log('✅ Sottoscrizione presenza attiva');
    }

    // UTILITÀ

    // Pulisci sottoscrizioni
    cleanup() {
        if (this.messageSubscription) {
            this.messageSubscription.unsubscribe();
            this.messageSubscription = null;
        }
        if (this.presenceSubscription) {
            this.presenceSubscription.unsubscribe();
            this.presenceSubscription = null;
        }
    }

    // Controlla se l'utente è admin
    async isAdmin() {
        const profile = await this.getCurrentProfile();
        return profile?.is_admin || false;
    }

    // Aggiorna presenza ogni minuto
    startPresenceHeartbeat() {
        setInterval(() => {
            if (this.currentUser) {
                this.updateUserPresence('online');
            }
        }, 60000); // Ogni minuto
    }
}

// Istanza globale
window.supabaseChat = new SupabaseChat();

// Inizializza automaticamente quando Supabase è pronto
document.addEventListener('DOMContentLoaded', async function() {
    try {
        // Aspetta che Supabase sia caricato
        let attempts = 0;
        while (!window.supabase && attempts < 10) {
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }

        if (window.supabase) {
            await window.supabaseChat.init();
            window.supabaseChat.startPresenceHeartbeat();
        } else {
            console.warn('⚠️ SupabaseChat: Modalità localStorage attiva (Supabase non configurato)');
            console.info('ℹ️ L\'applicazione funziona comunque con localStorage come fallback');
            console.info('🔧 Per abilitare funzionalità real-time, configura Supabase seguendo SUPABASE_SETUP.md');
        }
    } catch (error) {
        console.error('❌ Errore inizializzazione SupabaseChat:', error.message);
    }
});

// Gestisci chiusura pagina
window.addEventListener('beforeunload', () => {
    if (window.supabaseChat.currentUser) {
        window.supabaseChat.updateUserPresence('offline');
    }
    window.supabaseChat.cleanup();
});