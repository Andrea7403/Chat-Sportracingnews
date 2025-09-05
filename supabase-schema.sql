-- Schema del database per Chat Supabase
-- Esegui questo SQL nell'editor SQL di Supabase

-- 1. Tabella utenti (estende auth.users di Supabase)
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    nickname TEXT NOT NULL,
    first_name TEXT,
    last_name TEXT,
    is_admin BOOLEAN DEFAULT FALSE,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tabella messaggi
CREATE TABLE public.messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    room_id TEXT DEFAULT 'Chat Globale',
    message_type TEXT DEFAULT 'user' CHECK (message_type IN ('user', 'system', 'admin')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Tabella per utenti online (presenza)
CREATE TABLE public.user_presence (
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE PRIMARY KEY,
    status TEXT DEFAULT 'online' CHECK (status IN ('online', 'offline', 'away')),
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Tabella per le stanze/chat rooms (per future espansioni)
CREATE TABLE public.chat_rooms (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    is_private BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Inserisci la chat globale di default
INSERT INTO public.chat_rooms (name, description, is_private) 
VALUES ('Chat Globale', 'Chat principale per tutti gli utenti', FALSE);

-- INDICI per performance
CREATE INDEX idx_messages_room_created ON public.messages(room_id, created_at DESC);
CREATE INDEX idx_messages_user ON public.messages(user_id);
CREATE INDEX idx_profiles_email ON public.profiles(email);
CREATE INDEX idx_user_presence_status ON public.user_presence(status);

-- TRIGGER per aggiornare updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON public.messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_presence_updated_at BEFORE UPDATE ON public.user_presence
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- FUNZIONE per creare profilo automaticamente quando un utente si registra
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, nickname)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'nickname', split_part(NEW.email, '@', 1))
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- TRIGGER per creare profilo automaticamente
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- POLITICHE RLS (Row Level Security)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;

-- Politiche per profiles
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles
    FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

-- Politiche per messages
CREATE POLICY "Messages are viewable by everyone" ON public.messages
    FOR SELECT USING (true);

CREATE POLICY "Users can insert own messages" ON public.messages
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own messages" ON public.messages
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete any message" ON public.messages
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- Politiche per user_presence
CREATE POLICY "Presence is viewable by everyone" ON public.user_presence
    FOR SELECT USING (true);

CREATE POLICY "Users can update own presence" ON public.user_presence
    FOR ALL USING (auth.uid() = user_id);

-- Politiche per chat_rooms
CREATE POLICY "Chat rooms are viewable by everyone" ON public.chat_rooms
    FOR SELECT USING (true);

CREATE POLICY "Only admins can manage chat rooms" ON public.chat_rooms
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- FUNZIONI UTILI

-- Funzione per ottenere messaggi recenti
CREATE OR REPLACE FUNCTION get_recent_messages(room_name TEXT DEFAULT 'Chat Globale', message_limit INT DEFAULT 50)
RETURNS TABLE (
    id UUID,
    content TEXT,
    nickname TEXT,
    message_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        m.id,
        m.content,
        p.nickname,
        m.message_type,
        m.created_at
    FROM public.messages m
    JOIN public.profiles p ON m.user_id = p.id
    WHERE m.room_id = room_name
    ORDER BY m.created_at DESC
    LIMIT message_limit;
END;
$$ LANGUAGE plpgsql;

-- Funzione per ottenere utenti online
CREATE OR REPLACE FUNCTION get_online_users()
RETURNS TABLE (
    id UUID,
    nickname TEXT,
    email TEXT,
    status TEXT,
    last_seen TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.nickname,
        p.email,
        COALESCE(up.status, 'offline') as status,
        up.last_seen
    FROM public.profiles p
    LEFT JOIN public.user_presence up ON p.id = up.user_id
    WHERE up.status = 'online' OR up.last_seen > NOW() - INTERVAL '5 minutes'
    ORDER BY up.last_seen DESC;
END;
$$ LANGUAGE plpgsql;

-- Inserisci alcuni messaggi di esempio
INSERT INTO public.messages (user_id, content, message_type, room_id)
SELECT 
    (SELECT id FROM public.profiles LIMIT 1),
    'Benvenuti nella nuova chat con Supabase! 🚀',
    'system',
    'Chat Globale'
WHERE EXISTS (SELECT 1 FROM public.profiles);

-- Commenti finali
-- Dopo aver eseguito questo schema:
-- 1. Vai su Authentication > Settings in Supabase
-- 2. Disabilita "Enable email confirmations" per test rapidi
-- 3. Configura le credenziali in supabase-config.js
-- 4. Testa la connessione dal frontend