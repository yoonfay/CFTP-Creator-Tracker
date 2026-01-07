# Deployment Guide

This guide will help you prepare and deploy the Candidate Tracker application to production.

## Pre-Deployment Checklist

### 1. Environment Variables Setup

Create a `.env` file in the root directory (copy from `env.example.txt`):

```bash
# Required: Prometric API Configuration
PROMETRIC_CLIENT_ID=your_client_id
PROMETRIC_CLIENT_SECRET=your_client_secret
PROMETRIC_RESOURCE=https://outcome.prometric.com
PROMETRIC_USERNAME=your_username
PROMETRIC_PASSWORD=your_password

# Optional: GEE API Configuration
GEE_SYSTEM_ID=GFI
GEE_API_PASSWORD=your_gee_password

# Optional: n8n Webhook Configuration
N8N_WEBHOOK_URL=https://your-n8n-instance.com/webhook/candidate-query

# Production Settings
NODE_ENV=production
PORT=3000
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

**⚠️ IMPORTANT:** Never commit the `.env` file to version control!

### 2. Security Configuration

#### Update CORS Settings
The server is configured to restrict CORS in production. Update `ALLOWED_ORIGINS` in your `.env` file with your actual domain(s):

```env
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

#### Update Login Credentials
Change the default login credentials in `js/config.js`:

```javascript
AUTH: {
    USERNAME: 'your_secure_username',
    PASSWORD: 'your_secure_password'
}
```

### 3. Dependencies

#### Install Production Dependencies
```bash
npm install --production
```

#### Optional: Remove Unused Dependencies
The following dependencies are currently installed but not used:
- `@playwright/test` - Only needed if you plan to use Playwright automation
- `playwright` - Only needed if you plan to use Playwright automation

To remove them:
```bash
npm uninstall @playwright/test playwright
```

### 4. Server Configuration

The server is now configured to:
- ✅ Read PORT from environment variable (defaults to 3000)
- ✅ Restrict CORS to allowed origins in production
- ✅ Add security headers in production
- ✅ Use environment-based configuration

### 5. Production Build Steps

1. **Install dependencies:**
   ```bash
   npm install --production
   ```

2. **Set environment variables:**
   - Create `.env` file with all required variables
   - Ensure `NODE_ENV=production` is set

3. **Start the server:**
   ```bash
   npm start
   ```
   
   Or with explicit production mode:
   ```bash
   NODE_ENV=production PORT=3000 npm start
   ```

## Deployment Options

### Option 1: Traditional VPS/Server

1. **SSH into your server**
2. **Clone or upload your code:**
   ```bash
   git clone <your-repo-url>
   cd CT
   ```

3. **Install Node.js** (if not already installed):
   ```bash
   # Ubuntu/Debian
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

4. **Install dependencies:**
   ```bash
   npm install --production
   ```

5. **Create `.env` file:**
   ```bash
   cp env.example.txt .env
   nano .env  # Edit with your actual credentials
   ```

6. **Use PM2 for process management:**
   ```bash
   npm install -g pm2
   pm2 start server.js --name candidate-tracker
   pm2 save
   pm2 startup  # Enable auto-start on reboot
   ```

7. **Set up reverse proxy (Nginx):**
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

### Option 2: Docker Deployment

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY . .

# Expose port
EXPOSE 3000

# Start application
CMD ["node", "server.js"]
```

Create a `.dockerignore`:
```
node_modules
.env
.git
.gitignore
*.md
screenshots
```

Build and run:
```bash
docker build -t candidate-tracker .
docker run -d -p 3000:3000 --env-file .env --name candidate-tracker candidate-tracker
```

### Option 3: Cloud Platforms

#### Heroku
1. Install Heroku CLI
2. Create `Procfile`:
   ```
   web: node server.js
   ```
3. Deploy:
   ```bash
   heroku create your-app-name
   heroku config:set NODE_ENV=production
   heroku config:set PROMETRIC_CLIENT_ID=your_value
   # ... set all other env vars
   git push heroku main
   ```

#### Railway
1. Connect your GitHub repository
2. Set environment variables in Railway dashboard
3. Deploy automatically on push

#### AWS Elastic Beanstalk
1. Install EB CLI
2. Initialize:
   ```bash
   eb init
   eb create production-env
   ```
3. Set environment variables via AWS console or CLI
4. Deploy:
   ```bash
   eb deploy
   ```

## Post-Deployment Verification

1. **Check server is running:**
   ```bash
   curl http://localhost:3000
   ```

2. **Test API endpoints:**
   - Login page loads: `https://yourdomain.com/`
   - API token endpoint: `POST https://yourdomain.com/api/token`

3. **Verify environment variables:**
   - Check server logs for credential loading messages
   - Ensure no credentials are exposed in logs

4. **Test authentication:**
   - Access login page
   - Verify login works with configured credentials
   - Test dashboard access

5. **Monitor logs:**
   ```bash
   # If using PM2
   pm2 logs candidate-tracker
   
   # Or check application logs
   tail -f logs/app.log
   ```

## Security Best Practices

1. ✅ **Never commit `.env` file** - Already in `.gitignore`
2. ✅ **Use strong passwords** for login credentials
3. ✅ **Restrict CORS** to your domain only
4. ✅ **Use HTTPS** in production (set up SSL certificate)
5. ✅ **Keep dependencies updated:**
   ```bash
   npm audit
   npm audit fix
   ```
6. ✅ **Set up rate limiting** (consider adding `express-rate-limit`)
7. ✅ **Enable logging** for security monitoring
8. ✅ **Regular backups** of configuration and data

## Monitoring & Maintenance

### Health Check Endpoint
Consider adding a health check endpoint to `server.js`:

```javascript
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
```

### Logging
Consider adding a logging library like `winston` or `morgan`:

```bash
npm install winston morgan
```

### Updates
1. Pull latest code
2. Install new dependencies: `npm install --production`
3. Restart server: `pm2 restart candidate-tracker` (if using PM2)

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Verify all required environment variables are set
- Check Node.js version: `node --version` (should be 14+)

### CORS errors
- Verify `ALLOWED_ORIGINS` in `.env` includes your domain
- Check browser console for specific CORS error

### API connection fails
- Verify Prometric API credentials in `.env`
- Check network connectivity
- Review server logs for detailed error messages

### Login not working
- Verify credentials in `js/config.js` match what you're entering
- Clear browser cache and session storage
- Check browser console for JavaScript errors

## Support

For issues or questions:
1. Check server logs
2. Review browser console (F12)
3. Verify environment variables
4. Check this deployment guide

---

**Last Updated:** 2024




