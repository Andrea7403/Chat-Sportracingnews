document.addEventListener('DOMContentLoaded', async function() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const loginButton = document.querySelector('.login-button');
    
    // Aspetta che SupabaseChat sia inizializzato
    await waitForSupabaseChat();
    
    // Check if user is already logged in
    if (window.supabaseChat?.isInitialized) {
        const { data: { session } } = await window.supabaseChat.supabase.auth.getSession();
        if (session) {
            window.location.href = 'index.html';
            return;
        }
    } else {
        // Controlla localStorage per utenti offline
        if (localStorage.getItem('userLoggedIn') === 'true') {
            window.location.href = 'index.html';
            return;
        }
    }
    
    // Handle form submission
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();
        
        // Basic validation
        if (!email || !password) {
            showError('Per favore inserisci email e password');
            return;
        }
        
        if (!isValidEmail(email)) {
            showError('Per favore inserisci un\'email valida');
            return;
        }
        
        // Show loading state
        showLoading();
        
        try {
            if (window.supabaseChat?.isInitialized) {
                // Tenta il login con Supabase
                const result = await window.supabaseChat.signIn(email, password);
                
                if (result.success) {
                    // Ottieni il profilo utente
                    const profile = await window.supabaseChat.getCurrentProfile();
                    
                    if (profile) {
                        // Mantieni compatibilità con localStorage per il codice esistente
                        localStorage.setItem('userLoggedIn', 'true');
                        localStorage.setItem('userEmail', profile.email);
                        localStorage.setItem('userName', profile.nickname || profile.email.split('@')[0]);
                        localStorage.setItem('userFirstName', profile.first_name || '');
                        localStorage.setItem('userLastName', profile.last_name || '');
                        localStorage.setItem('userIsAdmin', profile.is_admin.toString());
                        
                        // Aggiorna presenza online
                        await window.supabaseChat.updateUserPresence('online');
                        
                        // Show success and redirect
                        showSuccess();
                        
                        setTimeout(() => {
                            window.location.href = 'index.html';
                        }, 1000);
                    } else {
                        throw new Error('Impossibile recuperare il profilo utente');
                    }
                } else {
                    hideLoading();
                    showError(result.error || 'Email o password non corretti');
                }
            } else {
                // Fallback a localStorage
                const loginResult = await loginWithLocalStorage(email, password);
                if (loginResult.success) {
                    showSuccess();
                    setTimeout(() => {
                        window.location.href = 'index.html';
                    }, 1000);
                } else {
                    hideLoading();
                    showError(loginResult.error);
                }
            }
        } catch (error) {
            hideLoading();
            console.error('Errore login:', error);
            showError('Errore durante il login. Riprova.');
        }
    });
    
    // Aspetta che SupabaseChat sia disponibile (con fallback)
    async function waitForSupabaseChat() {
        let attempts = 0;
        while (!window.supabaseChat?.isInitialized && attempts < 10) {
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }
        
        if (!window.supabaseChat?.isInitialized) {
            console.warn('SupabaseChat non inizializzato, usando modalità localStorage');
            showInfo('Modalità offline: accesso con dati locali');
        }
    }
    
    // Login con localStorage
    async function loginWithLocalStorage(email, password) {
        try {
            const existingUsers = JSON.parse(localStorage.getItem('chatUsers') || '[]');
            const user = existingUsers.find(u => u.email === email && u.password === password);
            
            if (!user) {
                return { success: false, error: 'Email o password non corretti' };
            }
            
            // Imposta i dati dell'utente in localStorage
            localStorage.setItem('userLoggedIn', 'true');
            localStorage.setItem('userEmail', user.email);
            localStorage.setItem('userName', user.nickname);
            localStorage.setItem('userFirstName', user.firstName || '');
            localStorage.setItem('userLastName', user.lastName || '');
            localStorage.setItem('userIsAdmin', user.isAdmin.toString());
            
            return { success: true };
        } catch (error) {
            console.error('Errore login localStorage:', error);
            return { success: false, error: 'Errore durante il login locale' };
        }
    }
     
    // Email validation
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
    
    // Show loading state
    function showLoading() {
        loginButton.classList.add('loading');
        loginButton.textContent = 'Accesso in corso...';
        loginButton.disabled = true;
    }
    
    // Hide loading state
    function hideLoading() {
        loginButton.classList.remove('loading');
        loginButton.textContent = 'Accedi';
        loginButton.disabled = false;
    }
    
    // Show success state
    function showSuccess() {
        loginButton.classList.remove('loading');
        loginButton.classList.add('success');
        loginButton.textContent = 'Accesso riuscito!';
        loginButton.style.background = 'linear-gradient(135deg, #27ae60 0%, #2ecc71 100%)';
    }
    
    // Show error message
    function showError(message) {
        showMessage(message, 'error');
    }
    
    // Show info message
    function showInfo(message) {
        showMessage(message, 'info');
    }
    
    // Generic message function
    function showMessage(message, type) {
        // Remove existing messages
        const existingMessage = document.querySelector('.message');
        if (existingMessage) {
            existingMessage.remove();
        }
        
        // Create message element
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        messageDiv.textContent = message;
        
        let color, background, border;
        switch(type) {
            case 'error':
                color = '#e74c3c';
                background = 'rgba(231, 76, 60, 0.1)';
                border = '1px solid rgba(231, 76, 60, 0.3)';
                break;
            case 'info':
                color = '#3498db';
                background = 'rgba(52, 152, 219, 0.1)';
                border = '1px solid rgba(52, 152, 219, 0.3)';
                break;
            default:
                color = '#2c3e50';
                background = 'rgba(44, 62, 80, 0.1)';
                border = '1px solid rgba(44, 62, 80, 0.3)';
        }
        
        messageDiv.style.cssText = `
            color: ${color};
            background: ${background};
            border: ${border};
            border-radius: 15px;
            padding: 10px 15px;
            margin-top: 15px;
            font-size: 14px;
            text-align: center;
            animation: ${type === 'error' ? 'shake 0.5s ease-in-out' : 'fadeIn 0.3s ease-in-out'};
        `;
        
        // Add animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                25% { transform: translateX(-5px); }
                75% { transform: translateX(5px); }
            }
            @keyframes fadeIn {
                0% { opacity: 0; transform: translateY(-10px); }
                100% { opacity: 1; transform: translateY(0); }
            }
        `;
        document.head.appendChild(style);
        
        // Insert message
        loginForm.appendChild(messageDiv);
        
        // Remove message after 5 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }
    
    // Add input focus effects
    [emailInput, passwordInput].forEach(input => {
        input.addEventListener('focus', function() {
            this.parentElement.style.transform = 'scale(1.02)';
            this.parentElement.style.boxShadow = '0 8px 25px rgba(74, 144, 226, 0.3)';
        });
        
        input.addEventListener('blur', function() {
            this.parentElement.style.transform = 'scale(1)';
            this.parentElement.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.1)';
        });
    });
    
    // Add enter key support
    [emailInput, passwordInput].forEach(input => {
        input.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                loginForm.dispatchEvent(new Event('submit'));
            }
        });
    });
    
    // Add password visibility toggle
    const togglePassword = document.createElement('button');
    togglePassword.type = 'button';
    togglePassword.innerHTML = '👁️';
    togglePassword.style.cssText = `
        position: absolute;
        right: 15px;
        top: 50%;
        transform: translateY(-50%);
        background: none;
        border: none;
        cursor: pointer;
        font-size: 18px;
        opacity: 0.6;
        transition: opacity 0.3s ease;
    `;
    
    togglePassword.addEventListener('click', function() {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.innerHTML = type === 'password' ? '👁️' : '🙈';
    });
    
    togglePassword.addEventListener('mouseenter', function() {
        this.style.opacity = '1';
    });
    
    togglePassword.addEventListener('mouseleave', function() {
        this.style.opacity = '0.6';
    });
    
    // Add toggle to password field container
    const passwordContainer = passwordInput.parentElement;
    passwordContainer.style.position = 'relative';
    passwordContainer.appendChild(togglePassword);
    
    // Auto-focus email field
    setTimeout(() => {
        emailInput.focus();
    }, 500);
});