# Quick Deployment Checklist

Use this checklist before deploying to production.

## Pre-Deployment

- [ ] **Environment Variables**
  - [ ] Created `.env` file from `env.example.txt`
  - [ ] Set all required Prometric API credentials
  - [ ] Set `NODE_ENV=production`
  - [ ] Set `PORT` (or use default 3000)
  - [ ] Set `ALLOWED_ORIGINS` with your domain(s)

- [ ] **Security**
  - [ ] Changed default login credentials in `js/config.js`
  - [ ] Verified `.env` is in `.gitignore` (not committed)
  - [ ] Reviewed CORS settings for production
  - [ ] Ensured no hardcoded secrets in code

- [ ] **Dependencies**
  - [ ] Ran `npm install --production`
  - [ ] Ran `npm audit` and fixed vulnerabilities
  - [ ] Removed unused dependencies (optional: playwright packages)

- [ ] **Configuration**
  - [ ] Verified `server.js` uses environment variables
  - [ ] Tested locally with production settings
  - [ ] Verified all API endpoints work

## Deployment

- [ ] **Server Setup**
  - [ ] Node.js installed (v14+)
  - [ ] Server has `.env` file configured
  - [ ] Firewall allows port 3000 (or your chosen port)
  - [ ] Process manager installed (PM2, systemd, etc.)

- [ ] **SSL/HTTPS**
  - [ ] SSL certificate obtained and configured
  - [ ] Reverse proxy (Nginx/Apache) configured
  - [ ] HTTPS redirect enabled

- [ ] **Monitoring**
  - [ ] Logging configured
  - [ ] Health check endpoint tested
  - [ ] Error monitoring set up (optional)

## Post-Deployment

- [ ] **Testing**
  - [ ] Login page accessible
  - [ ] Login works with configured credentials
  - [ ] Dashboard loads correctly
  - [ ] API endpoints respond correctly
  - [ ] CORS working for your domain only

- [ ] **Verification**
  - [ ] No credentials exposed in logs
  - [ ] Server logs show successful startup
  - [ ] All environment variables loaded correctly
  - [ ] No console errors in browser

- [ ] **Documentation**
  - [ ] Deployment steps documented
  - [ ] Environment variables documented
  - [ ] Access credentials securely stored

---

**Quick Start Commands:**

```bash
# Install dependencies
npm install --production

# Start server (development)
npm start

# Start server (production)
NODE_ENV=production npm start

# With PM2
pm2 start server.js --name candidate-tracker
pm2 save
```




