document.addEventListener('DOMContentLoaded', async function() {
    const registerForm = document.getElementById('registerForm');
    const adminSection = document.getElementById('adminSection');
    const messageDiv = document.getElementById('message');
    const registerBtn = document.getElementById('registerBtn');
    const loadingSpinner = registerBtn.querySelector('.loading-spinner');
    const btnText = registerBtn.querySelector('.btn-text');
    
    // Aspetta che SupabaseChat sia inizializzato
    await waitForSupabaseChat();
    
    // Check if this is the first user registration
    await checkFirstUser();
    
    registerForm.addEventListener('submit', handleRegistration);
    
    // Variabili per la verifica email
    let isEmailVerified = false;
    
    async function checkFirstUser() {
        try {
            // Se Supabase non è configurato, mostra sempre l'opzione admin
            if (!window.supabaseChat?.isInitialized) {
                adminSection.style.display = 'block';
                showMessage('Modalità localStorage: puoi registrarti come amministratore', 'info');
                return;
            }
            
            // Controlla se ci sono già utenti registrati nel database
            const { data, error } = await window.supabaseChat.supabase
                .from('profiles')
                .select('id')
                .limit(1);
            
            if (error) {
                console.error('Errore controllo primo utente:', error);
                // In caso di errore, mostra comunque l'opzione admin
                adminSection.style.display = 'block';
                showMessage('Impossibile verificare utenti esistenti. Puoi registrarti come amministratore.', 'warning');
                return;
            }
            
            if (!data || data.length === 0) {
                // Questo è il primo utente, mostra opzione admin
                adminSection.style.display = 'block';
                showMessage('Primo utente: avrai automaticamente i privilegi di amministratore', 'info');
            }
        } catch (error) {
            console.error('Errore controllo primo utente:', error);
            // In caso di errore, mostra comunque l'opzione admin
            adminSection.style.display = 'block';
            showMessage('Errore di connessione. Puoi registrarti come amministratore.', 'warning');
        }
    }
    
    async function handleRegistration(e) {
        e.preventDefault();
        
        const formData = new FormData(registerForm);
        const email = formData.get('email');
        const nickname = formData.get('nickname');
        const firstName = formData.get('firstName') || '';
        const lastName = formData.get('lastName') || '';
        const password = formData.get('password');
        const isAdmin = formData.get('isAdmin') === 'on';
        
        // Validate form
        if (!validateForm(email, nickname, password)) {
            return;
        }
        
        // Check if user already exists
        if (await userExists(email, nickname)) {
            showMessage('Utente già esistente con questa email o nickname', 'error');
            return;
        }
        
        // Show loading state
        showLoading(true);
        
        try {
            // Se Supabase è configurato, usa Supabase Auth
            if (window.supabaseChat?.isInitialized) {
                const result = await window.supabaseChat.signUp(email, password, nickname, firstName, lastName);
                
                if (result.success) {
                    // Se è il primo utente, imposta come admin
                    if (adminSection.style.display === 'block' || isAdmin) {
                        await setUserAsAdmin(result.user.id);
                    }
                    
                    showMessage('Registrazione completata! Controlla la tua email per confermare l\'account.', 'success');
                    
                    // Reindirizza al login dopo 3 secondi
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 3000);
                } else {
                    showMessage(result.error || 'Errore durante la registrazione', 'error');
                }
            } else {
                // Fallback a localStorage se Supabase non è disponibile
                await registerWithLocalStorage(email, nickname, firstName, lastName, password, isAdmin);
            }
        } catch (error) {
            console.error('Errore registrazione:', error);
            showMessage('Errore durante la registrazione. Riprova.', 'error');
        } finally {
            showLoading(false);
        }
    }
    
    async function setUserAsAdmin(userId) {
        try {
            const { error } = await window.supabaseChat.supabase
                .from('profiles')
                .update({ is_admin: true })
                .eq('id', userId);
            
            if (error) {
                console.error('Errore impostazione admin:', error);
            } else {
                console.log('Utente impostato come admin');
            }
        } catch (error) {
            console.error('Errore impostazione admin:', error);
        }
    }
    
    async function userExists(email, nickname) {
        try {
            const { data, error } = await window.supabaseChat.supabase
                .from('profiles')
                .select('email, nickname')
                .or(`email.eq.${email},nickname.eq.${nickname}`);
            
            if (error) {
                console.error('Errore controllo utente esistente:', error);
                return false;
            }
            
            return data && data.length > 0;
        } catch (error) {
            console.error('Errore controllo utente esistente:', error);
            return false;
        }
    }
    
    // Aspetta che SupabaseChat sia disponibile (con fallback)
    async function waitForSupabaseChat() {
        let attempts = 0;
        while (!window.supabaseChat?.isInitialized && attempts < 10) {
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }
        
        if (!window.supabaseChat?.isInitialized) {
            console.warn('SupabaseChat non inizializzato, usando modalità localStorage');
            showMessage('Modalità offline: i dati saranno salvati localmente', 'warning');
        }
    }
    
    function validateForm(email, nickname, password) {
        if (!email || !nickname || !password) {
            showMessage('Tutti i campi obbligatori devono essere compilati', 'error');
            return false;
        }
        
        if (password.length < 6) {
            showMessage('La password deve essere di almeno 6 caratteri', 'error');
            return false;
        }
        
        const emailValidation = validateEmailAdvanced(email);
        if (!emailValidation.isValid) {
            showMessage(emailValidation.message, 'error');
            return false;
        }
        
        return true;
    }
    
    function validateEmailAdvanced(email) {
        // Controllo base: email deve contenere @
        if (!email.includes('@')) {
            return { isValid: false, message: 'L\'indirizzo email deve contenere il simbolo @' };
        }
        
        const parts = email.split('@');
        if (parts.length !== 2) {
            return { isValid: false, message: 'Formato email non valido' };
        }
        
        const [localPart, domainPart] = parts;
        
        // Controlli sulla parte locale
        if (!localPart || localPart.length === 0) {
            return { isValid: false, message: 'La parte prima di @ non può essere vuota' };
        }
        
        if (localPart.length > 64) {
            return { isValid: false, message: 'La parte prima di @ è troppo lunga (max 64 caratteri)' };
        }
        
        if (localPart.startsWith('.') || localPart.endsWith('.')) {
            return { isValid: false, message: 'L\'email non può iniziare o finire con un punto' };
        }
        
        if (localPart.includes('..')) {
            return { isValid: false, message: 'L\'email non può contenere punti consecutivi' };
        }
        
        // Controlli sul dominio
        if (!domainPart || domainPart.length === 0) {
            return { isValid: false, message: 'Il dominio email non può essere vuoto' };
        }
        
        // Regex più rigoroso per validazione email
        const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
        
        if (!emailRegex.test(email)) {
            return { isValid: false, message: 'Formato email non valido' };
        }
        
        // Lista di domini email validi e comuni
        const validDomains = [
            'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com',
            'icloud.com', 'me.com', 'mac.com', 'aol.com', 'protonmail.com',
            'tutanota.com', 'yandex.com', 'mail.ru', 'libero.it', 'virgilio.it',
            'tiscali.it', 'alice.it', 'tin.it', 'fastwebnet.it', 'email.it',
            'iol.it', 'kataweb.it', 'supereva.it', 'inwind.it', 'yahoo.it'
        ];
        
        const domain = domainPart.toLowerCase();
        if (!validDomains.includes(domain)) {
            return { 
                isValid: false, 
                message: `Dominio email non riconosciuto: ${domain}. Usa un provider email comune.` 
            };
        }
        
        return { isValid: true, message: 'Email valida' };
    }
    
    function showLoading(show) {
        if (show) {
            loadingSpinner.style.display = 'inline-block';
            btnText.textContent = 'Registrazione in corso...';
            registerBtn.disabled = true;
        } else {
            loadingSpinner.style.display = 'none';
            btnText.textContent = 'Registrati';
            registerBtn.disabled = false;
        }
    }
    
    function showMessage(message, type) {
        messageDiv.textContent = message;
        messageDiv.className = `message ${type}`;
        messageDiv.style.display = 'block';
        
        // Auto-hide success messages
        if (type === 'success') {
            setTimeout(() => {
                messageDiv.style.display = 'none';
            }, 5000);
        }
    }
    
    // Add input validation feedback
    const inputs = registerForm.querySelectorAll('input[required]');
    inputs.forEach(input => {
        input.addEventListener('blur', function() {
            if (this.value.trim() === '') {
                this.style.borderColor = '#e74c3c';
            } else {
                this.style.borderColor = '#27ae60';
            }
        });
        
        input.addEventListener('input', function() {
            if (this.style.borderColor === 'rgb(231, 76, 60)') {
                this.style.borderColor = '';
            }
        });
    });
    
    // Password strength indicator
    const passwordInput = document.getElementById('password');
    const strengthIndicator = document.createElement('div');
    strengthIndicator.style.cssText = `
        margin-top: 5px;
        font-size: 12px;
        transition: all 0.3s ease;
    `;
    passwordInput.parentNode.appendChild(strengthIndicator);
    
    passwordInput.addEventListener('input', function() {
        const password = this.value;
        let strength = 0;
        let feedback = [];
        
        if (password.length >= 6) strength++;
        else feedback.push('almeno 6 caratteri');
        
        if (/[A-Z]/.test(password)) strength++;
        else feedback.push('una maiuscola');
        
        if (/[0-9]/.test(password)) strength++;
        else feedback.push('un numero');
        
        if (/[^A-Za-z0-9]/.test(password)) strength++;
        else feedback.push('un carattere speciale');
        
        const colors = ['#e74c3c', '#f39c12', '#f1c40f', '#27ae60'];
        const labels = ['Debole', 'Sufficiente', 'Buona', 'Forte'];
        
        if (password.length === 0) {
            strengthIndicator.textContent = '';
            return;
        }
        
        strengthIndicator.style.color = colors[strength - 1] || colors[0];
        strengthIndicator.textContent = `Password ${labels[strength - 1] || labels[0]}`;
        
        if (feedback.length > 0 && strength < 3) {
            strengthIndicator.textContent += ` (aggiungi: ${feedback.join(', ')})`;
        }
    });
    
    // Funzione di fallback per localStorage
    async function registerWithLocalStorage(email, nickname, firstName, lastName, password, isAdmin) {
        try {
            // Controlla se l'utente esiste già
            const existingUsers = JSON.parse(localStorage.getItem('chatUsers') || '[]');
            const userExists = existingUsers.some(user => 
                user.email === email || user.nickname === nickname
            );
            
            if (userExists) {
                showMessage('Utente già esistente con questa email o nickname', 'error');
                return;
            }
            
            // Crea nuovo utente
            const newUser = {
                id: Date.now().toString(),
                email,
                nickname,
                firstName,
                lastName,
                password, // In produzione, questo dovrebbe essere hashato
                isAdmin: isAdmin || existingUsers.length === 0, // Primo utente è sempre admin
                createdAt: new Date().toISOString()
            };
            
            existingUsers.push(newUser);
            localStorage.setItem('chatUsers', JSON.stringify(existingUsers));
            
            showMessage('Registrazione completata con localStorage!', 'success');
            
            // Reindirizza al login dopo 2 secondi
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        } catch (error) {
            console.error('Errore registrazione localStorage:', error);
            showMessage('Errore durante la registrazione locale', 'error');
        }
    }
    
    // Auto-focus first input
    setTimeout(() => {
        document.getElementById('email').focus();
    }, 500);
});