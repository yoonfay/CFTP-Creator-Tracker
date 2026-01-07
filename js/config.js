// Configuration file for application settings
// Note: Prometric API credentials are now stored in .env file on the server
// Frontend no longer needs to know API credentials (more secure!)

const CONFIG = {
    // Authentication credentials for the login page
    AUTH: {
        USERNAME: 'admin',
        PASSWORD: 'admin123'
    },

    // Prometric API configuration
    API: {
        // Use proxy server - it handles all Prometric credentials from .env file
        // The proxy server reads credentials from .env and makes API calls on behalf of frontend
        TOKEN_ENDPOINT: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
            ? `${window.location.protocol}//${window.location.host}/api/token`
            : '/api/token' // In production, still use proxy endpoint
    },

    // Session configuration
    SESSION: {
        TOKEN_KEY: 'auth_token',
        USER_KEY: 'current_user',
        TIMEOUT: 3600000 // 1 hour in milliseconds
    }
};

// Freeze the config object to prevent modifications
Object.freeze(CONFIG);
