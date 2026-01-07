# Candidate Tracker

A simple web application for tracking candidate details and progress with Prometric API integration.

## Features

- 🔐 Secure login system with fixed credentials
- 🔌 Prometric API OAuth2 integration
- 📊 Dashboard for candidate management
- 🔍 Candidate number lookup with confirmation retrieval
- 🤖 Playwright script integration (ready for automation)
- 🎨 Modern, responsive UI design
- 🚀 Pure vanilla JavaScript, HTML, and CSS (no frameworks required)

## Project Structure

```
CT/
├── index.html              # Login page
├── pages/
│   └── dashboard.html      # Main dashboard (protected)
├── css/
│   └── style.css          # All styles
├── js/
│   ├── config.js          # Configuration and settings
│   ├── auth.js            # Authentication service
│   ├── login.js           # Login page logic
│   ├── api.js             # Prometric API service
│   └── dashboard.js       # Dashboard logic with candidate lookup
├── server.js               # Node.js proxy server with Playwright integration
├── package.json            # Node.js dependencies
├── start-server.bat        # Easy server startup script
├── .env                    # Environment variables (DO NOT COMMIT)
├── env.example.txt         # Example environment configuration
├── .gitignore             # Git ignore rules
└── README.md              # This file
```

## Getting Started

### 1. Clone or Download the Project

```bash
cd C:\gfi\CT
```

### 2. Configure Environment Variables

Copy the `.env.example` file to create your own `.env` file:

```bash
copy .env.example .env
```

Edit the `.env` file with your actual credentials:

```env
# Login credentials
APP_USERNAME=admin
APP_PASSWORD=admin123

# Prometric API credentials
PROMETRIC_CLIENT_ID=b3e3acf6-75d2-4a65-a77e-a17633a26427
PROMETRIC_CLIENT_SECRET=tzt8VsVllo8n6WGutM9P_Vbp40irqdweEvSpe2
PROMETRIC_RESOURCE=https://outcome.prometric.com
PROMETRIC_USERNAME=OMNIGFIOutcomeSvcUser
PROMETRIC_PASSWORD=your_actual_outcome_password
```

### 3. Update Configuration

Open `js/config.js` and update the values with your Prometric API credentials:

```javascript
const CONFIG = {
    AUTH: {
        USERNAME: 'admin',        // Change this to your desired login username
        PASSWORD: 'admin123'       // Change this to your desired login password
    },
    API: {
        TOKEN_ENDPOINT: 'https://auth4.prometric.com/adfs/oauth2/token',
        CLIENT_ID: 'b3e3acf6-75d2-4a65-a77e-a17633a26427',
        CLIENT_SECRET: 'tzt8VsVllo8n6WGutM9P_Vbp40irqdweEvSpe2',
        GRANT_TYPE: 'password',
        RESOURCE: 'https://outcome.prometric.com',
        USERNAME: 'OMNIGFIOutcomeSvcUser',
        PASSWORD: 'your_outcome_password_here'  // Update with actual Prometric password
    }
};
```

### 4. Run the Application

#### Option A: Using Live Server (Recommended)

If you have VS Code:
1. Install the "Live Server" extension
2. Right-click on `index.html`
3. Select "Open with Live Server"

#### Option B: Using Python HTTP Server

```bash
# Python 3
python -m http.server 8000

# Then open http://localhost:8000 in your browser
```

#### Option C: Using Node.js HTTP Server

```bash
npx http-server -p 8000

# Then open http://localhost:8000 in your browser
```

#### Option D: Direct File Access

Simply open `index.html` in your web browser. Note that some features may not work due to CORS restrictions.

### 5. Login

Use the credentials you set in `config.js`:

- **Username:** `admin` (default)
- **Password:** `admin123` (default)

## How It Works

### Authentication Flow

1. User enters credentials on the login page
2. JavaScript validates against the fixed credentials in `config.js`
3. On successful login, a session token is created and stored
4. User is redirected to the dashboard

### API Integration Flow

1. Upon reaching the dashboard, the app immediately calls the Prometric API
2. OAuth2 Resource Owner Password Credentials flow is used to obtain an access token
3. The request includes: client_id, client_secret, grant_type (password), resource, username, and password
4. No `scope` parameter is needed - instead uses `resource` parameter
5. The token is displayed on the dashboard (truncated for security)
6. The token can be used for subsequent API calls to the Prometric Outcome API

### Security Notes

⚠️ **Important Security Considerations:**

1. **Client-Side Credentials:** This implementation stores credentials in JavaScript for simplicity. In a production environment, you should:
   - Move authentication to a secure backend server
   - Never expose API secrets in client-side code
   - Use server-side session management

2. **Environment Variables:** The `.env` file is for reference only. JavaScript running in the browser cannot directly read `.env` files. You need to:
   - Use a build tool (webpack, vite) to inject environment variables
   - Or create a backend API to handle sensitive operations

3. **CORS:** The Prometric API may block requests from browsers due to CORS policies. You may need to:
   - Set up a proxy server
   - Use a backend to make API calls

## Customization

### Changing Login Credentials

Edit `js/config.js`:

```javascript
AUTH: {
    USERNAME: 'your_username',
    PASSWORD: 'your_password'
}
```

### Modifying Styles

All styles are in `css/style.css`. The design uses CSS variables for easy theming:

```css
:root {
    --primary-color: #2563eb;
    --primary-hover: #1d4ed8;
    /* ... more variables */
}
```

### Adding More Pages

1. Create a new HTML file in the `pages/` directory
2. Include the necessary scripts:
   ```html
   <script src="../js/config.js"></script>
   <script src="../js/auth.js"></script>
   ```
3. Add authentication check:
   ```javascript
   if (!authService.requireAuth()) {
       return;
   }
   ```

## API Usage

### Getting a Token

The app automatically fetches a token when you login. The token request uses these parameters:

```javascript
{
    client_id: 'b3e3acf6-75d2-4a65-a77e-a17633a26427',
    client_secret: 'tzt8VsVllo8n6WGutM9P_Vbp40irqdweEvSpe2',
    grant_type: 'password',
    resource: 'https://outcome.prometric.com',
    username: 'OMNIGFIOutcomeSvcUser',
    password: 'your_outcome_password'
}
```

To manually get a token:

```javascript
const result = await prometricAPI.getAccessToken();
if (result.success) {
    console.log('Token:', result.token);
    console.log('Expires in:', result.expiresIn, 'seconds');
}
```

### Making Authenticated Requests

```javascript
const result = await prometricAPI.makeAuthenticatedRequest(
    'https://outcome.prometric.com/api/endpoint',
    {
        method: 'GET'
    }
);

if (result.success) {
    console.log('Data:', result.data);
}
```

## Troubleshooting

### API Connection Issues

1. **CORS Error:** The browser may block the request. Solution: Set up a backend proxy
2. **Invalid Credentials:** Double-check your CLIENT_ID, CLIENT_SECRET, USERNAME, and PASSWORD in config.js
3. **Missing Password:** Make sure you've added the Prometric Outcome password ({{OutcomePassword}} from Postman)
4. **Network Error:** Ensure you have internet connectivity
5. **Grant Type Error:** The API uses `grant_type: password`, not `client_credentials`

### Login Issues

1. **Credentials Not Working:** Check `js/config.js` for the correct username/password
2. **Redirect Loop:** Clear your browser's session storage

### Page Not Loading

1. **Run a Local Server:** Don't open the HTML file directly; use a local server
2. **Check Console:** Open browser DevTools (F12) to see error messages

## Using the Candidate Lookup Feature

### Overview

The dashboard includes a candidate lookup form where you can enter a candidate number to retrieve confirmation details. This feature is designed to integrate with a Playwright automation script.

### How to Use

1. **Login to the dashboard** with your credentials
2. **Enter a candidate number** in the "Candidate Number" field
3. **Click "Get Confirmation"** button
4. **View the results** - confirmation number and additional details will be displayed
5. **Click "Clear"** to reset and search for another candidate

### Current Status

The UI and API endpoint are ready. The Playwright script integration point is located in:
- **Server:** `server.js` at line ~110 (search for "TODO: Integrate Playwright script")
- **Endpoint:** `POST /api/candidate/confirmation`
- **Payload:** `{ "candidateNumber": "12345" }`

When you're ready to add your Playwright script, you'll integrate it at the marked location in the server file.

---

## Next Steps

This is a starter template. Here are some features you might want to add:

- [ ] Backend API for secure authentication
- [ ] Database integration for storing candidate data
- [ ] CRUD operations for candidates
- [ ] Search and filter functionality
- [ ] Export data to CSV/PDF
- [ ] User role management
- [ ] Activity logging
- [ ] Email notifications
- [ ] File upload for candidate documents

## Browser Compatibility

- Chrome (recommended)
- Firefox
- Edge
- Safari

## License

This project is for internal use. Modify as needed for your requirements.

## Support

For issues or questions, please contact your development team or refer to the Prometric API documentation.

#   C F T P - C r e a t o r - T r a c k e r  
 