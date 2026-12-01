# A1 Platform Backend - Microservices Architecture

Production-grade backend implementation for the A1 Platform with microservices architecture.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Gateway                              │
│              (Routing, Rate Limiting, Load Balancing)            │
└─────────────────────────────────────────────────────────────────┘
                               │
         ┌─────────────────────┼─────────────────────┐
         │                     │                     │
         ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ Auth Service │    │  Core API    │    │ Media Service│
│              │    │              │    │              │
│ - JWT        │    │ - Projects   │    │ - Upload     │
│ - Sessions   │    │ - Activities │    │ - Storage    │
│ - MFA        │    │ - Resources  │    │ - CDN        │
└──────────────┘    └──────────────┘    └──────────────┘
         │                     │                     │
         │                     │                     │
         ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐    └──────────────┘
│ Messaging    │    │   Search     │
│  Service     │    │   Service    │
│              │    │              │
│ - Real-time  │    │ - Full-text  │
│ - WebSocket  │    │ - Autocomplete│
│ - Chat       │    │ - Caching    │
└──────────────┘    └──────────────┘
```

## Services

### API Gateway
- Port: 3000
- Responsibilities: Request routing, rate limiting, load balancing

### Auth Service
- Port: 3001
- Responsibilities: Authentication, JWT tokens, sessions, MFA

### Core API
- Port: 3002
- Responsibilities: Projects, activities, resources, posts, users

### Media Service
- Port: 3003
- Responsibilities: File upload, processing, S3 storage

### Messaging Service
- Port: 3004
- Responsibilities: Real-time messaging, WebSocket, conversations

### Search Service
- Port: 3005
- Responsibilities: Full-text search, autocomplete, caching

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL >= 15
- Redis >= 7
- Docker & Docker Compose (optional)

## Quick Start

### Using Docker Compose (Recommended)

```bash
# Copy environment file
cp .env.example .env

# Start all services
docker-compose up -d

# Run database migrations
docker-compose exec auth-service npm run db:migrate

# Check logs
docker-compose logs -f
```

### Local Development

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start PostgreSQL and Redis
docker-compose up postgres redis -d

# Run database migrations
npm run db:migrate

# Start all services
npm run dev
```

## Development

### Running Individual Services

```bash
# API Gateway
cd api-gateway && npm run dev

# Auth Service
cd services/auth-service && npm run dev

# Core API
cd services/core-api && npm run dev

# Media Service
cd services/media-service && npm run dev

# Messaging Service
cd services/messaging-service && npm run dev

# Search Service
cd services/search-service && npm run dev
```

### Building

```bash
# Build all services
npm run build

# Build specific service
cd services/auth-service && npm run build
```

### Testing

```bash
# Run all tests
npm test

# Run tests for specific service
cd services/auth-service && npm test
```

### Linting

```bash
# Lint all services
npm run lint

# Lint specific service
cd services/auth-service && npm run lint
```

## Database

### Migrations

```bash
# Run migrations
npm run db:migrate

# Create new migration
cd shared/database
npm run migrate:create <migration-name>
```

### Seeding

```bash
# Seed database with sample data
npm run db:seed
```

## Environment Variables

See `.env.example` for all required environment variables.

## API Documentation

API documentation is available at `/api-docs` when running the API Gateway.

## Monitoring

- Metrics: `/metrics` (Prometheus format)
- Health: `/health`

## Contributing

1. Create a feature branch
2. Make your changes
3. Write tests
4. Submit a pull request

## License

MIT
