# Authentication Service

Authentication microservice for the A1 Platform.

## Features

- JWT-based authentication with refresh tokens
- Session management
- Multi-factor authentication (MFA)
- Password reset functionality
- Email verification
- Rate limiting
- Account lockout protection

## Quick Start

### Prerequisites

- Node.js >= 18.0.0
- PostgreSQL >= 15
- Redis >= 7

### Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp ../../.env.example .env
```

3. Start PostgreSQL and Redis:
```bash
cd ../../
docker-compose up postgres redis -d
```

4. Run database migrations:
```bash
cd ../shared
npm run migrate
```

5. Seed database:
```bash
npm run seed
```

6. Start the service:
```bash
cd ../auth-service
npm run dev
```

The service will be available at `http://localhost:3001`

## API Endpoints

### Authentication

- `POST /auth/register` - Register a new user. If no username is supplied and a phone number is given (mobile-only signup, including placeholder/admin-created users), the generated username is the normalized phone number itself. User display names everywhere follow: `displayName` → `name` → `username` → `email`.
- `POST /auth/login` - Login with email/password
- `POST /auth/logout` - Logout current session
- `POST /auth/refresh` - Refresh access token
- `GET /auth/me` - Get current user info
- `PATCH /auth/admin/users/:id` - Update a user's account details (admin only)
- `PATCH /auth/admin/users/:id/profile` - Update a user's profile fields (admin only)

### MFA

- `POST /auth/mfa/setup` - Setup MFA (returns QR code)
- `POST /auth/mfa/enable` - Enable MFA
- `POST /auth/mfa/disable` - Disable MFA

### Health

- `GET /health` - Health check endpoint

## Testing

Run the authentication test suite:
```bash
npm run test:auth
```

## Development

### Build
```bash
npm run build
```

### Start
```bash
npm start
```

### Type check
```bash
npm run type-check
```

### Lint
```bash
npm run lint
```
