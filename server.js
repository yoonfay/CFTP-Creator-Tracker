// Simple Node.js proxy server to bypass CORS
require('dotenv').config(); // Load .env file

const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Load Prometric credentials from .env file
const PROMETRIC_CONFIG = {
    CLIENT_ID: process.env.PROMETRIC_CLIENT_ID,
    CLIENT_SECRET: process.env.PROMETRIC_CLIENT_SECRET,
    RESOURCE: process.env.PROMETRIC_RESOURCE,
    USERNAME: process.env.PROMETRIC_USERNAME,
    PASSWORD: process.env.PROMETRIC_PASSWORD
};

// Load GEE API credentials from .env file
const GEE_CONFIG = {
    SYSTEM_ID: process.env.GEE_SYSTEM_ID || 'GFI',
    PASSWORD: process.env.GEE_API_PASSWORD
};

// Load n8n webhook configuration from .env file
// Use production URL for proper workflow execution
const N8N_CONFIG = {
    WEBHOOK_URL: process.env.N8N_WEBHOOK_URL  // Production webhook - waits for workflow completion
};

// Verify credentials are loaded
console.log('📋 Loading credentials from .env file...');
if (!PROMETRIC_CONFIG.CLIENT_ID || !PROMETRIC_CONFIG.CLIENT_SECRET) {
    console.error('❌ ERROR: Missing Prometric API credentials in .env file!');
    console.error('   Please make sure your .env file has:');
    console.error('   - PROMETRIC_CLIENT_ID');
    console.error('   - PROMETRIC_CLIENT_SECRET');
    console.error('   - PROMETRIC_RESOURCE');
    console.error('   - PROMETRIC_USERNAME');
    console.error('   - PROMETRIC_PASSWORD');
} else {
    console.log('✅ Prometric API credentials loaded');
    console.log('   Client ID:', PROMETRIC_CONFIG.CLIENT_ID);
    console.log('   Username:', PROMETRIC_CONFIG.USERNAME);
}

if (!GEE_CONFIG.PASSWORD) {
    console.warn('⚠️  WARNING: GEE API password not found in .env file');
    console.warn('   Add GEE_API_PASSWORD to .env file if you plan to use GEE API');
} else {
    console.log('✅ GEE API credentials loaded');
    console.log('   System ID:', GEE_CONFIG.SYSTEM_ID);
}

if (!N8N_CONFIG.WEBHOOK_URL) {
    console.warn('⚠️  WARNING: n8n webhook URL not found in .env file');
    console.warn('   Add N8N_WEBHOOK_URL and N8N_WEBHOOK_URL_TEST to .env file if you plan to use n8n webhook integration');
} else {
    const webhookType = NODE_ENV === 'production' ? 'PRODUCTION' : 'TEST';
    console.log(`✅ n8n webhook configuration loaded (${webhookType} URL)`);
    console.log('   Webhook URL:', N8N_CONFIG.WEBHOOK_URL.replace(/\/[^\/]*$/, '/***'));
}

// CORS configuration - restrict to specific origins in production
// For Vercel, we need to allow the Vercel domain
const getAllowedOrigins = () => {
    if (NODE_ENV === 'production') {
        const allowed = process.env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()).filter(o => o) || [];
        // Add Vercel domain patterns if deploying to Vercel
        const vercelUrl = process.env.VERCEL_URL;
        if (vercelUrl) {
            allowed.push(`https://${vercelUrl}`);
        }
        // Add Vercel preview and production URLs
        if (process.env.VERCEL) {
            // Allow any vercel.app subdomain
            return (origin, callback) => {
                if (!origin) return callback(null, true);
                if (allowed.includes(origin) || origin.match(/^https:\/\/.*\.vercel\.app$/)) {
                    callback(null, true);
                } else {
                    callback(new Error('Not allowed by CORS'));
                }
            };
        }
        return allowed.length > 0 ? allowed : '*';
    }
    return '*'; // Allow all origins in development
};

const corsOptions = {
    origin: getAllowedOrigins(),
    credentials: true,
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Security headers
app.use((req, res, next) => {
    if (NODE_ENV === 'production') {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('X-XSS-Protection', '1; mode=block');
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware (for debugging)
app.use((req, res, next) => {
    console.log(`📥 ${req.method} ${req.path} - ${new Date().toISOString()}`);
    next();
});

// Serve static files from the current directory
// This serves CSS, JS, images, and other static assets
const path = require('path');
const fs = require('fs');

// Determine the correct static file path
// In Vercel: process.cwd() and __dirname both point to /var/task (project root)
// In local: __dirname points to project root
let staticPath = null;

// Debug: Log paths for troubleshooting
console.log('📁 process.cwd():', process.cwd());
console.log('📁 __dirname:', __dirname);

// Try different paths and find the one that has both css and js directories
const pathsToTry = [
    process.cwd(),           // Vercel: /var/task
    __dirname,               // Local: project root, Vercel: /var/task
    path.join(__dirname, '..'), // In case server.js is in a subdirectory
];

for (const testPath of pathsToTry) {
    const cssPath = path.join(testPath, 'css');
    const jsPath = path.join(testPath, 'js');
    const indexPath = path.join(testPath, 'index.html');
    
    const cssExists = fs.existsSync(cssPath);
    const jsExists = fs.existsSync(jsPath);
    const indexExists = fs.existsSync(indexPath);
    
    console.log(`📁 Testing path: ${testPath}`);
    console.log(`   CSS exists: ${cssExists}, JS exists: ${jsExists}, index.html exists: ${indexExists}`);
    
    // If we find a path with both css and js directories, use it
    if (cssExists && jsExists && indexExists) {
        staticPath = testPath;
        console.log(`✅ Found valid static path: ${staticPath}`);
        break;
    }
}

// If we still don't have a path, use process.cwd() as fallback
if (!staticPath) {
    staticPath = process.cwd();
    console.log(`⚠️  Using fallback path: ${staticPath}`);
}

console.log('📁 Final static file path:', staticPath);

// Store staticPath in app.locals for use in 404 handler
app.locals.staticPath = staticPath;

// Explicit handlers for CSS and JS files BEFORE static middleware
// This ensures they're always served with correct MIME types
app.get(/^\/(css|js)\/.+\.(css|js)$/, (req, res, next) => {
    const filePath = req.path;
    const currentStaticPath = req.app.locals.staticPath || staticPath;
    const fullPath = path.join(currentStaticPath, filePath);
    
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📄 STATIC FILE REQUEST');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`   Request path: ${filePath}`);
    console.log(`   Static path from app.locals: ${req.app.locals.staticPath}`);
    console.log(`   Static path variable: ${staticPath}`);
    console.log(`   Using static path: ${currentStaticPath}`);
    console.log(`   Full file path: ${fullPath}`);
    console.log(`   File exists: ${fs.existsSync(fullPath)}`);
    console.log(`   process.cwd(): ${process.cwd()}`);
    console.log(`   __dirname: ${__dirname}`);
    
    // List directory contents to debug
    try {
        const cwdContents = fs.readdirSync(process.cwd()).slice(0, 10);
        console.log(`   process.cwd() contents (first 10): ${cwdContents.join(', ')}`);
    } catch (e) {
        console.log(`   Could not read process.cwd(): ${e.message}`);
    }
    
    try {
        const dirnameContents = fs.readdirSync(__dirname).slice(0, 10);
        console.log(`   __dirname contents (first 10): ${dirnameContents.join(', ')}`);
    } catch (e) {
        console.log(`   Could not read __dirname: ${e.message}`);
    }
    
    // Try alternative paths if file doesn't exist
    if (!fs.existsSync(fullPath)) {
        console.log('   ⚠️  File not found at calculated path, trying alternatives...');
        const alternatives = [
            path.join(process.cwd(), filePath),
            path.join(__dirname, filePath),
            path.join(__dirname, '..', filePath),
            path.join(process.cwd(), '..', filePath)
        ];
        
        for (const altPath of alternatives) {
            console.log(`   Testing: ${altPath} - exists: ${fs.existsSync(altPath)}`);
            if (fs.existsSync(altPath)) {
                console.log(`   ✅ Found file at: ${altPath}`);
                const mimeType = filePath.endsWith('.css') 
                    ? 'text/css; charset=utf-8' 
                    : 'application/javascript; charset=utf-8';
                res.setHeader('Content-Type', mimeType);
                return res.sendFile(altPath, (err) => {
                    if (err) {
                        console.error(`   ❌ Error sending file: ${err.message}`);
                        next();
                    } else {
                        console.log(`   ✅ File sent successfully`);
                    }
                });
            }
        }
        console.error(`   ❌ File not found in any location`);
        // Return 404 instead of falling through to 404 handler that serves HTML
        return res.status(404).send('File not found');
    }
    
    // File exists, serve it
    const mimeType = filePath.endsWith('.css') 
        ? 'text/css; charset=utf-8' 
        : 'application/javascript; charset=utf-8';
    
    console.log(`   Setting MIME type: ${mimeType}`);
    res.setHeader('Content-Type', mimeType);
    
    res.sendFile(fullPath, (err) => {
        if (err) {
            console.error(`   ❌ Error serving file: ${err.message}`);
            console.error(`   Error stack: ${err.stack}`);
            next();
        } else {
            console.log(`   ✅ File served successfully`);
        }
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    });
});

// Serve static files with explicit MIME type handling
app.use(express.static(staticPath, {
    index: false, // Don't auto-serve index.html, we'll handle it explicitly
    setHeaders: (res, filePath) => {
        // Ensure correct MIME types for static files
        if (filePath.endsWith('.css')) {
            res.setHeader('Content-Type', 'text/css; charset=utf-8');
        } else if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        }
    }
}));

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        environment: NODE_ENV,
        uptime: process.uptime(),
        platform: process.platform,
        nodeVersion: process.version
    });
});

// Root route - serve index.html
app.get('/', (req, res) => {
    console.log('📄 Serving index.html for root route');
    const path = require('path');
    const fs = require('fs');
    
    // Get static path from app.locals or calculate it
    let staticPath = req.app.locals.staticPath;
    if (!staticPath) {
        // Fallback: try process.cwd() first, then __dirname, then parent
        staticPath = process.cwd();
        const testPath = path.join(staticPath, 'index.html');
        if (!fs.existsSync(testPath)) {
            staticPath = __dirname;
            const testPath2 = path.join(staticPath, 'index.html');
            if (!fs.existsSync(testPath2)) {
                staticPath = path.join(__dirname, '..');
            }
        }
    }
    
    const indexPath = path.join(staticPath, 'index.html');
    console.log('   Using staticPath:', staticPath);
    console.log('   indexPath:', indexPath);
    console.log('   File exists:', fs.existsSync(indexPath));
    
    res.sendFile(indexPath, (err) => {
        if (err) {
            console.error('❌ Error serving index.html:', err);
            console.error('   Attempted path:', indexPath);
            console.error('   __dirname:', __dirname);
            console.error('   process.cwd():', process.cwd());
            console.error('   staticPath:', staticPath);
            res.status(500).send('Error loading page');
        }
    });
});

// Dashboard route - serve dashboard.html explicitly
app.get('/pages/dashboard.html', (req, res) => {
    console.log('📄 Serving dashboard.html');
    const path = require('path');
    const fs = require('fs');
    
    // Get static path from app.locals or calculate it
    let staticPath = req.app.locals.staticPath;
    if (!staticPath) {
        // Fallback: try process.cwd() first, then __dirname, then parent
        staticPath = process.cwd();
        const testPath = path.join(staticPath, 'pages', 'dashboard.html');
        if (!fs.existsSync(testPath)) {
            staticPath = __dirname;
            const testPath2 = path.join(staticPath, 'pages', 'dashboard.html');
            if (!fs.existsSync(testPath2)) {
                staticPath = path.join(__dirname, '..');
            }
        }
    }
    
    const dashboardPath = path.join(staticPath, 'pages', 'dashboard.html');
    console.log('   Using staticPath:', staticPath);
    console.log('   dashboardPath:', dashboardPath);
    console.log('   File exists:', fs.existsSync(dashboardPath));
    
    res.sendFile(dashboardPath, (err) => {
        if (err) {
            console.error('❌ Error serving dashboard.html:', err);
            console.error('   Attempted path:', dashboardPath);
            console.error('   __dirname:', __dirname);
            console.error('   process.cwd():', process.cwd());
            console.error('   staticPath:', staticPath);
            res.status(404).send('Dashboard page not found');
        }
    });
});

// Proxy endpoint for Prometric API
app.post('/api/token', async (req, res) => {
    try {
        console.log('🔄 Proxying token request to Prometric API...');
        console.log('📤 Using credentials from .env file');

        // Create the form data using credentials from .env (NOT from request body)
        // This is more secure - frontend doesn't need to know credentials
        const formData = new URLSearchParams();
        formData.append('client_id', PROMETRIC_CONFIG.CLIENT_ID);
        formData.append('client_secret', PROMETRIC_CONFIG.CLIENT_SECRET);
        formData.append('grant_type', 'password');
        formData.append('resource', PROMETRIC_CONFIG.RESOURCE);
        formData.append('username', PROMETRIC_CONFIG.USERNAME);
        formData.append('password', PROMETRIC_CONFIG.PASSWORD);

        console.log('📤 Sending to Prometric:');
        console.log('   client_id:', PROMETRIC_CONFIG.CLIENT_ID);
        console.log('   grant_type: password');
        console.log('   resource:', PROMETRIC_CONFIG.RESOURCE);
        console.log('   username:', PROMETRIC_CONFIG.USERNAME);

        const response = await fetch('https://auth4.prometric.com/adfs/oauth2/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData.toString()
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('❌ Prometric API Error:', data);
            return res.status(response.status).json(data);
        }

        console.log('✅ Token received successfully');
        res.json(data);
    } catch (error) {
        console.error('❌ Proxy Error:', error.message);
        res.status(500).json({
            error: 'Proxy server error',
            message: error.message
        });
    }
});

// Function to get GEE API token
// This function is used to get a token for the GEE API
// Returns a token that can be used for GEE API requests
async function getGEEToken() {
    try {
        if (!GEE_CONFIG.PASSWORD) {
            throw new Error('GEE_API_PASSWORD not configured in .env file');
        }

        console.log('   ⏳ Requesting GEE token from Prometric GEE API...');
        console.log('   ⏳ Sending authentication request...');

        // Build URL with query parameters
        const url = `https://gee.prometric.com/GEEWEBSR/geesr.asmx/GetToken?strSystemID=${encodeURIComponent(GEE_CONFIG.SYSTEM_ID)}&strPassword=${encodeURIComponent(GEE_CONFIG.PASSWORD)}`;
        
        console.log(`   ✓ Request URL: ${url.replace(GEE_CONFIG.PASSWORD, '***')}`);

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/xml, text/xml, */*'
            }
        });

        console.log(`   ✓ Response Status: ${response.status} ${response.statusText}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`   ❌ GEE token request failed: ${response.status}`);
            console.error(`   ❌ Error Details: ${errorText}`);
            throw new Error(`GEE token request failed: ${response.status} - ${errorText}`);
        }

        console.log('   ⏳ Parsing XML response...');
        const responseText = await response.text();
        
        // Parse XML response to extract token
        // The response is XML: <string xmlns="https://gee.prometric.com/">TOKEN_VALUE</string>
        let token = null;
        
        // Try to extract token from XML
        const tokenMatch = responseText.match(/<string[^>]*>([^<]+)<\/string>/i);
        if (tokenMatch && tokenMatch[1]) {
            token = tokenMatch[1].trim();
        } else {
            // If no match, try to get the text content directly
            // Sometimes XML might be formatted differently
            const textContent = responseText.replace(/<[^>]+>/g, '').trim();
            if (textContent) {
                token = textContent;
            }
        }

        if (!token) {
            console.error('   ❌ Could not extract token from XML response');
            console.error(`   📋 Response content: ${responseText.substring(0, 200)}`);
            throw new Error('Could not extract token from GEE API response');
        }

        console.log('   ✅ GEE token obtained successfully');
        console.log('   📝 Token Details:');
        console.log(`      • Token Length: ${token.length} characters`);
        console.log(`      • Token Preview: ${token.substring(0, 20)}...${token.substring(token.length - 10)}`);
        console.log(`      • System ID: ${GEE_CONFIG.SYSTEM_ID}`);
        
        return {
            success: true,
            token: token
        };
    } catch (error) {
        console.error('   ❌ Error getting GEE token:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// Function to get fresh Prometric OAuth2 token on server side
// This function is used to get a fresh OAuth2 token for the Outcome API
// It is used to fetch exam results from the Outcome API
// It is used to fetch exam results from the Outcome API
async function getServerSideToken() {
    try {
        const formData = new URLSearchParams();
        formData.append('client_id', PROMETRIC_CONFIG.CLIENT_ID);
        formData.append('client_secret', PROMETRIC_CONFIG.CLIENT_SECRET);
        formData.append('grant_type', 'password');
        formData.append('resource', PROMETRIC_CONFIG.RESOURCE);
        formData.append('username', PROMETRIC_CONFIG.USERNAME);
        formData.append('password', PROMETRIC_CONFIG.PASSWORD);

        console.log('   ⏳ Requesting OAuth2 token from Prometric...');
        console.log('   ⏳ Sending authentication request...');

        const response = await fetch('https://auth4.prometric.com/adfs/oauth2/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formData.toString()
        });

        console.log(`   ✓ Response Status: ${response.status} ${response.statusText}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`   ❌ Token request failed: ${response.status}`);
            console.error(`   ❌ Error Details: ${errorText}`);
            throw new Error(`Token request failed: ${response.status} - ${errorText}`);
        }

        console.log('   ⏳ Parsing token response...');
        const data = await response.json();
        console.log('   ✅ OAuth2 token obtained successfully');
        console.log('   📝 Token Details:');
        console.log(`      • Token Length: ${data.access_token?.length || 0} characters`);
        console.log(`      • Token Preview: ${data.access_token ? `${data.access_token.substring(0, 20)}...${data.access_token.substring(data.access_token.length - 10)}` : 'N/A'}`);
        console.log(`      • Expires In: ${data.expires_in} seconds`);
        console.log(`      • Token Type: ${data.token_type}`);
        console.log(`      • Resource: ${data.resource}`);
        return {
            success: true,
            token: data.access_token
        };
    } catch (error) {
        console.error('   ❌ Error getting OAuth2 token:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// Function to get confirmation numbers by eligibility from Artifacts API
async function getConfirmationNumbersByEligibility(candidateNumber, accessToken) {
    try {
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📡 STEP 1: Preparing Artifacts API Request');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        
        // Calculate today's date in YYYY-MM-DD format
        const today = new Date().toISOString().split('T')[0];
        const startDate = '2021-01-01';
        
        console.log(`   ✓ Candidate Number (Eligibility): ${candidateNumber}`);
        console.log(`   ✓ Date Range: ${startDate} to ${today}`);
        
        // Build URL with query parameters
        const url = `https://outcome.prometric.com/api/Artifacts?client=GFI&Type=Result&take=500&startdate=${startDate}&enddate=${today}`;
        
        console.log(`   ✓ API Endpoint: ${url}`);
        console.log('   ⏳ Sending request to Prometric Artifacts API...');
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': accessToken,
                'Accept': 'application/json'
            }
        });

        console.log(`   ✓ Response Status: ${response.status} ${response.statusText}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`   ❌ API Error - Status: ${response.status}`);
            console.error(`   ❌ Error Details: ${errorText}`);
            return {
                success: false,
                confirmationNumbers: [],
                error: `API request failed: ${response.status} - ${errorText}`
            };
        }

        console.log('   ⏳ Parsing JSON response...');
        const responseData = await response.json();
        console.log('   ✓ Response parsed successfully');
        
        // Debug: Log response structure to understand the format
        console.log('   🔍 Analyzing response structure...');
        console.log(`   • Response type: ${typeof responseData}`);
        console.log(`   • Is Array: ${Array.isArray(responseData)}`);
        console.log(`   • Response keys: ${typeof responseData === 'object' ? Object.keys(responseData).join(', ') : 'N/A'}`);
        
        // Handle different response structures
        let data = null;
        
        if (Array.isArray(responseData)) {
            // Direct array response
            console.log('   ✓ Response is a direct array');
            data = responseData;
        } else if (responseData && typeof responseData === 'object') {
            // Check common property names for arrays
            if (Array.isArray(responseData.data)) {
                console.log('   ✓ Found array in response.data');
                data = responseData.data;
            } else if (Array.isArray(responseData.results)) {
                console.log('   ✓ Found array in response.results');
                data = responseData.results;
            } else if (Array.isArray(responseData.artifacts)) {
                console.log('   ✓ Found array in response.artifacts');
                data = responseData.artifacts;
            } else if (Array.isArray(responseData.items)) {
                console.log('   ✓ Found array in response.items');
                data = responseData.items;
            } else {
                // Log the actual structure for debugging
                console.error('   ❌ Could not find array in response object');
                console.error('   📋 Response structure sample:', JSON.stringify(responseData, null, 2).substring(0, 500));
                return {
                    success: false,
                    confirmationNumbers: [],
                    error: 'Unexpected response format from API - no array found in response object'
                };
            }
        } else {
            console.error(`   ❌ Unexpected response format. Expected array or object, got: ${typeof responseData}`);
            return {
                success: false,
                confirmationNumbers: [],
                error: 'Unexpected response format from API'
            };
        }
        
        if (!data || !Array.isArray(data)) {
            console.error(`   ❌ Failed to extract array from response`);
            return {
                success: false,
                confirmationNumbers: [],
                error: 'Could not extract array from API response'
            };
        }
        
        console.log(`   ✓ Successfully extracted array with ${data.length} items`);

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔍 STEP 2: Filtering Artifacts by Eligibility');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`   ✓ Total artifacts received: ${data.length}`);

        // Filter artifacts by eligibility field matching candidateNumber
        console.log(`   ⏳ Filtering artifacts where eligibility = "${candidateNumber}"...`);
        const matchingArtifacts = data.filter(artifact => {
            // Case-insensitive comparison for eligibility
            const artifactEligibility = artifact.eligibility ? String(artifact.eligibility).trim() : '';
            const candidateEligibility = String(candidateNumber).trim();
            return artifactEligibility.toLowerCase() === candidateEligibility.toLowerCase();
        });

        console.log(`   ✓ Matching artifacts found: ${matchingArtifacts.length}`);

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📋 STEP 3: Extracting Confirmation Numbers');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('   ⏳ Extracting confirmation numbers from matching artifacts...');

        // Extract confirmation numbers from matching artifacts
        const confirmationNumbers = matchingArtifacts
            .map(artifact => artifact.confirmationnumber)
            .filter(cn => cn !== null && cn !== undefined && cn !== ''); // Remove null/undefined/empty values

        console.log(`   ✓ Confirmation numbers extracted: ${confirmationNumbers.length}`);

        // Remove duplicates
        console.log('   ⏳ Removing duplicates...');
        const uniqueConfirmationNumbers = [...new Set(confirmationNumbers)];
        const duplicatesRemoved = confirmationNumbers.length - uniqueConfirmationNumbers.length;
        
        if (duplicatesRemoved > 0) {
            console.log(`   ✓ Duplicates removed: ${duplicatesRemoved}`);
        }
        console.log(`   ✓ Final unique confirmation numbers: ${uniqueConfirmationNumbers.length}`);

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('✅ STEP 4: Confirmation Numbers Extraction Complete');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        return {
            success: true,
            confirmationNumbers: uniqueConfirmationNumbers,
            totalArtifacts: data.length,
            matchingArtifacts: matchingArtifacts.length
        };
    } catch (error) {
        console.error('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ ERROR: Failed to fetch confirmation numbers');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error(`   ❌ Error Message: ${error.message}`);
        console.error(`   ❌ Stack Trace: ${error.stack}`);
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        return {
            success: false,
            confirmationNumbers: [],
            error: error.message
        };
    }
}

// Function to get candidate demographics from Outcome API
async function getCandidateDemographics(confirmationNumber, accessToken) {
    try {
        const url = `https://outcome.prometric.com/api/demographics/${confirmationNumber}`;
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': accessToken,
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.log(`      ⚠️  Demographics API returned status ${response.status}`);
            return null;
        }

        // The response is a JSON string, so we need to parse it twice
        const responseText = await response.text();
        let demographicsData = null;
        
        try {
            // First parse: Get the JSON string
            const jsonString = JSON.parse(responseText);
            // Second parse: Parse the actual JSON object from the string
            demographicsData = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
        } catch (parseError) {
            // If it's already a parsed object, use it directly
            try {
                demographicsData = JSON.parse(responseText);
            } catch (e) {
                console.log(`      ⚠️  Could not parse demographics response`);
                return null;
            }
        }

        // Extract candidate information
        const firstName = demographicsData.candidateFirstName || null;
        const lastName = demographicsData.candidateLastName || null;
        const email = demographicsData.emailAddress || null;

        if (firstName || lastName || email) {
            return {
                firstName: firstName || 'N/A',
                lastName: lastName || 'N/A',
                emailAddress: email || 'N/A'
            };
        }

        return null;
    } catch (error) {
        console.error(`   ❌ Error fetching demographics for ${confirmationNumber}:`, error.message);
        return null;
    }
}

// Function to get exam results from Outcome API
async function getExamResults(confirmationNumber, accessToken) {
    try {
        const url = `https://outcome.prometric.com/api/Results?confirmationNumber=${confirmationNumber}`;
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': accessToken,  // Try without "Bearer" prefix
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.log(`      ⚠️  API returned status ${response.status}`);
            return null;
        }

        const data = await response.json();
        
        // Check if we have results array with exam data
        if (data && data.results && data.results.length > 0 && data.results[0].exam) {
            const exam = data.results[0].exam;
            
            // Extract score percentage with proper handling
            let scorePercent = null;
            let scoreValue = null;
            let scoreMax = null;
            
            if (exam.score) {
                // Handle scorePercent - could be number, string, or null
                if (exam.score.scorePercent !== null && exam.score.scorePercent !== undefined) {
                    const rawPercent = parseFloat(exam.score.scorePercent);
                    if (!isNaN(rawPercent)) {
                        // Round to 1 decimal place for consistency
                        scorePercent = Math.round(rawPercent * 10) / 10;
                    }
                }
                
                // Extract other score values for additional context
                if (exam.score.scoreValue !== null && exam.score.scoreValue !== undefined) {
                    const rawValue = parseFloat(exam.score.scoreValue);
                    if (!isNaN(rawValue)) {
                        scoreValue = rawValue;
                    }
                }
                
                if (exam.score.scoreMax !== null && exam.score.scoreMax !== undefined) {
                    const rawMax = parseFloat(exam.score.scoreMax);
                    if (!isNaN(rawMax)) {
                        scoreMax = rawMax;
                    }
                }
            }
            
            const examData = {
                formName: exam.formName || 'N/A',
                name: exam.name || 'N/A',
                startDateTime: exam.startDateTime || 'N/A',
                grade: exam.score?.grade || 'N/A',
                scorePercent: scorePercent,
                scoreValue: scoreValue,
                scoreMax: scoreMax
            };
            
            return examData;
        }
        
        return null;
    } catch (error) {
        console.error(`   ❌ Error fetching exam results for ${confirmationNumber}:`, error.message);
        return null;
    }
}

// Candidate confirmation endpoint - uses Artifacts API + Outcome API
app.post('/api/candidate/confirmation', async (req, res) => {
    const startTime = Date.now();
    
    try {
        console.log('\n\n');
        console.log('╔════════════════════════════════════════════════════════════════╗');
        console.log('║        CANDIDATE CONFIRMATION REQUEST RECEIVED                ║');
        console.log('╚════════════════════════════════════════════════════════════════╝');
        
        const { candidateNumber } = req.body;

        if (!candidateNumber) {
            console.error('❌ ERROR: Candidate number is required but was not provided');
            return res.status(400).json({
                success: false,
                error: 'Candidate number is required'
            });
        }

        console.log(`\n📋 Request Details:`);
        console.log(`   • Candidate Number (Eligibility): ${candidateNumber}`);
        console.log(`   • Timestamp: ${new Date().toISOString()}`);
        console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
        console.log('🔐 PHASE 1: Authentication');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('   ⏳ Getting OAuth2 token for Prometric API...');

        // Get fresh OAuth2 token for Outcome API
        const tokenResult = await getServerSideToken();
        
        if (!tokenResult.success) {
            console.error('\n❌ FAILED: Could not authenticate with Prometric API');
            console.error(`   Error: ${tokenResult.error}`);
            return res.status(500).json({
                success: false,
                candidateNumber: candidateNumber,
                error: 'Failed to authenticate with Prometric API',
                message: tokenResult.error
            });
        }

        console.log('   ✅ Authentication successful\n');

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📡 PHASE 2: Fetching Confirmation Numbers');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        // Get confirmation numbers from Artifacts API
        const confirmationResult = await getConfirmationNumbersByEligibility(candidateNumber, tokenResult.token);

        if (!confirmationResult.success) {
            console.error('\n❌ FAILED: Could not fetch confirmation numbers');
            console.error(`   Error: ${confirmationResult.error}`);
            return res.json({
                success: false,
                candidateNumber: candidateNumber,
                error: confirmationResult.error,
                message: 'Failed to fetch confirmation numbers'
            });
        }

        // Output confirmation numbers to terminal
        console.log('\n╔════════════════════════════════════════════════════════════════╗');
        console.log('║           CONFIRMATION NUMBERS FOUND                          ║');
        console.log('╚════════════════════════════════════════════════════════════════╝');
        console.log(`\n📋 Summary:`);
        console.log(`   • Candidate Number (Eligibility): ${candidateNumber}`);
        console.log(`   • Total Artifacts Scanned: ${confirmationResult.totalArtifacts}`);
        console.log(`   • Matching Artifacts: ${confirmationResult.matchingArtifacts}`);
        console.log(`   • Confirmation Numbers Found: ${confirmationResult.confirmationNumbers.length}\n`);
        
        if (confirmationResult.confirmationNumbers.length > 0) {
            console.log('📝 Confirmation Numbers:');
            confirmationResult.confirmationNumbers.forEach((cn, index) => {
                console.log(`   ${(index + 1).toString().padStart(3, ' ')}. ${cn}`);
            });
        } else {
            console.log('   ⚠️  No confirmation numbers found for this candidate.');
        }
        console.log('');

        // If no confirmation numbers found, return early
        if (confirmationResult.confirmationNumbers.length === 0) {
            const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
            console.log(`\n✅ Process completed in ${elapsedTime} seconds`);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
            return res.json({
                success: true,
                candidateNumber: candidateNumber,
                totalRecords: 0,
                records: [],
                message: 'No confirmation numbers found for this candidate'
            });
        }

        // Map confirmation numbers to records structure for backward compatibility
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📊 PHASE 3: Fetching Exam Results');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`   ⏳ Fetching exam results for ${confirmationResult.confirmationNumbers.length} confirmation number(s)...\n`);

        const records = confirmationResult.confirmationNumbers.map((confirmationNumber, index) => ({
            eligibilityId: candidateNumber,
            recordNumber: index + 1,
            appointmentId: confirmationNumber, // Map confirmationnumber to appointmentId for existing code
            lastName: 'N/A',
            firstName: 'N/A',
            schedulingStartDate: 'N/A',
            schedulingEndDate: 'N/A',
            programCode: 'N/A',
            examCode: 'N/A',
            appointmentDate: 'N/A',
            emailAddress: 'N/A'
        }));

        // Fetch exam results and demographics for each confirmation number
        let processedCount = 0;
        const recordsWithExamData = await Promise.all(
            records.map(async (record, index) => {
                if (record.appointmentId && record.appointmentId !== 'N/A') {
                    console.log(`   [${index + 1}/${records.length}] Processing confirmation: ${record.appointmentId}`);
                    
                    // Fetch exam results
                    const examResults = await getExamResults(record.appointmentId, tokenResult.token);
                    if (examResults) {
                        console.log(`      ✅ Exam results retrieved`);
                    } else {
                        console.log(`      ⚠️  No exam results found`);
                    }
                    
                    // Fetch candidate demographics (name and email)
                    const demographics = await getCandidateDemographics(record.appointmentId, tokenResult.token);
                    if (demographics) {
                        console.log(`      ✅ Demographics retrieved: ${demographics.firstName} ${demographics.lastName}`);
                    } else {
                        console.log(`      ⚠️  No demographics found`);
                    }
                    
                    processedCount++;
                    return {
                        ...record,
                        firstName: demographics?.firstName || record.firstName,
                        lastName: demographics?.lastName || record.lastName,
                        emailAddress: demographics?.emailAddress || record.emailAddress,
                        examResults: examResults || {
                            formName: 'N/A',
                            name: 'N/A',
                            startDateTime: 'N/A',
                            grade: 'N/A',
                            scorePercent: null,
                            scoreValue: null,
                            scoreMax: null
                        }
                    };
                }
                processedCount++;
                return {
                    ...record,
                    examResults: {
                        formName: 'N/A',
                        name: 'N/A',
                        startDateTime: 'N/A',
                        grade: 'N/A',
                        scorePercent: null,
                        scoreValue: null,
                        scoreMax: null
                    }
                };
            })
        );

        console.log(`\n   ✅ All exam results and demographics fetched (${processedCount}/${records.length})`);

        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('✅ PROCESS COMPLETED SUCCESSFULLY');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`   • Total Time: ${elapsedTime} seconds`);
        console.log(`   • Confirmation Numbers: ${confirmationResult.confirmationNumbers.length}`);
        console.log(`   • Exam Results Retrieved: ${processedCount}`);
        console.log(`   • Demographics Retrieved: ${processedCount}`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        const finalResult = {
            success: true,
            candidateNumber: candidateNumber,
            totalRecords: recordsWithExamData.length,
            records: recordsWithExamData,
            message: `Successfully found ${recordsWithExamData.length} confirmation number(s)`
        };

        return res.json(finalResult);
    } catch (error) {
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
        console.error('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ ERROR: Process failed');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error(`   • Error Message: ${error.message}`);
        console.error(`   • Time Elapsed: ${elapsedTime} seconds`);
        console.error(`   • Stack Trace: ${error.stack}`);
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// n8n webhook endpoint - forwards requests to n8n workflow
app.post('/api/webhook/n8n', async (req, res) => {
    try {
        console.log('\n\n');
        console.log('╔════════════════════════════════════════════════════════════════╗');
        console.log('║              N8N WEBHOOK REQUEST RECEIVED                     ║');
        console.log('╚════════════════════════════════════════════════════════════════╝');

        const { candidateNumber, examForm, eligibilityEndDate } = req.body;

        // Validate input
        if (!candidateNumber) {
            console.error('❌ ERROR: Candidate number is required but was not provided');
            return res.status(400).json({
                success: false,
                error: 'Candidate number is required'
            });
        }

        if (!examForm) {
            console.error('❌ ERROR: Exam form is required but was not provided');
            return res.status(400).json({
                success: false,
                error: 'Exam form is required'
            });
        }

        if (!eligibilityEndDate) {
            console.error('❌ ERROR: Eligibility end date is required but was not provided');
            return res.status(400).json({
                success: false,
                error: 'Eligibility end date is required'
            });
        }

        // Check if n8n webhook URL is configured
        if (!N8N_CONFIG.WEBHOOK_URL) {
            console.error('❌ ERROR: n8n webhook URL is not configured');
            return res.status(500).json({
                success: false,
                error: 'n8n webhook URL is not configured. Please add N8N_WEBHOOK_URL to your .env file'
            });
        }

        console.log(`\n📋 Request Details:`);
        console.log(`   • Candidate Number: ${candidateNumber}`);
        console.log(`   • Exam Form: ${examForm}`);
        console.log(`   • Eligibility End Date: ${eligibilityEndDate}`);
        console.log(`   • Timestamp: ${new Date().toISOString()}`);
        console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
        console.log('📡 Forwarding request to n8n webhook...');
        console.log(`   ⏳ Webhook URL: ${N8N_CONFIG.WEBHOOK_URL.replace(/\/[^\/]*$/, '/***')}`);

        // Forward request to n8n webhook with timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 minute timeout
        
        const webhookResponse = await fetch(N8N_CONFIG.WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                candidateNumber: candidateNumber,
                examForm: examForm,
                eligibilityEndDate: eligibilityEndDate
            }),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);

        console.log(`   ✓ Response Status: ${webhookResponse.status} ${webhookResponse.statusText}`);

        if (!webhookResponse.ok) {
            let errorText = await webhookResponse.text();
            console.error(`   ❌ n8n webhook returned error: ${webhookResponse.status}`);
            console.error(`   ❌ Error Details: ${errorText}`);
            
            // Try to parse as JSON to extract error message
            let errorMessage = `n8n webhook returned error: ${webhookResponse.status}`;
            let errorDetails = errorText;
            
            try {
                const errorJson = JSON.parse(errorText);
                if (errorJson.errorMessage) {
                    errorMessage = errorJson.errorMessage;
                }
                if (errorJson.errorDescription) {
                    errorDetails = errorJson.errorDescription;
                }
                if (errorJson.message) {
                    errorMessage = errorJson.message;
                }
            } catch (e) {
                // If not JSON, use the text as is
            }
            
            return res.status(webhookResponse.status).json({
                success: false,
                error: errorMessage,
                details: errorDetails,
                statusCode: webhookResponse.status
            });
        }

        // Try to parse response as JSON, fallback to text
        let responseData;
        const responseText = await webhookResponse.text();
        
        console.log('   📋 Raw response length:', responseText.length);
        console.log('   📋 Raw response preview:', responseText.substring(0, 200));
        
        if (!responseText || responseText.trim() === '') {
            console.warn('   ⚠️  Empty response from n8n webhook');
            console.warn('   ⚠️  This usually means the webhook responded immediately without waiting for workflow completion');
            return res.status(500).json({
                success: false,
                error: 'Webhook returned empty response',
                details: 'The n8n webhook node is likely set to "Respond Immediately" instead of "Using Respond to Webhook Node". Please configure the webhook to wait for the workflow to complete.'
            });
        }
        
        const contentType = webhookResponse.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            try {
                responseData = JSON.parse(responseText);
                console.log('   ✅ Successfully parsed JSON response');
                
                // Validate that we got actual workflow data, not just an immediate acknowledgment
                if (!responseData.success && !responseData.status && !responseData.message && !responseData.candidateNumber) {
                    console.warn('   ⚠️  Response appears to be an immediate acknowledgment, not workflow result');
                    return res.status(500).json({
                        success: false,
                        error: 'Webhook responded before workflow completed',
                        details: 'The webhook node is likely set to "Respond Immediately". Please set it to "Using Respond to Webhook Node" to wait for workflow completion.',
                        receivedData: responseData
                    });
                }
            } catch (parseError) {
                console.error('   ❌ Failed to parse JSON response:', parseError.message);
                console.error('   ❌ Response text:', responseText);
                return res.status(500).json({
                    success: false,
                    error: 'Invalid JSON response from n8n webhook',
                    details: `JSON parse error: ${parseError.message}`,
                    rawResponse: responseText.substring(0, 500)
                });
            }
        } else {
            console.log('   ⚠️  Response is not JSON, treating as text');
            // If it's not JSON and not empty, it might be an error message
            return res.status(500).json({
                success: false,
                error: 'Unexpected response format from n8n webhook',
                details: 'Expected JSON response but received text',
                rawResponse: responseText.substring(0, 500)
            });
        }

        console.log('   ✅ Webhook response received');
        console.log('   📋 Response data:', JSON.stringify(responseData, null, 2));
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        // Pass through the n8n response data directly
        return res.json({
            success: true,
            candidateNumber: candidateNumber,
            examForm: examForm,
            eligibilityEndDate: eligibilityEndDate,
            message: 'Webhook completed',
            data: responseData
        });
    } catch (error) {
        console.error('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ ERROR: Failed to trigger n8n webhook');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error(`   • Error Message: ${error.message}`);
        console.error(`   • Error Name: ${error.name}`);
        
        // Handle timeout errors
        if (error.name === 'AbortError') {
            console.error('   • This appears to be a timeout error');
            return res.status(504).json({
                success: false,
                error: 'n8n webhook request timed out',
                details: 'The workflow took too long to respond (over 2 minutes)'
            });
        }
        
        // Handle fetch errors (network issues, etc.)
        if (error.message.includes('fetch')) {
            console.error('   • This appears to be a network/fetch error');
            return res.status(503).json({
                success: false,
                error: 'Failed to connect to n8n webhook',
                details: error.message
            });
        }
        
        console.error(`   • Stack Trace: ${error.stack}`);
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Proxy endpoint for other Prometric API calls
app.all('/api/prometric/*', async (req, res) => {
    try {
        const prometricUrl = req.url.replace('/api/prometric/', 'https://outcome.prometric.com/');
        console.log('🔄 Proxying request to:', prometricUrl);

        const response = await fetch(prometricUrl, {
            method: req.method,
            headers: {
                ...req.headers,
                host: 'outcome.prometric.com'
            },
            body: req.method !== 'GET' ? JSON.stringify(req.body) : undefined
        });

        const data = await response.json();
        res.status(response.status).json(data);
    } catch (error) {
        console.error('❌ Proxy Error:', error.message);
        res.status(500).json({
            error: 'Proxy server error',
            message: error.message
        });
    }
});

// 404 handler for unknown routes
// IMPORTANT: This must come AFTER static middleware and explicit routes
app.use((req, res) => {
    // Skip 404 logging for static file requests that should have been handled
    const isStaticFile = /\.(css|js|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$/i.test(req.path);
    const isHtmlFile = /\.html?$/i.test(req.path);
    
    if (!isStaticFile) {
        console.log(`❌ 404 - Route not found: ${req.method} ${req.path}`);
    }
    
    // If it's an API route, return JSON
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({
            error: 'Not Found',
            message: `API endpoint ${req.method} ${req.path} not found`,
            path: req.path
        });
    }
    
    // For static files that weren't found, return proper 404
    if (isStaticFile) {
        return res.status(404).send('File not found');
    }
    
    // For HTML files that weren't found, return proper 404 (don't serve index.html)
    if (isHtmlFile) {
        return res.status(404).send('Page not found');
    }
    
    // For other routes, try to serve index.html (for SPA routing)
    // This allows client-side routing to work
    const indexPath = path.join(req.app.locals.staticPath || __dirname, 'index.html');
    res.status(404).sendFile(indexPath, (err) => {
        if (err) {
            res.status(404).send('Page not found');
        }
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('❌ Unhandled Error:', err);
    console.error('   Stack:', err.stack);
    
    res.status(err.status || 500).json({
        error: 'Internal Server Error',
        message: NODE_ENV === 'development' ? err.message : 'An error occurred',
        ...(NODE_ENV === 'development' && { stack: err.stack })
    });
});

// Export app for Vercel serverless functions
module.exports = app;

// Only start server if not in Vercel environment
// Vercel will use the exported app via api/index.js
if (process.env.VERCEL !== '1' && require.main === module) {
    app.listen(PORT, () => {
        console.log('🚀 Server running!');
        console.log(`📍 Environment: ${NODE_ENV}`);
        console.log(`📍 Port: ${PORT}`);
        if (NODE_ENV === 'development') {
            console.log(`🔗 Local: http://localhost:${PORT}`);
            console.log(`🔗 Open: http://localhost:${PORT}/index.html`);
        } else {
            console.log(`🔗 Production server ready`);
        }
        console.log('');
        console.log('✅ CORS issues resolved - API calls will work through proxy');
    });
}

