// Variabili globali
let currentChat = 'Chat Globale';
let isSupabaseReady = false;

// Sistema di chat globale - tutti i messaggi sono condivisi tramite Supabase
let messages = {
    'Chat Globale': []
};

// Non abbiamo più bisogno di una lista contatti per la chat globale
let contacts = [];

// Funzioni di compatibilità con localStorage (per transizione graduale)
function getGlobalMessages() {
    // Ora i messaggi vengono caricati da Supabase
    return messages['Chat Globale'] || [];
}

function saveGlobalMessages(msgs) {
    // Non più necessario - Supabase gestisce automaticamente la persistenza
    messages['Chat Globale'] = msgs;
}

// Inizializzazione dell'app
document.addEventListener('DOMContentLoaded', async function() {
    // Aspetta che SupabaseChat sia inizializzato
    await waitForSupabaseChat();
    
    // Check if user is logged in con Supabase
    const { data: { session } } = await window.supabaseChat.supabase.auth.getSession();
    if (!session) {
        // Fallback: controlla localStorage per compatibilità
        if (localStorage.getItem('userLoggedIn') !== 'true') {
            window.location.href = 'login.html';
            return;
        }
    }
    
    // Set user info from Supabase or localStorage
    let userName, userEmail, isAdmin;
    
    if (session) {
        const profile = await window.supabaseChat.getCurrentProfile();
        if (profile) {
            userName = profile.nickname || profile.email.split('@')[0];
            userEmail = profile.email;
            isAdmin = profile.is_admin;
            
            // Mantieni compatibilità localStorage
            localStorage.setItem('userName', userName);
            localStorage.setItem('userEmail', userEmail);
            localStorage.setItem('userIsAdmin', isAdmin.toString());
        }
    } else {
        // Fallback localStorage
        userName = localStorage.getItem('userName') || 'Utente';
        userEmail = localStorage.getItem('userEmail') || '';
        isAdmin = localStorage.getItem('userIsAdmin') === 'true';
    }
    
    // Update user avatar and name if elements exist
    const userAvatar = document.querySelector('.avatar');
    const userNameElement = document.querySelector('.user-name');
    
    if (userAvatar) {
        userAvatar.textContent = userName.charAt(0).toUpperCase();
    }
    
    if (userNameElement) {
        userNameElement.textContent = userName;
    }
    
    // Check if user is kicked before showing interface
    if (!checkUserStatus()) {
        return;
    }
    
    // Show admin tools only if user is admin
    if (isAdmin) {
        const adminToolsSection = document.querySelector('.admin-tools-section');
        if (adminToolsSection) {
            adminToolsSection.classList.add('show');
        }
    }
    
    isSupabaseReady = true;
    await initializeApp();
});

// Aspetta che SupabaseChat sia disponibile
async function waitForSupabaseChat() {
    let attempts = 0;
    while (!window.supabaseChat?.isInitialized && attempts < 20) {
        await new Promise(resolve => setTimeout(resolve, 500));
        attempts++;
    }
    
    if (!window.supabaseChat?.isInitialized) {
        console.error('SupabaseChat non inizializzato, fallback a localStorage');
        return false;
    }
    return true;
}

async function initializeApp() {
    try {
        if (isSupabaseReady && window.supabaseChat?.isInitialized) {
            // Carica i messaggi da Supabase
            const supabaseMessages = await window.supabaseChat.getMessages();
            if (supabaseMessages && supabaseMessages.length > 0) {
                // Ottieni l'ID dell'utente corrente
                const currentUser = await window.supabaseChat.supabase.auth.getUser();
                const currentUserId = currentUser.data.user?.id;
                
                // Converte i messaggi Supabase nel formato locale
                messages['Chat Globale'] = supabaseMessages.map(msg => ({
                    content: msg.content,
                    time: new Date(msg.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
                    sender: msg.user_profiles?.nickname || msg.user_profiles?.email?.split('@')[0] || 'Utente',
                    type: msg.user_id === currentUserId ? 'sent' : 'received'
                }));
            } else {
                // Messaggi di benvenuto se non ci sono messaggi
                messages['Chat Globale'] = [
                    { content: 'Benvenuti nella chat globale!', time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), sender: 'Sistema', type: 'system' }
                ];
            }
            
            // Sottoscrivi ai nuovi messaggi in tempo reale
            window.supabaseChat.subscribeToMessages((newMessage) => {
                const formattedMessage = {
                    content: newMessage.content,
                    time: new Date(newMessage.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
                    sender: newMessage.user_profiles?.nickname || newMessage.user_profiles?.email?.split('@')[0] || 'Utente',
                    type: newMessage.user_id === window.supabaseChat.currentUser?.id ? 'sent' : 'received'
                };
                
                messages['Chat Globale'].push(formattedMessage);
                renderMessages('Chat Globale');
                
                // Scroll automatico ai nuovi messaggi
                const messagesContainer = document.querySelector('.messages-container');
                if (messagesContainer) {
                    messagesContainer.scrollTop = messagesContainer.scrollHeight;
                }
            });
            
            // Aggiorna presenza utente
            await window.supabaseChat.updatePresence('online');
            
            // Sottoscrivi agli utenti online
            window.supabaseChat.subscribeToPresence((presenceData) => {
                updateOnlineUsersFromSupabase(presenceData);
            });
            
        } else {
            // Fallback: carica da localStorage
            messages['Chat Globale'] = getGlobalMessages();
        }
        
        // Configura gli event listener
        setupEventListeners();
        
        // Aggiorna la lista degli utenti loggati
        updateLoggedUsers();
        
        renderMessages('Chat Globale');
        
        // Simula messaggi di altri utenti solo se non usiamo Supabase
        if (!isSupabaseReady) {
            setInterval(simulateOtherUserMessage, 30000); // Ogni 30 secondi
        }
        
    } catch (error) {
        console.error('Errore durante l\'inizializzazione:', error);
        // Fallback a localStorage in caso di errore
        messages['Chat Globale'] = getGlobalMessages();
        setupEventListeners();
        updateLoggedUsers();
        renderMessages('Chat Globale');
    }
}

function setupEventListeners() {
    // Invio messaggio con Enter
    const messageInput = document.getElementById('messageInput');
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    // Invio messaggio con click
    const sendBtn = document.getElementById('sendBtn');
    sendBtn.addEventListener('click', sendMessage);

    // Ricerca chat
    const searchInput = document.querySelector('.search-box input');
    searchInput.addEventListener('input', function(e) {
        filterChats(e.target.value);
    });

    // Gestione responsive per mobile
    if (window.innerWidth <= 768) {
        setupMobileNavigation();
    }
}

// Funzione per aggiornare la lista degli utenti loggati
function updateLoggedUsers() {
    const usersList = document.getElementById('usersList');
    if (!usersList) return;
    
    // Se Supabase è disponibile, gli utenti online vengono gestiti tramite presence
    if (isSupabaseReady && window.supabaseChat?.isInitialized) {
        // Gli utenti online vengono aggiornati tramite updateOnlineUsersFromSupabase
        return;
    }
    
    // Fallback: usa localStorage
    const onlineUsers = JSON.parse(localStorage.getItem('onlineUsers') || '[]');
    const registeredUsers = JSON.parse(localStorage.getItem('registeredUsers') || '[]');
    const currentUserEmail = localStorage.getItem('userEmail');
    
    usersList.innerHTML = '';
    
    // Filter registered users to show only online ones
    const onlineRegisteredUsers = registeredUsers.filter(user => 
        onlineUsers.includes(user.email) && user.email !== currentUserEmail
    );
    
    if (onlineRegisteredUsers.length === 0) {
        usersList.innerHTML = '<div class="no-users-message">Nessun altro utente connesso</div>';
        return;
    }
    
    onlineRegisteredUsers.forEach(user => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        
        const initials = user.nickname.split(' ').map(n => n[0]).join('').toUpperCase();
        
        userItem.innerHTML = `
            <div class="user-avatar">
                ${initials}
            </div>
            <div class="user-name">${user.nickname}</div>
            <div class="user-status"></div>
        `;
        
        usersList.appendChild(userItem);
    });
}

// Nuova funzione per aggiornare utenti online da Supabase
function updateOnlineUsersFromSupabase(presenceData) {
    const usersList = document.getElementById('usersList');
    if (!usersList) return;
    
    const currentUserEmail = localStorage.getItem('userEmail');
    const onlineUsers = [];
    
    // Estrai utenti online dai dati di presenza
    Object.values(presenceData).forEach(presence => {
        if (presence.length > 0) {
            const user = presence[0];
            if (user.nickname || user.email) {
                const userInfo = {
                    nickname: user.nickname || user.email.split('@')[0],
                    email: user.email
                };
                if (user.email !== currentUserEmail) {
                    onlineUsers.push(userInfo);
                }
            }
        }
    });
    
    usersList.innerHTML = '';
    
    if (onlineUsers.length === 0) {
        usersList.innerHTML = '<div class="no-users-message">Nessun altro utente connesso</div>';
        return;
    }
    
    onlineUsers.forEach(user => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        
        const initials = user.nickname.split(' ').map(n => n[0]).join('').toUpperCase();
        
        userItem.innerHTML = `
            <div class="user-avatar">
                ${initials}
            </div>
            <div class="user-name">${user.nickname}</div>
            <div class="user-status"></div>
        `;
        
        usersList.appendChild(userItem);
    });
}

function switchChat(chatName) {
    // Ora c'è solo la chat globale, ma manteniamo la funzione per compatibilità
    if (chatName !== 'Chat Globale') return;
    
    currentChat = 'Chat Globale';
    
    // Aggiorna UI
    renderMessages('Chat Globale');
    // Header statico - non serve aggiornamento
    
    // Nascondi sidebar su mobile
    if (window.innerWidth <= 768) {
        document.querySelector('.sidebar').style.transform = 'translateX(-100%)';
    }
}

function renderMessages(chatName) {
    const messagesContainer = document.querySelector('.messages-container');
    messagesContainer.innerHTML = '';

    const chatMessages = messages[chatName] || [];
    
    chatMessages.forEach(message => {
        const messageElement = createMessageElement(message);
        messagesContainer.appendChild(messageElement);
    });

    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function createMessageElement(message) {
    const messageDiv = document.createElement('div');
    
    // Gestione messaggi di sistema
    if (message.type === 'system') {
        messageDiv.className = 'message system';
        messageDiv.innerHTML = `
            <div class="message-content system-message">
                <p>${message.content}</p>
                <span class="message-time">${message.time}</span>
            </div>
        `;
        return messageDiv;
    }
    
    messageDiv.className = `message ${message.type}`;

    const statusIcon = message.status === 'read' ? '<i class="fas fa-check-double message-status read"></i>' : 
                      message.status === 'sent' ? '<i class="fas fa-check message-status"></i>' : '';
    
    // Per messaggi ricevuti, mostra sempre il nome del mittente
    // Per messaggi inviati, mostra "Tu" o il nome dell'utente corrente
    const currentUser = localStorage.getItem('userName') || 'Tu';
    let senderName = '';
    
    if (message.type === 'received' && message.sender) {
        senderName = `<div class="sender-name">${message.sender}</div>`;
    } else if (message.type === 'sent') {
        senderName = `<div class="sender-name own-message">${currentUser}</div>`;
    }

    // Add delete button for admins
    const isAdmin = localStorage.getItem('userIsAdmin') === 'true';
    const deleteButton = isAdmin && message.type !== 'system' ? 
        `<button class="delete-message-btn" onclick="deleteMessage(${messages['Chat Globale'].indexOf(message)})" title="Cancella messaggio">
            <i class="fas fa-trash"></i>
        </button>` : '';
    
    messageDiv.innerHTML = `
        <div class="message-content">
            ${senderName}
            <p>${message.content}</p>
            <span class="message-time">${message.time}</span>
            ${message.type === 'sent' ? statusIcon : ''}
            ${deleteButton}
        </div>
    `;

    return messageDiv;
}

// Funzione updateChatHeader rimossa - non più necessaria per la chat globale
// L'header è ora statico con il logo Sport Racing News

async function sendMessage() {
    const messageInput = document.getElementById('messageInput');
    const messageText = messageInput.value.trim();

    if (messageText === '') return;

    const currentTime = new Date().toLocaleTimeString('it-IT', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });

    const currentUser = localStorage.getItem('userName') || 'Utente';

    try {
        if (isSupabaseReady && window.supabaseChat?.isInitialized) {
            // Invia messaggio tramite Supabase
            const success = await window.supabaseChat.sendMessage(messageText);
            
            if (success) {
                // Il messaggio verrà aggiunto automaticamente tramite la subscription real-time
                // Non è necessario aggiornare manualmente l'interfaccia
            } else {
                throw new Error('Errore nell\'invio del messaggio');
            }
        } else {
            // Fallback: usa localStorage
            const newMessage = {
                type: 'sent',
                content: messageText,
                time: currentTime,
                sender: currentUser,
                status: 'sent'
            };

            // Aggiungi alla chat globale
            messages['Chat Globale'].push(newMessage);
            
            // Salva i messaggi nel localStorage
            saveGlobalMessages(messages['Chat Globale']);

            // Aggiorna UI
            renderMessages('Chat Globale');
            updateLoggedUsers();
        }
        
        // Pulisci input
        messageInput.value = '';
        
    } catch (error) {
        console.error('Errore nell\'invio del messaggio:', error);
        
        // Fallback: salva localmente
        const newMessage = {
            type: 'sent',
            content: messageText,
            time: currentTime,
            sender: currentUser,
            status: 'sent'
        };
        
        messages['Chat Globale'].push(newMessage);
        saveGlobalMessages(messages['Chat Globale']);
        renderMessages('Chat Globale');
        messageInput.value = '';
        
        // Mostra errore all'utente
        console.warn('Errore nell\'invio del messaggio. Salvato localmente.');
    }
}

// Funzione per il logout
async function logout() {
    if (confirm('Sei sicuro di voler uscire?')) {
        try {
            if (isSupabaseReady && window.supabaseChat?.isInitialized) {
                // Aggiorna presenza a offline prima del logout
                await window.supabaseChat.updatePresence('offline');
                
                // Logout da Supabase
                await window.supabaseChat.signOut();
            }
            
            const userEmail = localStorage.getItem('userEmail');
            
            // Remove user from online users list (localStorage fallback)
            const onlineUsers = JSON.parse(localStorage.getItem('onlineUsers') || '[]');
            const updatedOnlineUsers = onlineUsers.filter(email => email !== userEmail);
            localStorage.setItem('onlineUsers', JSON.stringify(updatedOnlineUsers));
            
            localStorage.removeItem('userLoggedIn');
            localStorage.removeItem('userEmail');
            localStorage.removeItem('userName');
            localStorage.removeItem('userIsAdmin');
            
        } catch (error) {
            console.error('Errore durante il logout:', error);
            // Continua comunque con il logout locale
        }
        
        window.location.href = 'login.html';
    }
}

function simulateOtherUserMessage() {
    // Questa funzione ora viene usata solo come fallback quando Supabase non è disponibile
    if (isSupabaseReady && window.supabaseChat?.isInitialized) {
        return; // Non simulare messaggi se Supabase è attivo
    }
    
    const otherUsers = ['Marco Rossi', 'Giulia Bianchi', 'Anna Verdi', 'Luca Neri', 'Sofia Blu'];
    const responses = [
        'Interessante discussione!',
        'Sono d\'accordo con voi',
        'Cosa ne pensate di questo?',
        'Perfetto, grazie!',
        'Ottima idea ragazzi!',
        'Non sono sicuro su questo punto...',
        'Fammi sapere come va!',
        'Buona giornata a tutti!',
        'Ci sentiamo presto',
        'Grazie per le informazioni'
    ];

    const currentTime = new Date().toLocaleTimeString('it-IT', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });

    const randomUser = otherUsers[Math.floor(Math.random() * otherUsers.length)];
    const randomResponse = responses[Math.floor(Math.random() * responses.length)];
    
    const responseMessage = {
        type: 'received',
        content: randomResponse,
        time: currentTime,
        sender: randomUser
    };

    // Aggiungi alla chat globale
    messages['Chat Globale'].push(responseMessage);
    
    // Salva i messaggi nel localStorage
    saveGlobalMessages(messages['Chat Globale']);

    // Aggiorna UI
    renderMessages('Chat Globale');
    updateLoggedUsers();

    // Simula stato "digitando" per 1 secondo
    const chatHeader = document.querySelector('.chat-header h3');
    const originalText = chatHeader.textContent;
    chatHeader.innerHTML = `${originalText} <span class="typing-indicator">${randomUser} sta scrivendo...</span>`;
    
    setTimeout(() => {
        chatHeader.textContent = originalText;
    }, 1000);
}

// Funzione di ricerca non più necessaria per la chat globale
// function filterChats() { ... } - rimossa

function setupMobileNavigation() {
    // Aggiungi pulsante per tornare alla lista chat su mobile
    const chatHeader = document.querySelector('.chat-header');
    const backButton = document.createElement('button');
    backButton.className = 'action-btn back-btn';
    backButton.innerHTML = '<i class="fas fa-arrow-left"></i>';
    backButton.onclick = () => {
        document.querySelector('.sidebar').classList.add('active');
    };
    
    chatHeader.insertBefore(backButton, chatHeader.firstChild);
}

// Gestione resize finestra
window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        document.querySelector('.sidebar').classList.remove('active');
        const backBtn = document.querySelector('.back-btn');
        if (backBtn) {
            backBtn.remove();
        }
    } else if (window.innerWidth <= 768 && !document.querySelector('.back-btn')) {
        setupMobileNavigation();
    }
});

// Funzioni rimosse: addNewContact e deleteChat
// Non sono più necessarie per la chat globale

// Esporta funzioni per uso esterno
// Funzione per toggle sidebar su mobile
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    sidebar.classList.toggle('active');
}



// Make functions globally accessible
window.logout = logout;
window.toggleSidebar = toggleSidebar;


// Admin Tools functions
function openAdminTools() {
    // Apri la pagina admin-tools invece della finestra slide
    window.open('admin-tools.html', '_blank');
}

function closeAdminTools() {
    const panel = document.getElementById('adminToolsPanel');
    panel.classList.remove('open');
}

function updateUsersList() {
    const usersList = document.getElementById('adminUsersList');
    const registeredUsers = JSON.parse(localStorage.getItem('registeredUsers') || '[]');
    const bannedUsers = JSON.parse(localStorage.getItem('bannedUsers') || '[]');
    const kickedUsers = JSON.parse(localStorage.getItem('kickedUsers') || '[]');
    const onlineUsers = JSON.parse(localStorage.getItem('onlineUsers') || '[]');
    const currentUserEmail = localStorage.getItem('userEmail');
    
    usersList.innerHTML = '';
    
    // Filter to show only online users (excluding current admin)
    const onlineRegisteredUsers = registeredUsers.filter(user => 
        user.email !== currentUserEmail && onlineUsers.includes(user.email)
    );
    
    if (onlineRegisteredUsers.length === 0) {
        usersList.innerHTML = '<div class="no-users-message">Nessun utente connesso al momento</div>';
        return;
    }
    
    onlineRegisteredUsers.forEach(user => {
        
        const userItem = document.createElement('div');
        userItem.className = 'admin-user-item';
        
        const isBanned = bannedUsers.includes(user.email);
        const isKicked = kickedUsers.includes(user.email);
        
        userItem.innerHTML = `
            <div class="admin-user-info">
                <div class="admin-user-avatar">${user.nickname.charAt(0).toUpperCase()}</div>
                <div class="admin-user-details">
                    <div class="admin-user-name">${user.nickname} ${isBanned ? '(Bannato)' : isKicked ? '(Espulso)' : ''}</div>
                    <div class="admin-user-email">${user.email}</div>
                </div>
            </div>
            <div class="admin-user-actions">
                <button class="admin-user-btn" onclick="banUserFromList('${user.email}')" ${isBanned ? 'disabled' : ''}>
                    <i class="fas fa-ban"></i> Banna
                </button>
                <button class="admin-user-btn kick-btn" onclick="kickUserFromList('${user.email}')" ${isKicked ? 'disabled' : ''}>
                    <i class="fas fa-user-times"></i> Espelli
                </button>
                <button class="admin-user-btn messages-btn" onclick="showUserMessages('${user.email}', '${user.nickname}')">
                    <i class="fas fa-comments"></i> Messaggi
                </button>
            </div>
        `;
        

        
        usersList.appendChild(userItem);
    });
    
    if (registeredUsers.length <= 1) {
        usersList.innerHTML = '<div class="no-messages">Nessun altro utente registrato</div>';
    }
}

function banUserFromList(email) {
    if (confirm(`Sei sicuro di voler bannare l'utente ${email}?`)) {
        let bannedUsers = JSON.parse(localStorage.getItem('bannedUsers') || '[]');
        
        if (!bannedUsers.includes(email)) {
            bannedUsers.push(email);
            localStorage.setItem('bannedUsers', JSON.stringify(bannedUsers));
            
            // Add system message
            const currentTime = new Date().toLocaleTimeString('it-IT', { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
            
            const systemMessage = {
                content: `L'utente ${email} è stato bannato dall'amministratore`,
                time: currentTime,
                sender: 'Sistema',
                type: 'system'
            };
            
            messages['Chat Globale'].push(systemMessage);
            saveGlobalMessages(messages['Chat Globale']);
            renderMessages('Chat Globale');
            
            updateUsersList();
            alert(`Utente ${email} bannato con successo!`);
        }
    }
}

function kickUserFromList(email) {
    if (confirm(`Sei sicuro di voler espellere l'utente ${email}?`)) {
        let kickedUsers = JSON.parse(localStorage.getItem('kickedUsers') || '[]');
        
        if (!kickedUsers.includes(email)) {
            kickedUsers.push(email);
            localStorage.setItem('kickedUsers', JSON.stringify(kickedUsers));
            
            // Add system message
            const currentTime = new Date().toLocaleTimeString('it-IT', { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
            
            const systemMessage = {
                content: `L'utente ${email} è stato espulso dall'amministratore`,
                time: currentTime,
                sender: 'Sistema',
                type: 'system'
            };
            
            messages['Chat Globale'].push(systemMessage);
            saveGlobalMessages(messages['Chat Globale']);
            renderMessages('Chat Globale');
            
            // Remove user from online users list
            const onlineUsers = JSON.parse(localStorage.getItem('onlineUsers') || '[]');
            const updatedOnlineUsers = onlineUsers.filter(userEmail => userEmail !== email);
            localStorage.setItem('onlineUsers', JSON.stringify(updatedOnlineUsers));
            
            updateUsersList();
            alert(`Utente ${email} espulso con successo!`);
        }
    }
}

function showUserMessages(userEmail, userName) {
    const modal = document.getElementById('userMessagesModal');
    const userNameSpan = document.getElementById('userMessagesUserName');
    const messagesList = document.getElementById('userMessagesList');
    
    userNameSpan.textContent = userName;
    
    // Get all messages from this user
    const allMessages = messages['Chat Globale'];
    const userMessages = allMessages.filter(msg => 
        msg.sender === userName && msg.type !== 'system'
    );
    
    messagesList.innerHTML = '';
    
    if (userMessages.length === 0) {
        messagesList.innerHTML = '<div class="no-messages">Nessun messaggio trovato per questo utente</div>';
    } else {
        userMessages.forEach((message, index) => {
            const messageItem = document.createElement('div');
            messageItem.className = 'user-message-item';
            
            messageItem.innerHTML = `
                <div class="user-message-content">
                    ${message.content}
                    <div class="user-message-time">${message.time}</div>
                </div>
                <button class="delete-user-message-btn" onclick="deleteUserMessage(${allMessages.indexOf(message)})">
                    <i class="fas fa-trash"></i>
                </button>
            `;
            
            messagesList.appendChild(messageItem);
        });
    }
    
    modal.style.display = 'block';
}

function closeUserMessages() {
    document.getElementById('userMessagesModal').style.display = 'none';
}

function deleteUserMessage(messageIndex) {
    if (confirm('Sei sicuro di voler cancellare questo messaggio?')) {
        messages['Chat Globale'].splice(messageIndex, 1);
        saveGlobalMessages(messages['Chat Globale']);
        renderMessages('Chat Globale');
        closeUserMessages();
    }
}

function clearAllMessages() {
    if (confirm('Sei sicuro di voler cancellare tutti i messaggi? Questa azione non può essere annullata.')) {
        // Keep only system welcome message
        messages['Chat Globale'] = [
            { content: 'Benvenuti nella chat globale!', time: '12:00', sender: 'Sistema', type: 'system' },
            { content: 'I messaggi sono stati cancellati dall\'amministratore', time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), sender: 'Sistema', type: 'system' }
        ];
        
        saveGlobalMessages(messages['Chat Globale']);
        renderMessages('Chat Globale');
        
        alert('Tutti i messaggi sono stati cancellati');
    }
}

function deleteMessage(messageIndex) {
    if (confirm('Sei sicuro di voler cancellare questo messaggio?')) {
        messages['Chat Globale'].splice(messageIndex, 1);
        saveGlobalMessages(messages['Chat Globale']);
        renderMessages('Chat Globale');
    }
}

// Check if user is kicked on page load
function checkUserStatus() {
    const userEmail = localStorage.getItem('userEmail');
    const kickedUsers = JSON.parse(localStorage.getItem('kickedUsers') || '[]');
    
    if (kickedUsers.includes(userEmail)) {
        alert('Sei stato espulso dalla chat dall\'amministratore');
        logout();
        return false;
    }
    
    return true;
}

// Close modals when clicking outside
window.onclick = function(event) {
    const userMessagesModal = document.getElementById('userMessagesModal');
    const adminToolsPanel = document.getElementById('adminToolsPanel');
    
    if (event.target === userMessagesModal) {
        closeUserMessages();
    }
    
    // Close admin tools panel when clicking outside
    if (event.target === adminToolsPanel) {
        closeAdminTools();
    }
}

// Gestione sidebar scorrevole per mobile
function initSidebarToggle() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    if (sidebarToggle && sidebar && sidebarOverlay) {
        // Toggle sidebar quando si clicca il pulsante
        sidebarToggle.addEventListener('click', function() {
            sidebar.classList.toggle('active');
            sidebarOverlay.classList.toggle('active');
        });
        
        // Chiudi sidebar quando si clicca sull'overlay
        sidebarOverlay.addEventListener('click', function() {
            sidebar.classList.remove('active');
            sidebarOverlay.classList.remove('active');
        });
        
        // Chiudi sidebar con tasto ESC
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && sidebar.classList.contains('active')) {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
            }
        });
    }
}

// Inizializza la sidebar toggle quando il DOM è caricato
document.addEventListener('DOMContentLoaded', function() {
    initSidebarToggle();
});

window.ChatApp = {
    switchChat,
    sendMessage,
    simulateOtherUserMessage,
    updateLoggedUsers,
    openAdminTools,
    closeAdminTools,
    updateUsersList,
    banUserFromList,
    kickUserFromList,
    showUserMessages,
    closeUserMessages,
    deleteUserMessage,
    clearAllMessages,
    deleteMessage,
    initSidebarToggle
};