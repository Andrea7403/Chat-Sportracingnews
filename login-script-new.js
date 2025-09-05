document.addEventListener('DOMContentLoaded', async function() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const loginButton = document.querySelector('.login-button');
    
    // Aspetta che SupabaseChat sia inizializzato
    await waitForSupabaseChat();
    
    // Check if user is already logged in
    const { data: { session } } = await window.supabaseChat.supabase.auth.getSession();
    if (session) {
        window.location.href = 'index.html';
        return;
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
        } catch (error) {
            hideLoading();
            console.error('Errore login:', error);
            showError('Errore durante il login. Riprova.');
        }
    });
    
    // Aspetta che SupabaseChat sia disponibile
    async function waitForSupabaseChat() {
        let attempts = 0;
        while (!window.supabaseChat?.isInitialized && attempts < 20) {
            await new Promise(resolve => setTimeout(resolve, 500));
            attempts++;
        }
        
        if (!window.supabaseChat?.isInitialized) {
            showError('Errore di connessione. Ricarica la pagina.');
            throw new Error('SupabaseChat non inizializzato');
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
        // Remove existing error messages
        const existingError = document.querySelector('.error-message');
        if (existingError) {
            existingError.remove();
        }
        
        // Create error message element
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;
        errorDiv.style.cssText = `
            color: #e74c3c;
            background: rgba(231, 76, 60, 0.1);
            border: 1px solid rgba(231, 76, 60, 0.3);
            border-radius: 15px;
            padding: 10px 15px;
            margin-top: 15px;
            font-size: 14px;
            text-align: center;
            animation: shake 0.5s ease-in-out;
        `;
        
        // Add shake animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                25% { transform: translateX(-5px); }
                75% { transform: translateX(5px); }
            }
        `;
        document.head.appendChild(style);
        
        // Insert error message
        loginForm.appendChild(errorDiv);
        
        // Remove error message after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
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