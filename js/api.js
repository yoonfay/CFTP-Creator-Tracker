// API service for Prometric integration

class PrometricAPIService {
    constructor() {
        this.tokenEndpoint = CONFIG.API.TOKEN_ENDPOINT;
        this.accessToken = null;
        this.tokenExpiry = null;
    }

    // Get OAuth2 token from Prometric
    async getAccessToken() {
        try {
            // When using proxy server, it handles credentials from .env file
            // So we just send an empty POST request
            const requestBody = new URLSearchParams();

            const response = await fetch(this.tokenEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: requestBody.toString()
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Failed to get token: ${response.status} ${response.statusText}. ${errorText}`);
            }

            const data = await response.json();

            // Store token and expiry
            this.accessToken = data.access_token;
            this.tokenExpiry = new Date().getTime() + (data.expires_in * 1000);

            return {
                success: true,
                token: data.access_token,
                expiresIn: data.expires_in,
                tokenType: data.token_type,
                rawResponse: data
            };
        } catch (error) {
            console.error('Error fetching access token:', error);
            return {
                success: false,
                error: error.message,
                details: error
            };
        }
    }

    // Check if token is still valid
    isTokenValid() {
        if (!this.accessToken || !this.tokenExpiry) {
            return false;
        }

        // Check if token is expired (with 5 minute buffer)
        const now = new Date().getTime();
        return now < (this.tokenExpiry - 300000);
    }

    // Get valid token (refresh if needed)
    async getValidToken() {
        if (this.isTokenValid()) {
            return {
                success: true,
                token: this.accessToken
            };
        }

        // Token expired or doesn't exist, get new one
        return await this.getAccessToken();
    }

    // Make authenticated API call
    async makeAuthenticatedRequest(url, options = {}) {
        const tokenResult = await this.getValidToken();

        if (!tokenResult.success) {
            return tokenResult;
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    ...options.headers,
                    'Authorization': `Bearer ${tokenResult.token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`API request failed: ${response.status} ${response.statusText}. ${errorText}`);
            }

            const data = await response.json();
            return {
                success: true,
                data
            };
        } catch (error) {
            console.error('Error making authenticated request:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Test API connection
    async testConnection() {
        const result = await this.getAccessToken();
        return result;
    }
}

// Create a global instance
const prometricAPI = new PrometricAPIService();

