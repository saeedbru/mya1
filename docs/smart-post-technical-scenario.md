# سناریوی فنی سیستم پست‌های هوشمند (Smart Posts) - نسخه نهایی

## ۱. قوانین انتشار پست (Publishing Rules)

### ۱.۱ پیش‌نیاز: ویزبیلیتی عمومی
**هر پستی تنها زمانی منتشر می‌شود که موجودیت والد در Access Settings دارای `visibility: 'public'` باشد.**

```typescript
// Check before any post creation/update
async function canPublishPost(entity: Entity): Promise<boolean> {
  return entity.visibility === 'public' && entity.deleted_at === null;
}
```

### ۱.۲ رویدادهای مجاز انتشار پست

| رویداد | نوع پست | توضیح |
|---------|---------|-------|
| **Entity Created** | `create` | پست جدید برای موجودیت |
| **Cover Image Added/Changed/Deleted** | `update` | آپدیت پست موجود با `last_known_type: 'cover_changed'` |
| **Media Added/Changed/Deleted** | `update` | آپدیت پست موجود با `last_known_type: 'media_changed'` |
| **Resource Status → For Sale** | `update` | آپدیت پست موجود با `last_known_type: 'resource_for_sale'` |

### ۱.۳ رویدادهای **غیرمجاز** (بدون پست)
- آپدیت توضیحات، وضعیت، تاریخ‌ها، تیم، برنامه زمانی، وظیفه‌ها، نقاط عطف
- افزودن/حذف عضو تیم
- افزودن/حذف سند
- تغییر ACL، Assignment، Metadata
- هر تغییر دیگر در فیلدهای موجودیت

این به‌روزرسانی‌ها پست جدیدی ایجاد نمی‌کنند، اما snapshot فیلدهای `entity_data` پست‌های مرتبط موجود را تازه‌سازی می‌کنند. مدیای snapshot از آلبوم انتیتی و فایل‌های مرتبط در `media_files` جمع می‌شود؛ همگام‌سازی پس از ثبت مدیا/کاور و پیش از پاسخ API انجام می‌شود. در منابع، حتی endpoint بارگذاری مستقیم مدیا نیز پس از ثبت فایل، پست مرتبط را همگام می‌کند.

---

## ۲. نقش اصلی و تایید (Primary Role & Approval)

### ۲.۱ نقش اصلی به تفکیک موجودیت

| موجودیت | نقش اصلی (Primary Role) | کلید در دیتابیس |
|----------|------------------------|----------------|
| **Project** | مالک پروژه (Project Owner) | `team[?role=='Project Owner'].userId` |
| **Activity** | هماهنگ‌کننده (Coordinator) | `coordinator_id` یا `metadata.coordinator_id` |
| **Resource** | تأمین‌کننده (Provider) | `users[?role=='provider'].userId` |

### ۲.۲ فرآیند تایید (Approval Flow)

```
┌────────────────────────────────────────────────────────────────────┐
│                    POST CREATION / UPDATE FLOW                     │
├────────────────────────────────────────────────────────────────────┤
│                                                                    │
│  1. Entity Event Triggered                                        │
│       │                                                           │
│       ▼                                                           │
│  2. Check: entity.visibility === 'public'?                        │
│       │ No ──▶ SKIP (no post)                                     │
│       ▼ Yes                                                       │
│  3. Determine Primary Role User ID                                │
│       │                                                           │
│       ▼                                                           │
│  4. Create Post with status: 'pending_approval'                   │
│       │                                                           │
│       ▼                                                           │
│  5. Notify Primary Role (Inbox + Push + Email)                    │
│       │                                                           │
│       ▼                                                           │
│  6. Primary Role Actions:                                         │
│       ├─ APPROVE  ──▶ Post.status = 'active', published_at = NOW  │
│       ├─ REJECT   ──▶ Post.status = 'rejected', deleted_at = NOW  │
│       └─ DELETE   ──▶ Post.status = 'deleted', deleted_at = NOW   │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

### ۲.۳ وضعیت‌های پست (Post Status)

```sql
CONSTRAINT valid_status CHECK (status IN (
  'draft',              -- پیش‌نویس (کاربری)
  'pending_approval',   -- در انتظار تایید نقش اصلی
  'active',             -- تایید و منتشر شده
  'rejected',           -- رد شده توسط نقش اصلی
  'archived',           -- بایگانی شده
  'deleted'             -- حذف شده (soft delete)
))
```

---

## ۳. مدل داده به‌روزرسانی شده

### ۳.۱ جدول `posts` - فیلدهای جدید

```sql
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) DEFAULT 'pending_approval';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Index for approval queries
CREATE INDEX idx_posts_approval ON posts(approval_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_primary_role ON posts(entity_type, entity_id, approval_status) WHERE deleted_at IS NULL;
```

### ۳.۲ Post Entity Data (JSONB) - ساختار یکپارچه

```json
{
  "title": "Entity Title",
  "name": "Entity Name", 
  "servicename": "Service Name",
  "cover_image_url": "https://...",
  "media_urls": ["url1", "url2"],
  "resource_status": "for_sale",          // Only for resources
  "primary_role": {
    "role": "owner|coordinator|provider",
    "user_id": "uuid",
    "name": "John Doe"
  }
}
```

---

## ۴. SmartPostService - منطق به‌روزرسانی شده

### ۴.۱ متد اصلی: `upsertEntityPost`

```typescript
// backend-new/services/core-api/src/services/smart-post.service.ts

interface PostTriggerEvent {
  type: 'entity_created' | 'cover_changed' | 'media_changed' | 'resource_for_sale';
  entityData: any;
  changeDetails?: ChangeDetails;
}

async upsertEntityPost(event: PostTriggerEvent): Promise<Post | null> {
  const { type, entityData, changeDetails } = event;
  
  // 1. Check visibility
  if (!await this.isEntityPublic(entityData)) {
    console.log(`Entity ${entityData.id} not public, skipping post`);
    return null;
  }

  // 2. Get primary role user
  const primaryRoleUserId = await this.getPrimaryRoleUserId(entityData);
  if (!primaryRoleUserId) {
    console.warn(`No primary role found for entity ${entityData.id}`);
    return null;
  }

  // 3. Determine post type and check if should create/update
  const entityType = this.getEntityType(entityData); // 'project' | 'activity' | 'resource'
  const entityId = entityData.id;
  
  const existingPost = await this.findExistingPost(entityType, entityId);
  
  if (type === 'entity_created') {
    if (existingPost) {
      console.log(`Post already exists for ${entityType}:${entityId}`);
      return existingPost;
    }
    return this.createPendingPost(entityData, primaryRoleUserId, 'created');
  }

  // For updates: only proceed if post exists and is active/pending
  if (!existingPost || existingPost.status === 'deleted') {
    return null; // No post to update
  }

  if (type === 'cover_changed') {
    return this.updatePostContent(existingPost, entityData, primaryRoleUserId, 'cover_changed');
  }
  
  if (type === 'media_changed') {
    return this.updatePostContent(existingPost, entityData, primaryRoleUserId, 'media_changed');
  }

  if (type === 'resource_for_sale') {
    return this.updatePostContent(existingPost, entityData, primaryRoleUserId, 'resource_for_sale');
  }

  return null; // Other changes don't trigger posts
}
```

### ۴.۲ ایجاد پست در حالت انتظار تایید

```typescript
private async createPendingPost(
  entityData: any, 
  primaryRoleUserId: string, 
  triggerType: string
): Promise<Post> {
  const author = await this.resolveAuthor(entityData.creator_id || primaryRoleUserId, entityData);
  const context = await this.resolveEntityContext(entityData);
  const content = this.generateContent('entity_created', entityData, context);
  const mediaUrls = await this.resolveMediaUrls(entityData, context);

  const postData = {
    user_id: author.id,                    // Creator of entity
    type: this.getPostType(entityData),    // 'project_created' | 'activity_created' | 'resource_added'
    content: content.en,
    content_fa: content.fa,
    content_en: content.en,
    media_urls: mediaUrls,
    cover_image_url: entityData.cover_image_url || null,
    visibility: 'public',
    allow_comments: true,
    status: 'pending_approval',            // KEY: Not active yet
    approval_status: 'pending_approval',
    author: { ...author, primaryRole: true }, // Mark as primary role
    entity_id: entityData.id,
    entity_type: this.getEntityType(entityData),
    project_id: context.project?.id,
    project_name: context.projectName,
    activity_id: context.activity?.id,
    activity_name: context.activityName,
    entity_data: JSON.stringify(this.buildEntityData(entityData, context)),
    last_known_type: triggerType,
    metadata: {
      triggerType,
      requiresApproval: true,
      primaryRoleUserId
    }
  };

  const result = await this.db.query(
    `INSERT INTO posts (...) VALUES (...) RETURNING *`,
    [...Object.values(postData)]
  );

  const post = result.rows[0];
  
  // Create version
  await this.savePostVersion(post.id, post, 'created', author.id);
  
  // Notify primary role
  await this.notifyPrimaryRoleForApproval(post, primaryRoleUserId);
  
  return post;
}
```

### ۴.۳ آپدیت پست موجود

```typescript
private async updatePostContent(
  existingPost: Post,
  entityData: any,
  primaryRoleUserId: string,
  triggerType: 'cover_changed' | 'media_changed' | 'resource_for_sale'
): Promise<Post> {
  // If post was rejected, don't auto-reactivate - require new approval
  if (existingPost.approval_status === 'rejected') {
    // Create new pending post instead of updating
    return this.createPendingPost(entityData, primaryRoleUserId, triggerType);
  }

  const author = await this.resolveAuthor(primaryRoleUserId, entityData);
  const context = await this.resolveEntityContext(entityData);
  const content = this.generateContent(triggerType, entityData, context);
  const mediaUrls = await this.resolveMediaUrls(entityData, context);

  const result = await this.db.query(
    `UPDATE posts SET 
       content = $1, content_fa = $2, content_en = $3,
       media_urls = $4, cover_image_url = $5,
       entity_data = $6, last_known_type = $7,
       updated_at = NOW()
     WHERE id = $8 RETURNING *`,
    [
      content.en, content.fa, content.en,
      JSON.stringify(mediaUrls),
      entityData.cover_image_url || null,
      JSON.stringify(this.buildEntityData(entityData, context)),
      triggerType,
      existingPost.id
    ]
  );

  const updatedPost = result.rows[0];
  await this.savePostVersion(updatedPost.id, updatedPost, triggerType, primaryRoleUserId);
  
  // If post was active, notify primary role of update
  if (updatedPost.approval_status === 'approved') {
    await this.notifyPrimaryRoleOfUpdate(updatedPost, primaryRoleUserId, triggerType);
  }

  return updatedPost;
}
```

### ۴.۴ Helper Methods

```typescript
// Check entity visibility
private async isEntityPublic(entityData: any): Promise<boolean> {
  const entityType = this.getEntityType(entityData);
  const table = entityType === 'project' ? 'projects' : 
                entityType === 'activity' ? 'activities' : 'resources';
  
  const result = await this.db.query(
    `SELECT visibility FROM ${table} WHERE id = $1 AND deleted_at IS NULL`,
    [entityData.id]
  );
  return result.rows[0]?.visibility === 'public';
}

// Get primary role user ID
private async getPrimaryRoleUserId(entityData: any): Promise<string | null> {
  const entityType = this.getEntityType(entityData);
  
  if (entityType === 'project') {
    // Project Owner from team
    const project = await this.db.query('SELECT team FROM projects WHERE id = $1', [entityData.id]);
    const team = project.rows[0]?.team || [];
    const owner = team.find((m: any) => m.role === 'Project Owner');
    return owner?.userId || owner?.id || null;
  }
  
  if (entityType === 'activity') {
    // Coordinator
    const activity = await this.db.query(
      'SELECT coordinator_id, metadata FROM activities WHERE id = $1', 
      [entityData.id]
    );
    const meta = activity.rows[0]?.metadata || {};
    return activity.rows[0]?.coordinator_id || meta.coordinator_id || null;
  }
  
  if (entityType === 'resource') {
    // Provider from users array
    const resource = await this.db.query('SELECT users FROM resources WHERE id = $1', [entityData.id]);
    const users = resource.rows[0]?.users || [];
    const provider = users.find((u: any) => u.role === 'provider');
    return provider?.userId || null;
  }
  
  return null;
}

// Find existing active/pending post for entity
private async findExistingPost(entityType: string, entityId: string): Promise<Post | null> {
  const result = await this.db.query(
    `SELECT * FROM posts 
     WHERE entity_type = $1 AND entity_id = $2 
     AND deleted_at IS NULL 
     AND status IN ('pending_approval', 'active')
     ORDER BY created_at DESC LIMIT 1`,
    [entityType, entityId]
  );
  return result.rows[0] || null;
}
```

---

## ۵. Approval API Endpoints

### ۵.۱ Primary Role Actions

```yaml
# Base: /api/v1/posts/approval

POST   /posts/:id/approve        # Primary role approves post
POST   /posts/:id/reject         # Primary role rejects post  
POST   /posts/:id/delete-by-owner # Primary role deletes published post
GET    /posts/pending-approval   # List posts pending my approval
```

### ۵.۲ Request/Response

```typescript
// POST /posts/:id/approve
// Auth: Primary Role User
{
  // No body needed
}

// Response 200
{
  "id": "post-uuid",
  "status": "active",
  "approval_status": "approved",
  "approved_by": "user-uuid",
  "approved_at": "2026-01-15T10:30:00Z",
  "published_at": "2026-01-15T10:30:00Z"
}

// POST /posts/:id/reject
{
  "reason": "محتوای نامناسب" // optional
}

// POST /posts/:id/delete-by-owner
// Only works if approval_status === 'approved'
```

---

## ۶. اعلان‌ها (Notifications)

### ۶.۱ رویدادهای اعلان

| رویداد | گیرنده | قالب |
|---------|--------|------|
| `post_pending_approval` | نقش اصلی | «پست پروژه «آلفا» نیاز به تایید شما دارد» |
| `post_approved` | نویسنده موجودیت + اعضا | «پست شما تایید و منتشر شد» |
| `post_rejected` | نویسنده موجودیت | «پست شما رد شد: [دلیل]» |
| `post_updated_approved` | نقش اصلی | «پست پروژه «آلفا» به‌روزرسانی شد» |
| `post_deleted_by_owner` | نویسنده موجودیت | «پست شما توسط مالک حذف شد» |

---

## ۷. تغییرات در سرویس‌های موجودیت (Entity Services)

### ۷.۱ ProjectService - نقاط تماس

```typescript
// backend-new/services/core-api/src/services/project.service.ts

async create(data, creatorId): Promise<Project> {
  const project = await this.db.insert(...);
  
  // Trigger smart post - ONLY if public
  if (project.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'entity_created',
      entityData: project
    }).catch(() => {});
  }
  return project;
}

async updateCoverImage(projectId, coverUrl, uploadedBy): Promise<Project> {
  const project = await this.updateCover(projectId, coverUrl);
  
  // Trigger post update for cover change (add/change)
  if (project.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: project,
      changeDetails: { actor: uploadedBy }
    }).catch(() => {});
  }
  return project;
}

async removeCoverImage(projectId): Promise<Project> {
  const project = await this.removeCover(projectId);
  
  // Trigger post update for cover deletion
  if (project.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: project
    }).catch(() => {});
  }
  return project;
}

async updateImageAlbum(projectId, newAlbum): Promise<Project> {
  const project = await this.updateAlbum(projectId, newAlbum);
  
  // Trigger post update for media change (add/change/remove)
  if (project.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'media_changed',
      entityData: project
    }).catch(() => {});
  }
  return project;
}
// REMOVE: All other smartPostService calls for team, schedule, tasks, documents, etc.
```

### ۷.۲ ActivityService - نقاط تماس

```typescript
// backend-new/services/core-api/src/services/activity.service.ts

async create(data, creatorId): Promise<Activity> {
  const activity = await this.db.insert(...);
  
  if (activity.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'entity_created',
      entityData: activity
    }).catch(() => {});
  }
  return activity;
}

async updateCoverImage(activityId, coverUrl, uploadedBy): Promise<Activity> {
  const activity = await this.updateCover(activityId, coverUrl);
  
  if (activity.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: activity,
      changeDetails: { actor: uploadedBy }
    }).catch(() => {});
  }
  return activity;
}

async removeCoverImage(activityId): Promise<Activity> {
  const activity = await this.removeCover(activityId);
  
  if (activity.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: activity
    }).catch(() => {});
  }
  return activity;
}

async updateImageAlbum(activityId, newAlbum): Promise<Activity> {
  const activity = await this.updateAlbum(activityId, newAlbum);
  
  if (activity.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'media_changed',
      entityData: activity
    }).catch(() => {});
  }
  return activity;
}
// REMOVE: Other smartPostService calls
```

### ۷.۳ ResourceService - نقاط تماس

```typescript
// backend-new/services/core-api/src/services/resource.service.ts

async create(data, creatorId): Promise<Resource> {
  const resource = await this.db.insert(...);
  
  if (resource.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'entity_created',
      entityData: resource
    }).catch(() => {});
  }
  return resource;
}

async updateCoverImage(resourceId, coverUrl, uploadedBy): Promise<Resource> {
  const resource = await this.updateCover(resourceId, coverUrl);
  
  if (resource.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: resource,
      changeDetails: { actor: uploadedBy }
    }).catch(() => {});
  }
  return resource;
}

async removeCoverImage(resourceId): Promise<Resource> {
  const resource = await this.removeCover(resourceId);
  
  if (resource.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'cover_changed',
      entityData: resource
    }).catch(() => {});
  }
  return resource;
}

async updateImageAlbum(resourceId, newAlbum): Promise<Resource> {
  const resource = await this.updateAlbum(resourceId, newAlbum);
  
  if (resource.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'media_changed',
      entityData: resource
    }).catch(() => {});
  }
  return resource;
}

async updateStatus(resourceId, status: string): Promise<Resource> {
  const resource = await this.db.updateStatus(resourceId, status);
  
  // Special: Resource becomes For Sale
  if (status === 'for_sale' && resource.visibility === 'public') {
    this.smartPostService.upsertEntityPost({
      type: 'resource_for_sale',
      entityData: resource
    }).catch(() => {});
  }
  return resource;
}
// REMOVE: Other smartPostService calls
```

---

## ۸. Content Templates (i18n Keys)

### ۸.۱ Keys مورد نیاز

```json
// shared/i18n/en.json
{
  "smartPost": {
    "entity_created": {
      "project": "New project created: {{projectName}}",
      "activity": "New activity created: {{activityName}}",
      "resource": "New resource added: {{resourceLabel}}"
    },
    "cover_changed": "Cover image updated",
    "media_changed": "Media updated",
    "resource_for_sale": "Resource now for sale: {{resourceLabel}}",
    
    "approval": {
      "pending_title": "Post pending your approval",
      "pending_message": "Post for {{entityType}} \"{{entityName}}\" needs your approval",
      "approved_title": "Post approved",
      "approved_message": "Your post for {{entityType}} \"{{entityName}}\" has been approved and published",
      "rejected_title": "Post rejected",
      "rejected_message": "Your post for {{entityType}} \"{{entityName}}\" was rejected: {{reason}}",
      "deleted_title": "Post deleted by owner",
      "deleted_message": "Your post for {{entityType}} \"{{entityName}}\" was deleted by the primary role"
    }
  }
}
```

### ۸.۲ Generate Content Logic

```typescript
private generateContent(type: string, entityData: any, context: Context): {fa: string, en: string} {
  const entityType = this.getEntityType(entityData); // 'project' | 'activity' | 'resource'
  const entityName = entityData.projectname || entityData.title || entityData.name || entityData.servicename || '';
  
  const templates = {
    entity_created: {
      project: { fa: `پروژه «${entityName}» ایجاد شد`, en: `Project "${entityName}" created` },
      activity: { fa: `فعالیت «${entityName}» ایجاد شد`, en: `Activity "${entityName}" created` },
      resource: { fa: `منبع «${entityName}» اضافه شد`, en: `Resource "${entityName}" added` }
    },
    cover_changed: { fa: 'تصویر کاور به‌روزرسانی شد', en: 'Cover image updated' },
    media_changed: { fa: 'مدیا به‌روزرسانی شد', en: 'Media updated' },
    resource_for_sale: { fa: `منبع «${entityName}» برای فروش در دسترس است`, en: `Resource "${entityName}" is now for sale` }
  };

  const template = templates[type]?.[entityType] || templates[type];
  return template || { fa: '', en: '' };
}
```

---

## ۹. Migration Plan

### Phase 1: Database (Week 1)
- [ ] Add approval columns to `posts` table
- [ ] Add indexes for approval queries
- [ ] Migrate existing posts: set `approval_status = 'approved'` for active posts

### Phase 2: SmartPostService (Week 2)
- [ ] Refactor `upsertEntityPost` to accept `PostTriggerEvent`
- [ ] Implement `getPrimaryRoleUserId` for each entity type
- [ ] Implement `isEntityPublic` check
- [ ] Create `createPendingPost` and `updatePostContent`
- [ ] Add notification integration

### Phase 3: Entity Services (Week 3)
- [ ] ProjectService: Keep only create, cover, media album calls
- [ ] ActivityService: Keep only create, cover, media album calls
- [ ] ResourceService: Keep only create, cover, media album, status→for_sale calls
- [ ] Remove all other smartPostService calls

### Phase 4: Approval API (Week 4)
- [ ] POST /approve, /reject, /delete-by-owner
- [ ] GET /pending-approval
- [ ] Authorization middleware for primary role

### Phase 5: Frontend (Week 5)
- [ ] Approval dashboard for primary roles
- [ ] Post card shows approval status badge
- [ ] Notification integration
- [ ] Real-time updates for approval status changes

---

## ۱۰. خلاصه قوانین نهایی (Final Rules Summary)

| شرط | نتیجه |
|------|-------|
| Entity visibility ≠ 'public' | **هیچ پستی ایجاد/آپدیت نمی‌شود** |
| Entity Created + Public | **پست `pending_approval` ایجاد شود** |
| Cover Added/Changed/Deleted + Public + Post Exists | **پست آپدیت شود (`last_known_type: cover_changed`)** |
| Media Added/Changed/Deleted + Public + Post Exists | **پست آپدیت شود (`last_known_type: media_changed`)** |
| Resource Status → 'for_sale' + Public + Post Exists | **پست آپدیت شود (`last_known_type: resource_for_sale`)** |
| Other Changes | **هیچ پستی ایجاد/آپدیت نمی‌شود** |
| Primary Role Approves | **Post.status = 'active', published_at = NOW** |
| Primary Role Rejects | **Post.status = 'rejected', deleted_at = NOW** |
| Primary Role Deletes (approved post) | **Post.status = 'deleted', deleted_at = NOW** |
| Post Rejected + New Trigger | **پست جدید `pending_approval` ایجاد شود** (نه آپدیت پست ردشده) |

---

## ۱۱. حذف کدهای اضافی (Cleanup)

### در ProjectService - حذف این فراخوانی‌ها:
- `team_member_added`, `team_member_removed`
- `document_added`, `document_removed`
- `schedule_updated`
- `milestone_added/updated/removed`
- `task_added/updated/removed`

### در ActivityService - حذف این فراخوانی‌ها:
- تمام فراخوانی‌ها به جز `create`, `cover_changed`, `media_changed`

### در ResourceService - حذف این فراخوانی‌ها:
- تمام فراخوانی‌ها به جز `create`, `cover_changed`, `media_changed`, `resource_for_sale`

این سناریو اکنون **تکنیکال، دقیق و قابل پیاده‌سازی** است.