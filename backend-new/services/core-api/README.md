# Core API Service

The Core API service handles the main business logic for projects, activities, and resources.

## Features

- **Project Management**: Create, read, update, delete projects with visibility controls
- **Activity Management**: Hierarchical activity structure within projects
- **Resource Management**: Attach documents, images, videos, links, and tools to projects/activities
- **Team Management**: Manage team members
- **Search & Filtering**: Full-text search and advanced filtering capabilities
- **Access Control**: Role-based access control and visibility management

## Endpoints

### Projects

- `GET /api/v1/projects` - List all projects (with filters)
- `GET /api/v1/projects/:id` - Get project by ID
- `POST /api/v1/projects` - Create new project (requires auth)
- `PUT /api/v1/projects/:id` - Update project (requires auth)
- `DELETE /api/v1/projects/:id` - Delete project (requires auth)
- `PATCH /api/v1/projects/:id/visibility` - Update project visibility (requires auth)

### Activities

- `GET /api/v1/activities` - List all activities (with filters)
- `GET /api/v1/activities/:id` - Get activity by ID
- `POST /api/v1/activities` - Create new activity (requires auth)
- `PUT /api/v1/activities/:id` - Update activity (requires auth)
- `DELETE /api/v1/activities/:id` - Delete activity (requires auth)
- `PATCH /api/v1/activities/:id/visibility` - Update activity visibility (requires auth)
- `PATCH /api/v1/activities/:id/status` - Update activity status (requires auth)
- `GET /projects/:projectId/activities` - Get activities by project
- `POST /activities/:id/documents` - Add document to activity (requires auth)
- `DELETE /activities/:id/documents/:docId` - Remove document from activity (requires auth)
- `POST /activities/:id/schedule` - Update activity schedule (requires auth)
- `PUT /activities/:id/schedule` - Update activity schedule (requires auth)
- `POST /activities/:id/schedule/milestones` - Add milestone (requires auth)
- `PUT /activities/:id/schedule/milestones/:mid` - Update milestone (requires auth)
- `DELETE /activities/:id/schedule/milestones/:mid` - Delete milestone (requires auth)
- `POST /activities/:id/schedule/tasks` - Add task (requires auth)
- `PUT /activities/:id/schedule/tasks/:tid` - Update task (requires auth)
- `DELETE /activities/:id/schedule/tasks/:tid` - Delete task (requires auth)
- `PATCH /activities/:id/acl` - Update activity ACL (requires auth)
- `PATCH /activities/:id/assignment` - Update assignment (requires auth)
- `POST /activities/:id/assignments` - Add assignment (requires auth)
- `PATCH /activities/:id/assignments/masking` - Update assignment masking (requires auth)
- `PUT /activities/:id/assignment/status` - Update assignment status (requires auth)
- `DELETE /activities/:id/assignees/:assigneeId` - Remove assignment (requires auth)
- `PUT /activities/:id/assignees/:assigneeId` - Update assignee (requires auth)
- `POST /activities/:id/album` - Add album image (requires auth)
- `DELETE /activities/:id/album/:imageUrl` - Remove album image (requires auth)
- `PATCH /activities/:id/album/:imageUrl/cover` - Promote image to cover (requires auth)
- `POST /activities/:id/cover` - Upload cover image (requires auth)
- `GET /activities/:id/acl` - Get activity ACL
- `GET /activities/:id/assignments` - Get activity assignments
- `GET /activities/:id/comments` - Get activity comments
- `GET /activities/:id/feed` - Get activity feed
- `GET /activities/:id/popular` - Get popular activities
- `GET /activities/:id/users/:userId` - Get activities by user
- `GET /activities/:id/domain/:domain` - Get activities by domain
- `GET /activities/:id/documents` - Get activity documents
- `GET /activities/:id/assignees` - Get activity assignees
- `GET /activities/:id/attachments` - Get activity attachments
- `POST /activities/:id/attachments` - Add attachment (requires auth)
- `DELETE /activities/:id/attachments/:attachmentId` - Remove attachment (requires auth)
- `GET /activities/stats` - Get activity statistics
- `GET /activities/search` - Search activities
- `POST /activities/:id/duplicate` - Duplicate activity (requires auth)
- `POST /activities/:id/time-log` - Log time (requires auth)
- `GET /activities/:id/time-logs` - Get time logs
- `PUT /activities/:id/labor/:lid` - Update labor row (requires auth)
- `DELETE /activities/:id/labor/:lid` - Delete labor row (requires auth)

### Resources

- `GET /api/v1/resources` - List all resources (with filters)
- `GET /api/v1/resources/:id` - Get resource by ID
- `POST /api/v1/resources` - Create new resource (requires auth)
- `PUT /api/v1/resources/:id` - Update resource (requires auth)
- `DELETE /api/v1/resources/:id` - Delete resource (requires auth)
- `PATCH /api/v1/resources/:id/visibility` - Update resource visibility (requires auth)
- `PATCH /api/v1/resources/:id/status` - Update resource status (requires auth)
- `GET /projects/:projectId/resources` - Get resources by project
- `GET /activities/:activityId/resources` - Get resources by activity
- `POST /resources/:id/documents` - Add document to resource (requires auth)
- `DELETE /resources/:id/documents/:docId` - Remove document from resource (requires auth)
- `POST /resources/:id/documents/upload` - Upload documents to resource (requires auth)
- `POST /resources/:id/album` - Add album image (requires auth)
- `DELETE /resources/:id/album/:imageUrl` - Remove album image (requires auth)
- `POST /resources/:id/images/:filename` - Add image to resource (requires auth)
- `DELETE /resources/:id/images/:filename` - Remove image from resource (requires auth)
- `POST /resources/:id/images/upload` - Upload images to resource (requires auth)
- `POST /resources/:id/cover` - Update cover image (requires auth)
- `DELETE /resources/:id/cover` - Remove cover image (requires auth)
- `POST /resources/:id/users` - Add user to resource (requires auth)
- `DELETE /resources/:id/users/:userId` - Remove user from resource (requires auth)
- `PATCH /resources/:id/acl` - Update resource ACL (requires auth)
- `PATCH /resources/:id/assignment` - Update assignment (requires auth)
- `PATCH /resources/:id/assignments/masking` - Update assignment masking (requires auth)
- `PUT /resources/:id/assignment/status` - Update assignment status (requires auth)
- `PATCH /resources/:id/team/:memberId` - Update team member (requires auth)
- `PATCH /resources/:id/team/:memberId/masking` - Update team member masking (requires auth)
- `GET /resources/:id/feed` - Get resource feed
- `GET /resources/:id/popular` - Get popular resources
- `GET /resources/:id/users/:userId` - Get resources by user
- `GET /resources/:id/domain/:domain` - Get resources by domain
- `GET /resources/:id/documents` - Get resource documents
- `GET /resources/:id/acl` - Get resource ACL
- `GET /resources/:id/assignments` - Get resource assignments
- `GET /resources/:id/comments` - Get resource comments
- `GET /resources/:id/download` - Get download URL (requires auth)
- `POST /resources/:id/view` - Track resource view
- `DELETE /resources/:id/share/:userId` - Unshare resource (requires auth)
- `GET /resources/:id/shared` - Get shared resources (requires auth)
- `GET /resources/:id/stats` - Get resource statistics
- `GET /resources/:id/search` - Search resources
- `POST /resources/:id/duplicate` - Duplicate resource (requires auth)
- `GET /resources/:id/versions` - Get version history (requires auth)
- `POST /resources/:id/versions/:version/restore` - Restore version (requires auth)
- `GET /resources/:id/permissions` - Get permissions (requires auth)
- `GET /resources/:id/teams` - Get teams (requires auth)
- `GET /resources/:id/images` - Get images
- `POST /resources/:id/labor` - Add labor row (requires auth)
- `GET /resources/:id/labor` - Get labor rows
- `PUT /resources/:id/labor/:lid` - Update labor row (requires auth)
- `DELETE /resources/:id/labor/:lid` - Delete labor row (requires auth)

## Query Parameters

### Filtering

- `visibility` - Filter by visibility (public, private, hidden)
- `status` - Filter by status (draft, active, completed, archived)
- `search` - Full-text search query
- `creator_id` - Filter by creator
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20)

### Activity-specific

- `project_id` - Filter by project
- `parent_activity_id` - Filter by parent activity

### Resource-specific

- `type` - Filter by type (document, image, video, link, tool)
- `project_id` - Filter by project
- `activity_id` - Filter by activity

## Role Restrictions

Adding a member, or setting a `role`/`displayRole` on an assignment, through `POST /projects/:id/team`, `POST /projects/:id/invite`, `PATCH /projects/:id/team/:memberId`, `PATCH /projects/:id/assignment`, `POST /activities/:id/assignments`, `PATCH /activities/:id/assignment`, `PUT /activities/:id/assignees/:assigneeId`, `POST /resources/:id/users`, `PATCH /resources/:id/team/:memberId`, or `PATCH /resources/:id/assignment` rejects `creator` and the entity's main role with `403 ROLE_NOT_ALLOWED`:

- Project: `creator`, `owner` / `Project Owner` (and the Persian label `مالک پروژه`)
- Activity: `creator`, `coordinator`, `supplier`, `provider` (including Persian labels)
- Resource: `creator`, `provider`, `supplier` (including Persian labels)

Custom (`other`) roles matching these names in English or Persian are also rejected. Requests that keep a member's current role unchanged (for example, renaming a member) are allowed.

The frontend and backend role lists must stay identical. Check them with:

```bash
node scripts/check-role-rules-sync.mjs
```

## Development

### Install Dependencies

```bash
npm install
```

### Run Migrations

```bash
cd ../shared/database
npm run migrate
```

### Seed Database

```bash
cd ../shared/database
npm run seed
```

### Run Tests

```bash
npm run test
```

### Start Server

```bash
npm run dev
```

## Environment Variables

- `CORE_API_PORT` - Server port (default: 3002)
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - JWT secret key
- `CORS_ORIGIN` - CORS origin (default: *)

## Testing

The service includes a test script that verifies all CRUD operations:

```bash
npm run test:core
```

This will:
1. Create a test project
2. Create an activity within the project
3. Create a resource for the project/activity
4. Test all CRUD operations
5. Clean up test data

## Architecture

- **Controllers**: Handle HTTP requests and responses
- **Services**: Business logic and database operations
- **Validators**: Input validation using Joi
- **Middleware**: Authentication, validation, error handling
- **Types**: TypeScript type definitions

## Dependencies

- Express.js - Web framework
- pg - PostgreSQL client
- Joi - Validation
- JWT - Authentication
- Helmet - Security headers
- CORS - Cross-origin resource sharing
- Morgan - HTTP request logger
