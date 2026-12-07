# سناریوی جامع سیستم پست‌های هوشمند (Smart Posts) - نسخه حرفه‌ای و دوزبانه

## ۱. معماری کلی و اهداف

### ۱.۱ اهداف استراتژیک
- **یکپارچگی**: یک پست واحد برای هر موجودیت (Project/Activity/Resource) در هر لحظه
- **دوزبانه کامل**: تولید و ذخیره محتوای فارسی و انگلیسی جداگانه با کیفیت ترجمه بالا
- **استانداردسازی**: فرمت واحد برای تمام پست‌های اتوماتیک با متغیرهای قابل تعویض
- **تعامل‌پذیری**: لایک، کامنت، اشتراک‌گذاری، بوکمارک روی همه نوع پست‌ها
- **تاریخچه کامل**: نسخه‌بندی (Versioning) هر تغییر با امکان مقایسه
- **Real-time**: به‌روزرسانی فوری UI از طریق WebSocket/SSE

### ۱.۲ موجودیت‌های مشارکت‌کننده
| موجودیت | سرویس مالک | رویدادهای پست‌ساز |
|----------|------------|-------------------|
| Project | ProjectService | created, updated, deleted, media_added, media_removed, media_changed, cover_changed, cover_removed, team_member_added, team_member_removed, document_added, schedule_updated, milestone_added/updated/removed, task_added/updated/removed |
| Activity | ActivityService | created, updated, deleted, media_added, media_removed, cover_changed, cover_removed |
| Resource | ResourceService | added, updated, deleted, media_added, media_removed, cover_changed, cover_removed |
| Post (User) | PostService | created, updated, deleted (پست‌های کاربری مستقیم) |

---

## ۲. مدل داده و اسکیمای دیتابیس

### ۲.۱ جدول اصلی: `posts`

```sql
CREATE TABLE posts (
    -- Identity
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Content (Bilingual)
    content TEXT NOT NULL,              -- Fallback (English)
    content_fa TEXT NOT NULL,           -- Persian (RTL)
    content_en TEXT NOT NULL,           -- English (LTR)
    
    -- Media
    media_urls JSONB DEFAULT '[]'::jsonb,  -- [{url, type, caption_fa, caption_en, order}]
    cover_image_url TEXT,
    
    -- Engagement Counters (Denormalized for performance)
    likes_count INTEGER DEFAULT 0,
    comments_count INTEGER DEFAULT 0,
    shares_count INTEGER DEFAULT 0,
    bookmarks_count INTEGER DEFAULT 0,
    views_count INTEGER DEFAULT 0,
    
    -- Classification
    type VARCHAR(50) NOT NULL,          -- 'project_created', 'activity_updated', 'user_post', etc.
    last_known_type VARCHAR(50),        -- Latest event type for smart posts
    post_category VARCHAR(20) DEFAULT 'auto', -- 'auto' | 'user' | 'system' | 'announcement'
    
    -- Settings
    visibility VARCHAR(20) DEFAULT 'public',  -- 'public' | 'private' | 'followers' | 'team'
    allow_comments BOOLEAN DEFAULT true,
    allow_shares BOOLEAN DEFAULT true,
    pinned BOOLEAN DEFAULT false,
    status VARCHAR(20) DEFAULT 'active',      -- 'draft' | 'active' | 'archived' | 'deleted'
    
    -- Entity Linking (Polymorphic)
    entity_id UUID,
    entity_type VARCHAR(50),            -- 'project' | 'activity' | 'resource' | 'user'
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    project_name TEXT,
    activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
    activity_name TEXT,
    
    -- Author Snapshot (Denormalized at creation time)
    author JSONB NOT NULL DEFAULT '{}'::jsonb,  -- {id, username, name, email, avatar, avatarThumb, role, type}
    
    -- Structured Entity Data (for rich cards)
    entity_data JSONB DEFAULT '{}'::jsonb,  -- {title, name, servicename, cover_image_url, media_urls[], metadata}
    
    -- Extensibility
    metadata JSONB DEFAULT '{}'::jsonb,     -- Custom fields, SEO, OpenGraph, etc.
    tags VARCHAR(255)[],
    mentions UUID[],
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT valid_visibility CHECK (visibility IN ('public', 'private', 'followers', 'team')),
    CONSTRAINT valid_status CHECK (status IN ('draft', 'active', 'archived', 'deleted')),
    CONSTRAINT valid_category CHECK (post_category IN ('auto', 'user', 'system', 'announcement'))
);

-- Indexes
CREATE INDEX idx_posts_user_id ON posts(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_entity ON posts(entity_type, entity_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_type ON posts(type) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_created_at ON posts(created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_visibility ON posts(visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_status ON posts(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_pinned ON posts(pinned, created_at DESC) WHERE deleted_at IS NULL AND pinned = true;
CREATE INDEX idx_posts_project ON posts(project_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_activity ON posts(activity_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_posts_search ON posts USING GIN(to_tsvector('simple', content_fa || ' ' || content_en)) WHERE deleted_at IS NULL;
```

### ۲.۲ جدول تاریخچه: `post_versions`

```sql
CREATE TABLE post_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    
    -- Full snapshot at this version
    content TEXT,
    content_fa TEXT,
    content_en TEXT,
    media_urls JSONB DEFAULT '[]'::jsonb,
    cover_image_url TEXT,
    tags JSONB DEFAULT '[]'::jsonb,
    mentions JSONB DEFAULT '[]'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
    entity_data JSONB DEFAULT '{}'::jsonb,
    author JSONB DEFAULT '{}'::jsonb,
    
    -- Change tracking
    change_type VARCHAR(50) NOT NULL,  -- 'created' | 'updated' | 'entity_updated' | 'media_changed' | 'cover_changed' | 'deleted' | 'restored'
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    change_summary JSONB,              -- {fields: [], description_fa, description_en}
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_post_versions_unique ON post_versions(post_id, version);
CREATE INDEX idx_post_versions_post ON post_versions(post_id, version DESC);
```

### ۲.۳ جداول تعاملات (Interactions)

```sql
-- Likes
CREATE TABLE likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,   -- 'post' | 'comment' | 'project' | 'activity' | 'resource'
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(entity_type, entity_id, user_id)
);
CREATE INDEX idx_likes_entity ON likes(entity_type, entity_id);
CREATE INDEX idx_likes_user ON likes(user_id, created_at DESC);

-- Comments (Threaded)
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,   -- 'post' | 'project' | 'activity' | 'resource'
    entity_id UUID NOT NULL,
    post_id UUID REFERENCES posts(id) ON DELETE CASCADE,  -- Nullable, for direct post comments
    parent_id UUID REFERENCES comments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    content_fa TEXT,                    -- Optional bilingual comment
    content_en TEXT,
    likes_count INTEGER DEFAULT 0,
    liked_by JSONB DEFAULT '[]'::jsonb, -- Denormalized for feed performance
    is_edited BOOLEAN DEFAULT false,
    edited_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_comments_entity ON comments(entity_type, entity_id, created_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_post ON comments(post_id, created_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_parent ON comments(parent_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_user ON comments(user_id, created_at DESC);

-- Shares
CREATE TABLE shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_user_email VARCHAR(255),
    share_method VARCHAR(20) DEFAULT 'direct', -- 'direct' | 'link' | 'social' | 'email'
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_shares_entity ON shares(entity_type, entity_id);

-- Bookmarks
CREATE TABLE bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_email VARCHAR(255) NOT NULL,
    folder VARCHAR(100) DEFAULT 'default',
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(entity_type, entity_id, user_id)
);
CREATE INDEX idx_bookmarks_user ON bookmarks(user_id, created_at DESC);

-- Views (for analytics)
CREATE TABLE post_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ip_hash VARCHAR(64),
    user_agent TEXT,
    referrer TEXT,
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_post_views_post ON post_views(post_id, created_at DESC);
CREATE INDEX idx_post_views_user ON post_views(user_id, created_at DESC);
```

---

## ۳. ساختار محتوای استاندارد پست‌های اتوماتیک

### ۳.۱ الگوهای پیام (Message Templates)

تمام پست‌های اتوماتیک از سیستم i18n با قالب‌های استاندارد استفاده می‌کنند:

```typescript
// backend-new/shared/i18n/en.json - smartPost section
{
  "smartPost": {
    // Entity Lifecycle
    "project_created": "New project created: {{projectName}}",
    "project_updated": "Project updated: {{projectName}}",
    "project_deleted": "Project deleted: {{projectName}}",
    
    "activity_created": "New activity created: {{activityName}}",
    "activity_created_to_project": "Activity \"{{activityName}}\" added to project \"{{projectName}}\"",
    "activity_updated": "Activity updated: {{activityName}}",
    "activity_updated_in_project": "Activity \"{{activityName}}\" in project \"{{projectName}}\" updated",
    "activity_deleted": "Activity deleted: {{activityName}}",
    "activity_deleted_from_project": "Activity \"{{activityName}}\" removed from project \"{{projectName}}\"",
    
    "resource_added": "{{resourceLabel}} added",
    "resource_added_to_project": "{{resourceLabel}} added to project \"{{projectName}}\"",
    "resource_added_to_activity": "{{resourceLabel}} added to activity \"{{activityName}}\"",
    "resource_added_to_activity_project": "{{resourceLabel}} added to activity \"{{activityName}}\" in project \"{{projectName}}\"",
    "resource_updated": "{{resourceLabel}} updated",
    "resource_deleted": "{{resourceLabel}} deleted",
    
    // Media & Cover
    "media_added": "Media added",
    "media_added_to_project": "Media added to project \"{{projectName}}\"",
    "media_added_to_activity": "Media added to activity \"{{activityName}}\"",
    "media_removed": "Media removed",
    "media_removed_from_project": "Media removed from project \"{{projectName}}\"",
    "media_removed_from_activity": "Media removed from activity \"{{activityName}}\"",
    "media_changed": "Media changed",
    "media_changed_in_project": "Media changed in project \"{{projectName}}\"",
    "media_changed_in_activity": "Media changed in activity \"{{activityName}}\"",
    
    "cover_changed": "Cover image updated",
    "cover_removed": "Cover image removed",
    
    // Team & Assignments
    "team_member_added": "{{actor}} added as {{role}}",
    "team_member_removed": "{{actor}} removed",
    "document_added": "Document \"{{documentTitle}}\" added by {{actor}}",
    "document_added_no_title": "Document added by {{actor}}",
    "document_removed": "Document removed by {{actor}}",
    
    // Schedule & Tasks
    "schedule_updated": "Schedule updated by {{actor}}",
    "milestone_added": "Milestone added by {{actor}}",
    "milestone_updated": "Milestone updated by {{actor}}",
    "milestone_removed": "Milestone removed by {{actor}}",
    "task_added": "Task added by {{actor}}",
    "task_updated": "Task updated by {{actor}}",
    "task_removed": "Task removed by {{actor}}",
    
    // Field Changes
    "field_updated": "{{field}} updated by {{actor}}",
    "field_updated_no_field": "Updated by {{actor}}",
    
    // Labels
    "resource_label": "Resource",
    "resource_label_deliverable": "Deliverable",
    "default_activity": "New activity",
    
    // Change Actions (for detailed logs)
    "change": {
      "team_member_added": "{{actor}} added as {{role}}",
      "team_member_removed": "{{actor}} removed",
      "media_added": "Media added by {{actor}}",
      "media_added_no_actor": "Media added",
      "media_removed": "Media removed by {{actor}}",
      "media_changed": "Media changed by {{actor}}",
      "cover_changed": "Cover image updated by {{actor}}",
      "cover_removed": "Cover image removed by {{actor}}",
      "schedule_updated": "Schedule updated by {{actor}}",
      "milestone_added": "Milestone added by {{actor}}",
      "milestone_updated": "Milestone updated by {{actor}}",
      "milestone_removed": "Milestone removed by {{actor}}",
      "task_added": "Task added by {{actor}}",
      "task_updated": "Task updated by {{actor}}",
      "task_removed": "Task removed by {{actor}}",
      "document_added": "Document \"{{documentTitle}}\" added by {{actor}}",
      "document_added_no_title": "Document added by {{actor}}",
      "document_removed": "Document removed by {{actor}}",
      "field_updated": "{{field}} updated by {{actor}}",
      "field_updated_no_field": "Updated by {{actor}}",
      "default": "{{action}} by {{actor}}"
    }
  }
}
```

### ۳.۲ ساختار پیام یکپارچه (Unified Message Format)

هر پست اتوماتیک شامل اجزای زیر است:

```typescript
interface SmartPostContent {
  // Header: موجودیت والد
  header: {
    entityType: 'project' | 'activity' | 'resource';
    entityId: string;
    entityName: string;           // projectName / activityName / resourceLabel
    parentEntityName?: string;    // projectName for activity/resource
    parentEntityType?: 'project' | 'activity';
  };
  
  // Action: چه اتفاقی افتاد
  action: {
    type: string;                 // event type: 'project_created', 'activity_updated', etc.
    category: 'lifecycle' | 'media' | 'team' | 'schedule' | 'document' | 'field';
    description_fa: string;       // Ready-to-display Persian
    description_en: string;       // Ready-to-display English
    changeDetails?: ChangeDetails;
  };
  
  // Actor: کی انجام داد
  actor: {
    id: string;
    username: string;
    name: string;
    email: string;
    avatar?: string;
    avatarThumb?: string;
    role?: string;
  };
  
  // Media: فایل‌های پیوست
  media?: {
    cover?: string;
    album: Array<{url: string; type: 'image' | 'video'; caption_fa?: string; caption_en?: string; order: number}>;
  };
  
  // Metadata: داده‌های اضافی برای رندر غنی
  metadata: {
    projectId?: string;
    projectName?: string;
    activityId?: string;
    activityName?: string;
    resourceId?: string;
    resourceLabel?: string;
    isDeliverable?: boolean;
    changeFields?: string[];
    previousValues?: Record<string, any>;
    newValues?: Record<string, any>;
  };
}
```

### ۳.۳ مثال‌های رندر شده (Rendered Examples)

| رویداد | فارسی (RTL) | انگلیسی (LTR) |
|---------|-------------|---------------|
| `project_created` | **پروژه «آلفا» ایجاد شد** | **Project "Alpha" created** |
| `activity_updated_in_project` | **فعالیت «طراحی UI» در پروژه «آلفا» به‌روزرسانی شد** | **Activity "UI Design" in project "Alpha" updated** |
| `resource_added_to_activity_project` | **سرویس «Frontend Dev» به فعالیت «توسعه» در پروژه «آلفا» اضافه شد** | **Resource "Frontend Dev" added to activity "Development" in project "Alpha"** |
| `team_member_added` | **احمد محمدی به عنوان توسعه‌دهنده اضافه شد** | **Ahmad Mohammadi added as Developer** |
| `cover_changed` | **تصویر کاور پروژه «آلفا» توسط سارا احمدی به‌روزرسانی شد** | **Cover image of project "Alpha" updated by Sara Ahmadi** |
| `media_added` | **مدیا به پروژه «آلفا» توسط تیم اضافه شد** | **Media added to project "Alpha" by Team** |
| `schedule_updated` | **برنامه زمانی پروژه «آلفا» توسط مدیر پروژه به‌روزرسانی شد** | **Schedule of project "Alpha" updated by Project Manager** |
| `milestone_added` | **نقطه عطف «MVP Release» به پروژه «آلفا» اضافه شد** | **Milestone "MVP Release" added to project "Alpha"** |

---

## ۴. API Endpoints

### ۴.۱ پست‌ها (Posts)

```yaml
# Base: /api/v1/posts

GET    /posts                                    # List posts (feed, search, filters)
POST   /posts                                    # Create user post
GET    /posts/:id                                # Get single post with interactions
PATCH  /posts/:id                                # Update user post (owner only)
DELETE /posts/:id                                # Soft delete (owner/admin)
POST   /posts/:id/restore                        # Restore deleted post

# Smart Post specific
GET    /posts/entity/:entityType/:entityId       # Get smart post for entity
POST   /posts/smart/regenerate/:entityType/:entityId  # Force regenerate (admin)

# Interactions
POST   /posts/:id/like                           # Like post
DELETE /posts/:id/like                           # Unlike post
POST   /posts/:id/comments                       # Add comment
GET    /posts/:id/comments                       # Get comments (paginated, threaded)
POST   /posts/:id/share                          # Share post
POST   /posts/:id/bookmark                       # Bookmark post
DELETE /posts/:id/bookmark                       # Remove bookmark
POST   /posts/:id/view                           # Record view (analytics)

# Versions
GET    /posts/:id/versions                       # Get version history
GET    /posts/:id/versions/:version              # Get specific version
POST   /posts/:id/restore-version/:version       # Restore to version

# Feed Algorithms
GET    /posts/feed/following                     # Posts from followed users/entities
GET    /posts/feed/discover                      # Recommended posts
GET    /posts/feed/project/:projectId            # Project-specific feed
GET    /posts/feed/activity/:activityId          # Activity-specific feed
```

### ۴.۲ کامنت‌ها (Comments)

```yaml
# Base: /api/v1/comments

POST   /comments                                 # Create comment on any entity
GET    /comments/entity/:entityType/:entityId    # Get comments for entity
PATCH  /comments/:id                             # Edit comment (owner, within 15 min)
DELETE /comments/:id                             # Delete comment (owner/admin)
POST   /comments/:id/like                        # Like comment
DELETE /comments/:id/like                        # Unlike comment
POST   /comments/:id/reply                       # Reply to comment (threaded)
GET    /comments/:id/replies                     # Get replies
```

### ۴.۳ Real-time (WebSocket/SSE)

```yaml
# WebSocket: /ws/posts
Events:
  - post:created         {post, actor}
  - post:updated         {post, changes, actor}
  - post:deleted         {postId, entityType, entityId}
  - post:liked           {postId, userId, count}
  - post:unliked         {postId, userId, count}
  - comment:created      {comment, postId}
  - comment:updated      {comment, postId}
  - comment:deleted      {commentId, postId}
  - comment:liked        {commentId, userId, count}
  - share:created        {postId, userId, method}
  - bookmark:created     {postId, userId}
```

---

## ۵. فرآیندهای کسب‌وکар (Business Flows)

### ۵.۱ انتشار پست اتوماتیک (Automatic Post Publishing)

```mermaid
sequenceDiagram
    participant Client
    participant API Gateway
    participant ProjectService
    participant SmartPostService
    participant Database
    participant i18nService
    participant NotificationService
    participant WebSocket

    Client->>API Gateway: POST /projects (create project)
    API Gateway->>ProjectService: create(projectData, creatorId)
    ProjectService->>Database: INSERT project
    ProjectService->>SmartPostService: createEntityPost('project_created', project, creatorId)
    SmartPostService->>Database: SELECT existing post for entity
    alt No existing post
        SmartPostService->>i18nService: t('smartPost.project_created', 'fa/en', {projectName})
        SmartPostService->>SmartPostService: resolveAuthor, resolveContext, resolveMedia
        SmartPostService->>Database: INSERT post (content_fa, content_en, entity_data, author)
        SmartPostService->>Database: INSERT post_versions (version=1, change_type='created')
    else Existing post found
        SmartPostService->>SmartPostService: updateExistingPost()
        SmartPostService->>Database: UPDATE post SET content_fa=?, content_en=?, last_known_type=?
        SmartPostService->>Database: INSERT post_versions (version=N, change_type='entity_updated')
    end
    SmartPostService-->>ProjectService: createdPost
    ProjectService-->>API Gateway: project
    API Gateway-->>Client: 201 Created {project, post}
    
    par Real-time & Notifications
        WebSocket->>Subscribers: post:created {post}
        NotificationService->>Inbox: Create inbox items for team members
        NotificationService->>Email/Push: Send notifications (async)
    end
```

### ۵.۲ ویرایش پست کاربری (User Post Editing)

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Database
    participant WebSocket

    User->>Frontend: Edit post content (bilingual editor)
    Frontend->>API: PATCH /posts/:id {content_fa, content_en, media_urls}
    API->>Database: SELECT post WHERE id=:id AND user_id=:userId
    alt Authorized
        API->>Database: INSERT post_versions (snapshot before update)
        API->>Database: UPDATE posts SET content_fa=?, content_en=?, media_urls=?, updated_at=NOW()
        API->>Database: INSERT post_versions (snapshot after, change_type='updated')
        API-->>Frontend: 200 OK {updatedPost}
        WebSocket->>Subscribers: post:updated {post, changes: ['content_fa', 'content_en']}
    else Unauthorized
        API-->>Frontend: 403 Forbidden
    end
```

### ۵.۳ لایک و کامنت (Like & Comment Flow)

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Database
    participant WebSocket
    participant NotificationService

    User->>Frontend: Click Like on Post
    Frontend->>API: POST /posts/:id/like
    API->>Database: INSERT INTO likes (entity_type='post', entity_id, user_id, user_email) ON CONFLICT DO NOTHING
    API->>Database: UPDATE posts SET likes_count = likes_count + 1 WHERE id=:id
    API-->>Frontend: 200 OK {likes: 42, liked: true, likedBy: [...]}
    WebSocket->>Subscribers: post:liked {postId, userId, count: 42}
    
    par Notification to Author
        NotificationService->>Inbox: Create like notification for post.author
        NotificationService->>Email/Push: Send if preferences enabled
    end

    User->>Frontend: Write Comment (bilingual)
    Frontend->>API: POST /posts/:id/comments {content_fa, content_en, parent_id?}
    API->>Database: INSERT INTO comments (entity_type='post', entity_id, post_id, user_id, content_fa, content_en, parent_id)
    API->>Database: UPDATE posts SET comments_count = comments_count + 1 WHERE id=:id
    API-->>Frontend: 201 Created {comment}
    WebSocket->>Subscribers: comment:created {comment, postId}
    
    par Notifications
        NotificationService->>Inbox: Notify post author + mentioned users + thread participants
    end
```

---

## ۶. رابط کاربری (Frontend Integration)

### ۶.۱ کامپوننت‌های اصلی

```tsx
// components/posts/PostCard.tsx
interface PostCardProps {
  post: Post;
  locale: 'fa' | 'en';
  rtl: boolean;
  onLike: (postId: string) => void;
  onComment: (postId: string) => void;
  onShare: (postId: string) => void;
  onBookmark: (postId: string) => void;
  showFullContent?: boolean;
}

// بایگانی محتوا
const content = locale === 'fa' ? post.content_fa : post.content_en;

// رندر مدیا
const media = post.media_urls.map((m, i) => (
  <MediaItem key={i} url={m.url} type={m.type} caption={locale === 'fa' ? m.caption_fa : m.caption_en} />
));

// انیمیشن لایک
const [liked, setLiked] = useOptimistic(post.liked, post.likes_count);
```

```tsx
// components/posts/BilingualEditor.tsx
interface BilingualEditorProps {
  value: {fa: string; en: string};
  onChange: (value: {fa: string; en: string}) => void;
  placeholder?: {fa: string; en: string};
  maxLength?: number;
  direction: 'rtl' | 'ltr';
}

// دو تکست‌آرِیا همزمان با سوییچ زبان
// پیش‌نمایش زنده (Live Preview) در حالت RTL/LTR
```

```tsx
// components/posts/CommentThread.tsx
interface CommentThreadProps {
  comments: Comment[];
  postId: string;
  locale: 'fa' | 'en';
  onReply: (commentId: string, content: {fa: string; en: string}) => void;
  onLike: (commentId: string) => void;
  maxDepth?: number;
}

// رندر تو در تو با indentation بصری
// Collapse/Expand برای_threadهای طولانی
// Rich text editor برای پاسخ
```

### ۶.۲ Feed Algorithms

```typescript
// services/feedService.ts
interface FeedAlgorithm {
  // Following Feed: پست‌های موجودیت‌هایی که کاربر فالو کرده
  getFollowingFeed(userId: string, cursor?: string, limit: number): Promise<Post[]>;
  
  // Project Feed: پست‌های مرتبط با پروژه (smart posts + user posts)
  getProjectFeed(projectId: string, viewerId: string, cursor?: string): Promise<Post[]>;
  
  // Activity Feed: پست‌های فعالیت + پروژه والد
  getActivityFeed(activityId: string, viewerId: string): Promise<Post[]>;
  
  // Discover: پیشنهاد بر اساس تعاملات، تیم، مهارت‌ها
  getDiscoverFeed(userId: string, cursor?: string): Promise<Post[]>;
  
  // Unified: ترکیب همه با اولویت‌بندی
  getUnifiedFeed(userId: string, params: FeedParams): Promise<FeedResult>;
}

interface FeedParams {
  types?: PostType[];           // Filter by type
  entityTypes?: EntityType[];   // project, activity, resource
  projectIds?: string[];
  activityIds?: string[];
  includeSmartPosts: boolean;
  includeUserPosts: boolean;
  sortBy: 'recent' | 'popular' | 'relevance';
  timeRange?: 'hour' | 'day' | 'week' | 'month';
}
```

---

## ۷. اعلان‌ها و Inbox (Notifications)

### ۷.۱ رویدادهای اعلان‌پذیر

| رویداد | گیرندگان | اولویت | کانال |
|---------|----------|--------|-------|
| Post liked | نویسنده پست | Normal | Inbox, Push |
| Post commented | نویسنده پست + منشن‌شدگان | High | Inbox, Push, Email |
| Comment replied | نویسنده کامنت والد | High | Inbox, Push |
| Comment liked | نویسنده کامنت | Low | Inbox |
| Post shared | نویسنده پست | Normal | Inbox |
| Smart post created (team) | اعضای تیم پروژه/فعالیت | Normal | Inbox |
| Mention in post/comment | کاربران منشن‌شده | High | Inbox, Push, Email |

### ۷.۲ قالب اعلان (Notification Template)

```json
{
  "type": "post_commented",
  "title_fa": "نظر جدید روی پست شما",
  "title_en": "New comment on your post",
  "message_fa": "{{actorName}} در پست «{{postPreview}}» نظر داد: «{{commentPreview}}»",
  "message_en": "{{actorName}} commented on your post \"{{postPreview}}\": \"{{commentPreview}}\"",
  "actionUrl": "/posts/{{postId}}#comment-{{commentId}}",
  "metadata": {
    "postId": "uuid",
    "commentId": "uuid",
    "actorId": "uuid",
    "entityType": "post",
    "entityId": "uuid"
  }
}
```

---

## ۸. جستجو و اندیس‌گذاری (Search & Indexing)

### ۸.۱ Full-Text Search (PostgreSQL)

```sql
-- Search vector for bilingual content
ALTER TABLE posts ADD COLUMN search_vector tsvector 
GENERATED ALWAYS AS (
  setweight(to_tsvector('persian', coalesce(content_fa, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(content_en, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(entity_data->>'title', '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(entity_data->>'name', '')), 'B')
) STORED;

CREATE INDEX idx_posts_search_vector ON posts USING GIN(search_vector) WHERE deleted_at IS NULL;

-- Search query
SELECT * FROM posts 
WHERE search_vector @@ plainto_tsquery('persian', 'پروژه جدید')
   OR search_vector @@ plainto_tsquery('english', 'new project')
ORDER BY ts_rank_cd(search_vector, plainto_tsquery('persian', 'پروژه جدید')) DESC;
```

### ۸.۲ Elasticsearch Sync (اختیاری برای مقیاس بزرگ)

```typescript
// services/searchSync.ts
interface PostSearchDocument {
  id: string;
  content_fa: string;
  content_en: string;
  type: string;
  entity_type: string;
  entity_id: string;
  project_id?: string;
  activity_id?: string;
  author_id: string;
  author_name: string;
  likes_count: number;
  comments_count: number;
  created_at: string;
  tags: string[];
  visibility: string;
  language: 'fa' | 'en' | 'both';
}

// Real-time sync via database triggers or CDC (Change Data Capture)
```

---

## ۹. مجوزها و видиبیلیت (Permissions & Visibility)

### ۹.۱ ماتریس مجوز پست

| عملیات | مالک پست | نویسنده موجودیت | عضو تیم | ادمین | عمومی |
|---------|----------|------------------|---------|-------|-------|
| View (public post) | ✅ | ✅ | ✅ | ✅ | ✅ |
| View (private post) | ✅ | ✅ | ✅* | ✅ | ❌ |
| View (team post) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Create user post | ✅ | - | - | - | - |
| Create smart post | - | ✅ (auto) | - | - | - |
| Edit user post | ✅ | - | - | ✅ | - |
| Edit smart post | - | ✅ (via entity update) | ✅** | ✅ | - |
| Delete user post | ✅ | - | - | ✅ | - |
| Delete smart post | - | ✅ (via entity delete) | ✅** | ✅ | - |
| Like | ✅ | ✅ | ✅ | ✅ | ✅ |
| Comment | ✅ | ✅ | ✅ | ✅ | ✅* |
| Share | ✅ | ✅ | ✅ | ✅ | ✅ |
| Bookmark | ✅ | ✅ | ✅ | ✅ | ✅ |

* با توجه به ACL پروژه/فعالیت
** اگر مجوز Edit/Delete روی موجودیت والد داشته باشد

### ۹.۲ Permission Service Integration

```typescript
// shared/services/permission.service.ts (extended)
async canViewPost(user: User, post: Post): Promise<boolean> {
  if (post.visibility === 'public') return true;
  if (post.visibility === 'private') return this.isCreator(user, post) || this.isAdmin(user);
  if (post.visibility === 'team') {
    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      return this.canViewEntity(user, entity);
    }
    return this.isTeamMember(user, post.entity_id);
  }
  return false;
}

async canEditPost(user: User, post: Post): Promise<boolean> {
  if (post.post_category === 'user') return this.isCreator(user, post);
  if (post.post_category === 'auto') {
    if (post.entity_id && post.entity_type) {
      const entity = await this.getEntityForPermissionCheck(post.entity_type, post.entity_id);
      return this.canEditEntity(user, entity);
    }
  }
  return this.isAdmin(user);
}
```

---

## ۱۰. Analytics و گزارش‌گیری

### ۱۰.۱ متریک‌های کلیدی

```typescript
interface PostAnalytics {
  // Engagement
  totalPosts: number;
  postsByType: Record<PostType, number>;
  postsByCategory: Record<PostCategory, number>;
  
  // Interactions
  totalLikes: number;
  totalComments: number;
  totalShares: number;
  totalBookmarks: number;
  totalViews: number;
  
  // Rates
  engagementRate: number;        // (likes + comments + shares) / views
  commentRate: number;           // comments / views
  shareRate: number;             // shares / views
  
  // Bilingual
  postsWithBothLanguages: number;
  postsFaOnly: number;
  postsEnOnly: number;
  
  // Time-series
  dailyActivePosts: TimeSeriesPoint[];
  hourlyEngagement: TimeSeriesPoint[];
  
  // Top Content
  topLikedPosts: Post[];
  topCommentedPosts: Post[];
  topSharedPosts: Post[];
  
  // User Behavior
  topContributors: UserStats[];
  mostActiveHours: number[];
}
```

### ۱۰.۲ رویدادهای Analytics (Event Tracking)

```typescript
// Events to track for BI
enum PostAnalyticsEvent {
  POST_VIEWED = 'post_viewed',
  POST_LIKED = 'post_liked',
  POST_UNLIKED = 'post_unliked',
  POST_COMMENTED = 'post_commented',
  POST_SHARED = 'post_shared',
  POST_BOOKMARKED = 'post_bookmarked',
  POST_CREATED = 'post_created',
  POST_UPDATED = 'post_updated',
  POST_DELETED = 'post_deleted',
  POST_VERSION_RESTORED = 'post_version_restored',
  COMMENT_LIKED = 'comment_liked',
  COMMENT_REPLIED = 'comment_replied',
  FEED_LOADED = 'feed_loaded',
  FEED_SCROLLED = 'feed_scrolled',
  POST_EXPANDED = 'post_expanded',       // Read more clicked
  MEDIA_CLICKED = 'media_clicked',       // Image/video clicked
  AUTHOR_CLICKED = 'author_clicked',     // Profile navigation
}

// Event payload
interface PostAnalyticsPayload {
  event: PostAnalyticsEvent;
  userId: string;
  postId: string;
  postType: string;
  postCategory: string;
  entityType?: string;
  entityId?: string;
  locale: 'fa' | 'en';
  metadata?: Record<string, any>;
  timestamp: string;
}
```

---

## ۱۱. Migration Plan (برنامه مهاجرت)

### فاز ۱: Foundation (هفته ۱-۲)
- [ ] به‌روزرسانی اسکیمای دیتابیس (content_fa, content_en, entity_data, last_known_type, post_category)
- [ ] ایجاد جدول post_versions
- [ ] Migration داده‌های موجود: کپی content به content_fa و content_en
- [ ] به‌روزرسانی SmartPostService برای تولید دوزبانه

### فاز ۲: Core Features (هفته ۳-۴)
- [ ] پیاده‌سازی API‌های CRUD پست (User + Smart)
- [ ] سیستم لایک، کامنت، اشتراک، بوکمارک
- [ ] Real-time با WebSocket/SSE
- [ ] تاریخچه نسخه‌ها (Versioning UI)

### فاز ۳: Bilingual & Content (هفته ۵)
- [ ] ویرایشگر دوزبانه (Bilingual Editor Component)
- [ ] کارت پست دوزبانه با RTL/LTR صحیح
- [ ] قالب‌های پیام استاندارد در i18n
- [ ] رندر غنی (Rich Cards) برای entity_data

### فاز ۴: Feed & Discovery (هفته ۶)
- [ ] الگوریتم‌های فید (Following, Project, Activity, Discover)
- [ ] جستجوی Full-text دوزبانه
- [ ] Infinite scroll + Virtualization

### فاز ۵: Notifications & Analytics (هفته ۷)
- [ ] سیستم اعلان یکپارچه برای پست‌ها
- [ ] Inbox integration
- [ ] Analytics Dashboard
- [ ] Event tracking

### فاز ۶: Polish & Scale (هفته ۸)
- [ ] Performance optimization (caching, pagination)
- [ ] Accessibility (WCAG 2.1 AA)
- [ ] Mobile responsive
- [ ] Load testing
- [ ] Documentation & Storybook

---

## ۱۲. تست‌های پیشنهادی

### ۱۲.۱ Unit Tests

```typescript
// smart-post.service.test.ts
describe('SmartPostService', () => {
  describe('generateContent', () => {
    it('should generate bilingual content for project_created', () => {
      const content = service.generateContent('project_created', {projectname: 'Alpha'}, '', '', undefined, undefined, mockAuthor);
      expect(content.fa).toContain('پروژه «آلفا» ایجاد شد');
      expect(content.en).toContain('Project "Alpha" created');
    });
    
    it('should include change details for team_member_added', () => {
      const content = service.generateContent('project_updated', project, '', '', undefined, 
        {action: 'team_member_added', userName: 'Ahmad', role: 'Developer'}, mockAuthor);
      expect(content.fa).toContain('احمد به عنوان توسعه‌دهنده اضافه شد');
      expect(content.en).toContain('Ahmad added as Developer');
    });
  });
  
  describe('upsertEntityPost', () => {
    it('should create new post if none exists', async () => {
      const post = await service.upsertEntityPost('project_created', project, creatorId);
      expect(post).toBeDefined();
      expect(post.type).toBe('project_created');
      expect(post.content_fa).toBeTruthy();
      expect(post.content_en).toBeTruthy();
    });
    
    it('should update existing post and create version', async () => {
      const post1 = await service.upsertEntityPost('project_created', project, creatorId);
      const post2 = await service.upsertEntityPost('project_updated', updatedProject, creatorId);
      expect(post2.id).toBe(post1.id);
      expect(post2.last_known_type).toBe('project_updated');
      
      const versions = await service.getPostVersions(post1.id);
      expect(versions.length).toBe(2);
      expect(versions[0].change_type).toBe('entity_updated');
      expect(versions[1].change_type).toBe('created');
    });
  });
});
```

### ۱۲.۲ Integration Tests

```typescript
// posts.api.test.ts
describe('Posts API', () => {
  it('should create user post with bilingual content', async () => {
    const res = await request(app)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        content_fa: 'سلام دنیا',
        content_en: 'Hello world',
        media_urls: [{url: 'img.jpg', type: 'image'}],
        visibility: 'public'
      });
    expect(res.status).toBe(201);
    expect(res.body.content_fa).toBe('سلام دنیا');
    expect(res.body.content_en).toBe('Hello world');
    expect(res.body.post_category).toBe('user');
  });
  
  it('should like/unlike post and update counters', async () => {
    const post = await createTestPost();
    
    // Like
    let res = await request(app)
      .post(`/api/v1/posts/${post.id}/like`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.body.likes).toBe(1);
    expect(res.body.liked).toBe(true);
    
    // Unlike
    res = await request(app)
      .delete(`/api/v1/posts/${post.id}/like`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.body.likes).toBe(0);
    expect(res.body.liked).toBe(false);
  });
  
  it('should create threaded comments with bilingual support', async () => {
    const post = await createTestPost();
    
    const comment1 = await request(app)
      .post(`/api/v1/posts/${post.id}/comments`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({content_fa: 'نظر اول', content_en: 'First comment'});
    
    const reply = await request(app)
      .post(`/api/v1/posts/${post.id}/comments`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({content_fa: 'پاسخ', content_en: 'Reply', parent_id: comment1.body.id});
    
    expect(reply.body.parent_id).toBe(comment1.body.id);
    
    const comments = await request(app)
      .get(`/api/v1/posts/${post.id}/comments`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(comments.body[0].replies.length).toBe(1);
  });
});
```

---

## ۱۳. Security Considerations

### ۱۳.۱ Input Validation
- Sanitize HTML/XSS در content_fa/content_en (DOMPurify)
- Validate media URLs (allowlist domains, check MIME types)
- Rate limiting: 30 requests/minute برای ایجاد پست، 60 برای لایک/کامنت
- Max content length: 10,000 کاراکتر برای هر زبان

### ۱۳.۲ Authorization
- Row-level security (RLS) در دیتابیس برای پست‌های private/team
- Ownership check قبل از Update/Delete
- Soft delete به جای Hard delete (GDPR compliance)

### ۱۳.۳ Privacy
- Blur/hide author info برای پست‌های anonymous (اختیاری)
- Export/Delete user data (GDPR Article 17, 20)
- Consent tracking برای analytics

---

## ۱۴. Performance Optimization

### ۱۴.۱ Database
- Denormalized counters (likes_count, comments_count) برای جلوگیری از COUNT در Feed
- Partial indexes برای `deleted_at IS NULL`
- Partitioning `post_versions` بر اساس `created_at` (monthly)
- Materialized View برای Analytics Dashboard

### ۱۴.۲ Caching
```typescript
// Cache Strategy
const CACHE_TTL = {
  POST_FEED: 60,           // 1 minute
  POST_DETAIL: 300,        // 5 minutes
  POST_VERSIONS: 600,      // 10 minutes
  COMMENT_THREAD: 60,      // 1 minute
  USER_INTERACTIONS: 30,   // 30 seconds (likes, bookmarks)
};

// Cache Keys
const KEYS = {
  POST: (id: string) => `post:${id}`,
  FEED: (userId: string, type: string, cursor?: string) => `feed:${userId}:${type}:${cursor || 'first'}`,
  VERSIONS: (postId: string) => `post:versions:${postId}`,
  COMMENTS: (postId: string, page: number) => `comments:${postId}:${page}`,
};
```

### ۱۴.۳ Frontend
- Virtualized lists (react-window) برای Feed
- Optimistic UI برای لایک/بوکمارک
- Image lazy loading + WebP/AVIF
- Code splitting برای Editor/Comment components
- Service Worker برای Offline support

---

## ۱۵. Accessibility (a11y)

- Semantic HTML: `<article>`, `<header>`, `<footer>`, `<section>`
- ARIA labels برای دکمه‌های لایک/کامنت/اشتراک
- RTL support کامل با `dir="rtl"` و CSS Logical Properties
- Focus management در Modal/Editor
- Keyboard navigation برای Threaded Comments
- Color contrast WCAG AA
- Screen reader announcements برای Real-time updates
- Alt text برای مدیا (از caption_fa/caption_en)

---

## ۱۶. Monitoring & Alerting

### ۱۶.۱ Metrics
- Post creation rate (per minute)
- Feed latency (p50, p95, p99)
- WebSocket connection count
- Error rates by endpoint
- Database query latency
- Cache hit ratio

### ۱۶.۲ Alerts
- Feed latency > 500ms for 5min
- Post creation failure rate > 1%
- WebSocket disconnect rate > 10%
- Database connection pool exhaustion
- Storage growth > 80%

---

## ۱۷. Appendix: Example API Responses

### ۱۷.۱ Post Detail Response

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "project_updated",
  "post_category": "auto",
  "last_known_type": "project_updated",
  "content": "Project Alpha updated: schedule, team",
  "content_fa": "پروژه آلفا به‌روزرسانی شد: برنامه زمانی، تیم",
  "content_en": "Project Alpha updated: schedule, team",
  "media_urls": [
    {"url": "https://cdn.example.com/img1.jpg", "type": "image", "caption_fa": "نمای کلی", "caption_en": "Overview", "order": 0}
  ],
  "cover_image_url": "https://cdn.example.com/cover.jpg",
  "tags": [],
  "mentions": [],
  "visibility": "public",
  "allow_comments": true,
  "allow_shares": true,
  "pinned": false,
  "status": "active",
  "entity_id": "project-uuid-123",
  "entity_type": "project",
  "project_id": "project-uuid-123",
  "project_name": "Project Alpha",
  "author": {
    "id": "user-uuid-456",
    "username": "pm_john",
    "name": "John Smith",
    "email": "john@example.com",
    "avatar": "https://cdn.example.com/avatars/john.jpg",
    "avatarThumb": "https://cdn.example.com/avatars/john_thumb.jpg",
    "role": "Project Manager"
  },
  "entity_data": {
    "title": "Project Alpha",
    "name": "Alpha",
    "servicename": "",
    "cover_image_url": "https://cdn.example.com/cover.jpg",
    "media_urls": ["https://cdn.example.com/img1.jpg"]
  },
  "metadata": {
    "changeFields": ["schedule", "team"],
    "changeDetails": {
      "action": "schedule_updated",
      "actor": "John Smith"
    }
  },
  "likes_count": 12,
  "comments_count": 5,
  "shares_count": 2,
  "bookmarks_count": 8,
  "views_count": 234,
  "created_at": "2026-01-15T10:30:00Z",
  "updated_at": "2026-01-15T14:22:00Z",
  "published_at": "2026-01-15T10:30:00Z",
  "user_interactions": {
    "liked": true,
    "bookmarked": false,
    "shared": false
  }
}
```

### ۱۷.۲ Comment Thread Response

```json
{
  "comments": [
    {
      "id": "comment-uuid-1",
      "entity_type": "post",
      "entity_id": "post-uuid",
      "post_id": "post-uuid",
      "parent_id": null,
      "user_id": "user-uuid-1",
      "user_email": "alice@example.com",
      "content": "Great progress!",
      "content_fa": "پیشرفت عالی!",
      "content_en": "Great progress!",
      "likes_count": 3,
      "liked_by": ["bob@example.com", "carol@example.com"],
      "is_edited": false,
      "author": {
        "id": "user-uuid-1",
        "username": "alice_dev",
        "name": "Alice Developer",
        "avatar": "https://cdn.example.com/avatars/alice.jpg",
        "role": "Senior Developer"
      },
      "replies": [
        {
          "id": "comment-uuid-2",
          "parent_id": "comment-uuid-1",
          "user_id": "user-uuid-2",
          "content_fa": "ممنون علیس!",
          "content_en": "Thanks Alice!",
          "likes_count": 1,
          "author": {...},
          "replies": [],
          "created_at": "2026-01-15T11:00:00Z"
        }
      ],
      "created_at": "2026-01-15T10:45:00Z",
      "updated_at": "2026-01-15T10:45:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 15,
    "hasMore": false
  }
}
```

### ۱۷.۳ Version History Response

```json
{
  "versions": [
    {
      "id": "version-uuid-3",
      "post_id": "post-uuid",
      "version": 3,
      "content_fa": "پروژه آلفا به‌روزرسانی شد: برنامه زمانی، تیم، کاور",
      "content_en": "Project Alpha updated: schedule, team, cover",
      "media_urls": [...],
      "cover_image_url": "https://cdn.example.com/new_cover.jpg",
      "entity_data": {...},
      "author": {...},
      "change_type": "entity_updated",
      "change_summary": {
        "fields": ["cover_image_url", "schedule"],
        "description_fa": "تصویر کاور و برنامه زمانی به‌روزرسانی شد",
        "description_en": "Cover image and schedule updated"
      },
      "changed_by": "user-uuid-456",
      "created_at": "2026-01-15T14:22:00Z"
    },
    {
      "version": 2,
      "change_type": "entity_updated",
      "change_summary": {
        "fields": ["team"],
        "description_fa": "تیم به‌روزرسانی شد",
        "description_en": "Team updated"
      },
      "created_at": "2026-01-15T12:00:00Z"
    },
    {
      "version": 1,
      "change_type": "created",
      "change_summary": {
        "fields": ["all"],
        "description_fa": "پست ایجاد شد",
        "description_en": "Post created"
      },
      "created_at": "2026-01-15T10:30:00Z"
    }
  ]
}
```

---

## ۱۸. جمع‌بندی

این سناریو یک معماری کامل، مقیاس‌پذیر و دوزبانه برای سیستم پست‌های هوشمند ارائه می‌دهد که:

✅ **پوشش کاملifecycle**: از ایجاد تا حذف و آرشیو  
✅ **دوزبانه واقعی**: تولید، ذخیره و نمایش جداگانه FA/EN  
✅ **استانداردسازی**: قالب‌های پیام یکپارچه برای همه موجودیت‌ها  
✅ **تعامل غنی**: لایک، کامنت تو در تو، اشتراک، بوکمارک، ویو  
✅ **تاریخچه کامل**: نسخه‌بندی با خلاصه تغییرات  
✅ **Real-time**: WebSocket برای آپدیت فوری  
✅ **مجوزهای دقیق**: RBAC + ACL مبتنی بر موجودیت والد  
✅ **Functional**: جستجو، انالیتیکس، اعلان‌ها، Feed هوشمند  
✅ **Production-ready**: Security، Performance، Accessibility، Monitoring

این سند می‌تواند به عنوان مرجع پیاده‌سازی برای تیم بک‌اند، فرانت‌اند، DevOps و QA مورد استفاده قرار گیرد.