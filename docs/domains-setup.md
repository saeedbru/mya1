# Domain Configuration

This document describes the domain configuration for the A1 project.

## Supported Domains

### Production Domains

- `mya1.ir` - Primary domain
- `www.mya1.ir` - WWW subdomain
- `myaone.ir` - Alternative domain
- `www.myaone.ir` - WWW subdomain for alternative
- `45.84.156.110` - VPS IP address

### Development Domains

- `localhost` - Local development
- `127.0.0.1` - Local IP

## Configuration Files

### Frontend Configuration

- `src/utils/config.js` - Main API URL detection logic
- `src/constants/domains.js` - Domain definitions and utilities

### Backend Configuration

- `a1-backend/.env.production` - Production CORS origins
- `a1-backend/server.js` - CORS middleware setup

### Deployment Configuration

- `serve-build.js` - Frontend server with domain logging
- `ecosystem.config.js` - PM2 configuration

## DNS Setup Required

For the new domains to work properly, you need to configure DNS records:

```
mya1.ir        A    45.84.156.110
www.mya1.ir    A    45.84.156.110
myaone.ir      A    45.84.156.110
www.myaone.ir  A    45.84.156.110
```

## SSL/HTTPS Setup

For production use, consider setting up SSL certificates:

1. Install SSL certificates for both domains
2. Update nginx/Apache configuration to redirect HTTP to HTTPS
3. Update CORS configuration to use HTTPS URLs

## Testing Domains

After DNS configuration, test the domains:

```bash
# Test domain resolution
nslookup mya1.ir
nslookup myaone.ir

# Test HTTP access
curl -I http://mya1.ir:3000
curl -I http://myaone.ir:3000

# Test API access
curl -I http://mya1.ir:3000/api/health
curl -I http://myaone.ir:3000/api/health
```

## Production Deployment

After making these changes, redeploy the application:

```bash
# Rebuild frontend
npm run build:prod

# Restart PM2 services
pm2 restart ecosystem.config.js

# Check logs
pm2 logs a1-frontend
pm2 logs a1-backend
```
