# Environment Configuration Guide

This project uses environment variables for configuration in both development and production environments.

## Frontend Environment Variables

### Files:

- `.env.development` - Development environment settings
- `.env.production` - Production environment settings

### Variables:

- `REACT_APP_API_URL` - Backend API URL
- `REACT_APP_ENV` - Environment name (development/production)
- `REACT_APP_DEBUG` - Enable debug mode (true/false)
- `GENERATE_SOURCEMAP` - Generate source maps for debugging

## Backend Environment Variables

### Files:

- `a1-backend/.env.development` - Development environment settings
- `a1-backend/.env.production` - Production environment settings

### Variables:

- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Node environment (development/production)
- `DB_URL` - MongoDB connection string
- `DB_NAME` - Database name
- `FRONTEND_URL` - Frontend URL for CORS configuration
- `JWT_SECRET` - Secret key for JWT token signing
- `UPLOADS_DIR` - Directory for file uploads
- `MAX_FILE_SIZE` - Maximum file upload size in bytes
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` - Email configuration
- `DEBUG` - Enable debug logging
- `LOG_LEVEL` - Logging level
- `COMPRESSION`, `HELMET`, `RATE_LIMIT` - Security settings

## Usage

### Development:

```bash
# Frontend
npm start

# Backend
cd a1-backend
npm run dev
```

### Production:

```bash
# Frontend
npm run build
npm run start

# Backend
cd a1-backend
npm run production
```

## Server Configuration

### Development Server:

- Frontend: http://45.84.156.110:3000
- Backend: http://45.84.156.110:5000

### Production Server:

- Server IP: 45.84.156.110
- Frontend: http://45.84.156.110:3000
- Backend: http://45.84.156.110:5000

## Security Notes

?????? **Important**:

- Change `JWT_SECRET` in production environment
- Update email credentials in production
- Ensure MongoDB is properly secured
- Review all environment variables before deployment

## File Structure

```
.env.development          # Frontend development config
.env.production          # Frontend production config
a1-backend/
  .env.development       # Backend development config
  .env.production        # Backend production config
  server.js             # Main server file
  package.json          # Backend dependencies and scripts
```
