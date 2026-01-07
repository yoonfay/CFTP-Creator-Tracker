// Login page functionality

document.addEventListener('DOMContentLoaded', () => {
    // Check if user is already authenticated
    if (authService.checkIfAlreadyAuthenticated()) {
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const errorMessage = document.getElementById('errorMessage');
    const loginButton = document.getElementById('loginButton');
    const loader = loginButton.querySelector('.loader');
    const btnText = loginButton.querySelector('.btn-text');
    const passwordToggle = document.getElementById('passwordToggle');

    // Password toggle functionality
    const handlePasswordToggle = () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;

        const eyeIcon = passwordToggle.querySelector('.eye-icon');
        const eyeOffIcon = passwordToggle.querySelector('.eye-off-icon');

        eyeIcon.classList.toggle('hidden');
        eyeOffIcon.classList.toggle('hidden');
    };

    if (passwordToggle) {
        passwordToggle.addEventListener('click', handlePasswordToggle);
    }

    // Handle form submission
    const handleSubmit = async (event) => {
        event.preventDefault();

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        // Clear previous error
        errorMessage.classList.add('hidden');

        // Validate inputs
        if (!username || !password) {
            showError('Please enter both username and password');
            return;
        }

        // Show loading state
        setLoadingState(true);

        // Simulate a small delay for better UX
        await new Promise(resolve => setTimeout(resolve, 500));

        // Attempt login
        const result = authService.login(username, password);

        if (result.success) {
            // Login successful, redirect to dashboard using absolute path
            window.location.href = '/pages/dashboard.html';
        } else {
            // Login failed
            showError(result.error);
            setLoadingState(false);
        }
    };

    // Show error message
    const showError = (message) => {
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');

        // Shake animation
        errorMessage.style.animation = 'none';
        setTimeout(() => {
            errorMessage.style.animation = 'shake 0.5s ease';
        }, 10);
    };

    // Set loading state
    const setLoadingState = (isLoading) => {
        if (isLoading) {
            loginButton.disabled = true;
            loader.classList.remove('hidden');
            btnText.textContent = 'Logging in...';
        } else {
            loginButton.disabled = false;
            loader.classList.add('hidden');
            btnText.textContent = 'Login';
        }
    };

    // Add shake animation to CSS
    if (!document.querySelector('#shakeAnimation')) {
        const style = document.createElement('style');
        style.id = 'shakeAnimation';
        style.textContent = `
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
                20%, 40%, 60%, 80% { transform: translateX(5px); }
            }
        `;
        document.head.appendChild(style);
    }

    // Attach event listener
    loginForm.addEventListener('submit', handleSubmit);

    // Handle Enter key on inputs
    const handleKeyDown = (event) => {
        if (event.key === 'Enter') {
            handleSubmit(event);
        }
    };

    usernameInput.addEventListener('keydown', handleKeyDown);
    passwordInput.addEventListener('keydown', handleKeyDown);

    // Focus on username input on page load
    usernameInput.focus();
});

