# A1 Platform Frontend

Modern React frontend for the A1 Platform with TypeScript, Vite, and Material UI.

## Tech Stack

- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **State Management**: Zustand
- **Data Fetching**: React Query (TanStack Query)
- **Routing**: React Router v6
- **UI Library**: Material UI (MUI)
- **Forms**: React Hook Form + Yup
- **Internationalization**: i18next
- **Maps**: Leaflet + React Leaflet
- **Testing**: Vitest + Playwright

## Project Structure

```
src/
├── app/              # Application shell and providers
│   ├── providers/    # Context providers (Theme, I18n, Query, etc.)
│   └── routes/       # Route configuration
├── features/         # Feature-based modules
│   ├── auth/          # Authentication
│   ├── projects/     # Project management
│   ├── activities/   # Activity management
│   ├── resources/    # Resource management
│   └── users/        # User management
├── shared/           # Shared components and utilities
│   ├── components/   # Reusable UI components
│   ├── hooks/        # Custom React hooks
│   ├── services/     # API services
│   ├── utils/        # Utility functions
│   └── types/        # TypeScript types
├── store/            # Global state (Zustand)
├── config/           # Configuration files
└── styles/           # Global styles
```

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start development server
npm run dev
```

The application will be available at `http://localhost:3000`.

## Development

### Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

### Testing

```bash
# Run unit tests
npm test

# Run tests with UI
npm run test:ui

# Run E2E tests
npm run test:e2e
```

### Linting & Formatting

```bash
# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run type-check
```

## Features

### Authentication
- Login with email/password
- Multi-factor authentication (MFA)
- Password reset
- Session management

### Projects
- Create, edit, delete projects
- Project visibility management
- ACL (Access Control Lists)
- Team management

### Activities
- Activity management
- Task scheduling
- Resource assignment
- Progress tracking

### Resources
- File upload and management
- Resource categorization
- Access control
- Preview and download

### Users
- User profile management
- Role assignments
- Permission management
- Activity feed

## State Management

We use Zustand for global state management:

```typescript
import { useStore } from '@store';

function MyComponent() {
  const { user, login, logout } = useStore();
  // ...
}
```

## Data Fetching

We use React Query for server state:

```typescript
import { useProjects } from '@features/projects';

function ProjectsList() {
  const { data, isLoading, error } = useProjects();
  // ...
}
```

## Routing

Routes are defined in `src/app/routes/`:

```typescript
// Example route structure
export const projectsRoutes: RouteObject[] = [
  {
    path: 'projects',
    children: [
      { index: true, element: <ProjectsList /> },
      { path: ':id', element: <ProjectDetails /> }
    ]
  }
];
```

## Internationalization

We use i18next for internationalization:

```typescript
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t } = useTranslation();
  return <h1>{t('welcome')}</h1>;
}
```

## Environment Variables

See `.env.example` for all available environment variables.

## Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## Contributing

1. Create a feature branch
2. Make your changes
3. Write tests
4. Submit a pull request

## License

MIT
