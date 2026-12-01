# Search Service

A1 Platform Search Service - PostgreSQL full-text search with Redis caching.

## Features

- PostgreSQL full-text search with `websearch_to_tsquery`
- Relevance scoring with `ts_rank`
- Autocomplete with Redis-backed suggestions
- Search analytics and metrics
- Caching with 5-minute TTL
- Filter and facet support
- Advanced search (boolean, phrase, fuzzy)

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- Redis 6+

### Installation

```bash
npm install
```

### Environment Variables

```env
DATABASE_URL=postgres://user:pass@localhost:5432/a1platform
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
SEARCH_SERVICE_PORT=3005
```

### Run Development Server

```bash
npm run dev
```

### Run Tests

```bash
npm test
```

## Architecture

### Database Layer
- Uses PostgreSQL full-text search with GIN indexes
- `search_vector` columns on users, projects, activities, resources
- Trigger functions to auto-update search vectors

### Service Layer
- `SearchService`: Main search with PostgreSQL FTS
- `SearchFilterService`: Dynamic filter generation
- `SearchAnalyticsService`: Track search metrics
- `SearchCacheService`: Redis caching layer
- `SearchSuggestionService`: Autocomplete and suggestions
- `AdvancedSearchService`: Boolean, phrase, fuzzy search

### Cache Layer
- Redis for popular searches
- Redis for recent searches per user
- 5-minute TTL for search results

## API Endpoints

See the service code and integration tests for full endpoint details and request/response schemas.

## Performance

- Search query response time: < 200ms
- Autocomplete response time: < 50ms
- Cache hit rate target: > 70%
- Max concurrent requests: 100+

## License

MIT
