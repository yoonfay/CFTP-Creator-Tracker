// Authentication utilities and session management

class AuthService {
    constructor() {
        this.isAuthenticated = false;
        this.currentUser = null;
        this.init();
    }

    // Initialize authentication state
    init() {
        this.checkSession();
    }

    // Check if user has a valid session
    checkSession() {
        const token = this.getToken();
        const user = this.getUser();

        if (token && user) {
            this.isAuthenticated = true;
            this.currentUser = user;
            return true;
        }

        this.isAuthenticated = false;
        this.currentUser = null;
        return false;
    }

    // Validate credentials
    validateCredentials(username, password) {
        return username === CONFIG.AUTH.USERNAME && password === CONFIG.AUTH.PASSWORD;
    }

    // Login user
    login(username, password) {
        if (this.validateCredentials(username, password)) {
            const user = {
                username: username,
                loginTime: new Date().toISOString()
            };

            // Create a session token (simple implementation)
            const token = this.generateToken(username);

            // Store in sessionStorage
            this.setToken(token);
            this.setUser(user);

            this.isAuthenticated = true;
            this.currentUser = user;

            return { success: true, user };
        }

        return { success: false, error: 'Invalid username or password' };
    }

    // Logout user
    logout() {
        sessionStorage.removeItem(CONFIG.SESSION.TOKEN_KEY);
        sessionStorage.removeItem(CONFIG.SESSION.USER_KEY);
        this.isAuthenticated = false;
        this.currentUser = null;
    }

    // Generate a simple token (in production, this should be done by backend)
    generateToken(username) {
        const timestamp = new Date().getTime();
        const randomString = Math.random().toString(36).substring(2, 15);
        return btoa(`${username}:${timestamp}:${randomString}`);
    }

    // Token management
    getToken() {
        return sessionStorage.getItem(CONFIG.SESSION.TOKEN_KEY);
    }

    setToken(token) {
        sessionStorage.setItem(CONFIG.SESSION.TOKEN_KEY, token);
    }

    // User management
    getUser() {
        const userStr = sessionStorage.getItem(CONFIG.SESSION.USER_KEY);
        return userStr ? JSON.parse(userStr) : null;
    }

    setUser(user) {
        sessionStorage.setItem(CONFIG.SESSION.USER_KEY, JSON.stringify(user));
    }

    // Check authentication and redirect if needed
    requireAuth() {
        if (!this.checkSession()) {
            // Redirect to login page
            const currentPath = window.location.pathname;
            if (!currentPath.includes('index.html') && !currentPath.endsWith('/')) {
                window.location.href = '../index.html';
            } else if (currentPath === '/') {
                window.location.href = 'index.html';
            }
            return false;
        }
        return true;
    }

    // Check if user is on login page when already authenticated
    checkIfAlreadyAuthenticated() {
        if (this.checkSession()) {
            const currentPath = window.location.pathname;
            if (currentPath.includes('index.html') || currentPath.endsWith('/') || currentPath === '') {
                window.location.href = 'pages/dashboard.html';
                return true;
            }
        }
        return false;
    }
}

// Create a global instance
const authService = new AuthService();

