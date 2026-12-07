# پترن نمایش توضیحات پست (Post Description Display Pattern)

## ۱. ساختار داده پست (Post Data Structure)

```typescript
interface Post {
  // Bilingual Content
  content_fa: string;      // Persian (RTL)
  content_en: string;      // English (LTR)
  content: string;         // Fallback (English)
  
  // Media
  cover_image_url: string | null;
  media_urls: MediaItem[];
  
  // Entity Context
  entity_type: 'project' | 'activity' | 'resource';
  entity_id: string;
  project_id?: string;
  project_name?: string;
  activity_id?: string;
  activity_name?: string;
  
  // Author
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
    avatarThumb: string | null;
    primaryRole?: boolean;  // Is primary role (owner/coordinator/provider)
  };
  
  // Entity Data for Rich Card
  entity_data: {
    title: string;
    name: string;
    servicename: string;
    cover_image_url: string | null;
    media_urls: string[];
    resource_status?: string;  // 'for_sale' for resources
  };
  
  // Status
  status: 'draft' | 'pending_approval' | 'active' | 'rejected' | 'archived' | 'deleted';
  approval_status: 'pending_approval' | 'approved' | 'rejected';
  last_known_type: string;  // 'created' | 'cover_changed' | 'media_changed' | 'resource_for_sale'
  
  // Engagement
  likes_count: number;
  comments_count: number;
  shares_count: number;
  bookmarks_count: number;
  
  // Timestamps
  created_at: string;
  updated_at: string;
  published_at: string | null;
  deleted_at: string | null;
}
```

---

## ۲. کامپوننت نمایش پست (Post Card Component)

### ۲.۱ ساختار HTML/JSX

```tsx
// components/posts/PostCard.tsx
interface PostCardProps {
  post: Post;
  locale: 'fa' | 'en';
  onLike: (postId: string) => void;
  onComment: (postId: string) => void;
  onShare: (postId: string) => void;
  onBookmark: (postId: string) => void;
  onEntityClick: (entityType: string, entityId: string) => void;
  onAuthorClick: (userId: string) => void;
  onApprove?: (postId: string) => void;      // For primary role
  onReject?: (postId: string) => void;       // For primary role
  onDelete?: (postId: string) => void;       // For primary role
}

const PostCard: React.FC<PostCardProps> = ({
  post,
  locale,
  onLike,
  onComment,
  onShare,
  onBookmark,
  onEntityClick,
  onAuthorClick,
  onApprove,
  onReject,
  onDelete
}) => {
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  const isPrimaryRole = post.author?.primaryRole;
  const isPending = post.approval_status === 'pending_approval';
  const isActive = post.approval_status === 'approved' && post.status === 'active';
  
  // Get bilingual content
  const content = locale === 'fa' ? post.content_fa : post.content_en;
  
  // Get entity name for link
  const entityName = post.entity_data?.title || post.entity_data?.name || '';
  
  return (
    <article 
      className={`post-card ${direction} ${post.status}`}
      dir={direction}
      data-post-id={post.id}
      data-entity-type={post.entity_type}
      data-entity-id={post.entity_id}
    >
      {/* Header: Author + Entity + Time + Status Badge */}
      <header className="post-header">
        <div className="post-author" onClick={() => onAuthorClick(post.author.id)}>
          <Avatar 
            src={post.author.avatarThumb || post.author.avatar} 
            alt={post.author.name}
            size="sm"
          />
          <div className="author-info">
            <span className="author-name">{post.author.name}</span>
            <span className="author-username">@{post.author.username}</span>
            {isPrimaryRole && (
              <span className="primary-role-badge" title="Primary Role">
                {locale === 'fa' ? 'نقش اصلی' : 'Primary Role'}
              </span>
            )}
          </div>
        </div>
        
        <div className="post-meta">
          <EntityLink 
            entityType={post.entity_type}
            entityId={post.entity_id}
            entityName={entityName}
            projectName={post.project_name}
            activityName={post.activity_name}
            onClick={onEntityClick}
            locale={locale}
          />
          <time className="post-time" dateTime={post.created_at}>
            {formatRelativeTime(post.created_at, locale)}
          </time>
          
          {/* Approval Status Badge */}
          <ApprovalStatusBadge 
            status={post.approval_status}
            postStatus={post.status}
            locale={locale}
          />
        </div>
      </header>
      
      {/* Cover Image */}
      {post.cover_image_url && (
        <div className="post-cover">
          <img 
            src={post.cover_image_url} 
            alt="" 
            loading="lazy"
            onClick={() => openMediaViewer(post.media_urls, 0)}
          />
        </div>
      )}
      
      {/* Content */}
      <div className="post-content" dir={direction}>
        <p className="post-text">{content}</p>
      </div>
      
      {/* Media Album (if no cover, or additional media) */}
      {post.media_urls.length > 0 && (
        <MediaGallery 
          items={post.media_urls}
          coverUrl={post.cover_image_url}
          direction={direction}
          onClick={openMediaViewer}
        />
      )}
      
      {/* Entity Rich Card (for context) */}
      <EntityRichCard 
        entityData={post.entity_data}
        entityType={post.entity_type}
        projectName={post.project_name}
        activityName={post.activity_name}
        locale={locale}
        direction={direction}
        onClick={onEntityClick}
      />
      
      {/* Footer: Actions */}
      <footer className="post-footer">
        <div className="post-actions">
          <ActionButton
            icon={post.user_interactions?.liked ? 'heart-filled' : 'heart'}
            label={`${post.likes_count}`}
            active={post.user_interactions?.liked}
            onClick={() => onLike(post.id)}
            aria-label={locale === 'fa' ? 'لایک' : 'Like'}
          />
          <ActionButton
            icon="comment"
            label={`${post.comments_count}`}
            onClick={() => onComment(post.id)}
            aria-label={locale === 'fa' ? 'کامنت' : 'Comment'}
          />
          <ActionButton
            icon="share"
            label={`${post.shares_count}`}
            onClick={() => onShare(post.id)}
            aria-label={locale === 'fa' ? 'اشتراک‌گذاری' : 'Share'}
          />
          <ActionButton
            icon={post.user_interactions?.bookmarked ? 'bookmark-filled' : 'bookmark'}
            label={`${post.bookmarks_count}`}
            active={post.user_interactions?.bookmarked}
            onClick={() => onBookmark(post.id)}
            aria-label={locale === 'fa' ? 'بوکمارک' : 'Bookmark'}
          />
        </div>
        
        {/* Primary Role Actions (Approval) */}
        {isPending && isPrimaryRole && onApprove && onReject && (
          <div className="post-approval-actions">
            <Button 
              variant="primary" 
              size="sm"
              onClick={() => onApprove(post.id)}
              icon="check"
            >
              {locale === 'fa' ? 'تایید' : 'Approve'}
            </Button>
            <Button 
              variant="danger" 
              size="sm"
              onClick={() => onReject(post.id)}
              icon="x"
            >
              {locale === 'fa' ? 'رد' : 'Reject'}
            </Button>
          </div>
        )}
        
        {/* Primary Role Delete (for approved posts) */}
        {isActive && isPrimaryRole && onDelete && (
          <div className="post-owner-actions">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => onDelete(post.id)}
              icon="trash"
              color="danger"
            >
              {locale === 'fa' ? 'حذف پست' : 'Delete Post'}
            </Button>
          </div>
        )}
      </footer>
    </article>
  );
};
```

---

## ۳. بایگانی متن (Content Rendering Patterns)

### ۳.۱ متن ساده (Simple Text)

```tsx
// برای پست‌های lifecycle: entity_created, cover_changed, media_changed, resource_for_sale
<div className="post-text" dir={direction}>
  {content}
</div>

// مثال خروجی:
// FA: پروژه «آلفا» ایجاد شد
// EN: Project "Alpha" created
```

### ۳.۲ متن با Entity Link (Rich Text)

```tsx
// اگر محتوا شامل نام موجودیت است، قابل کلیک باشد
const renderContentWithLinks = (content: string, post: Post, locale: 'fa' | 'en') => {
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  
  // Replace entity names with links
  let html = escapeHtml(content);
  
  // Project name link
  if (post.project_name) {
    const projectNameEscaped = escapeHtml(post.project_name);
    html = html.replace(
      new RegExp(projectNameEscaped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'),
      `<a href="/projects/${post.project_id}" className="entity-link project-link" dir="${direction}">${projectNameEscaped}</a>`
    );
  }
  
  // Activity name link
  if (post.activity_name) {
    const activityNameEscaped = escapeHtml(post.activity_name);
    html = html.replace(
      new RegExp(activityNameEscaped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'),
      `<a href="/activities/${post.activity_id}" className="entity-link activity-link" dir="${direction}">${activityNameEscaped}</a>`
    );
  }
  
  // Resource label link
  if (post.entity_data?.title) {
    const resourceTitleEscaped = escapeHtml(post.entity_data.title);
    html = html.replace(
      new RegExp(resourceTitleEscaped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'),
      `<a href="/resources/${post.entity_id}" className="entity-link resource-link" dir="${direction}">${resourceTitleEscaped}</a>`
    );
  }
  
  return <div className="post-text" dir={direction} dangerouslySetInnerHTML={{ __html: html }} />;
};

// مثال خروجی:
// FA: فعالیت «طراحی UI» در پروژه «آلفا» به‌روزرسانی شد
// EN: Activity "UI Design" in project "Alpha" updated
```

---

## ۴. Entity Rich Card (کارت غنی موجودیت)

```tsx
// components/posts/EntityRichCard.tsx
interface EntityRichCardProps {
  entityData: Post['entity_data'];
  entityType: 'project' | 'activity' | 'resource';
  projectName?: string;
  activityName?: string;
  locale: 'fa' | 'en';
  direction: 'rtl' | 'ltr';
  onClick: (entityType: string, entityId: string) => void;
}

const EntityRichCard: React.FC<EntityRichCardProps> = ({
  entityData,
  entityType,
  projectName,
  activityName,
  locale,
  direction,
  onClick
}) => {
  if (!entityData) return null;
  
  const labels = {
    project: { fa: 'پروژه', en: 'Project' },
    activity: { fa: 'فعالیت', en: 'Activity' },
    resource: { fa: entityData.resource_status === 'for_sale' ? 'تحویلی' : 'سرویس', en: entityData.resource_status === 'for_sale' ? 'Deliverable' : 'Resource' }
  };
  
  const typeLabel = labels[entityType][locale];
  const title = entityData.title || entityData.name || entityData.servicename || '';
  const coverUrl = entityData.cover_image_url;
  const mediaCount = entityData.media_urls?.length || 0;
  
  return (
    <div 
      className={`entity-rich-card ${entityType} ${direction}`}
      dir={direction}
      onClick={() => onClick(entityType, entityData.id)}
      role="button"
      tabIndex={0}
    >
      {coverUrl && (
        <div className="entity-card-cover" style={{ backgroundImage: `url(${coverUrl})` }}>
          {mediaCount > 1 && (
            <span className="media-count">+{mediaCount - 1}</span>
          )}
          {entityData.resource_status === 'for_sale' && (
            <span className="for-sale-badge">
              {locale === 'fa' ? 'برای فروش' : 'For Sale'}
            </span>
          )}
        </div>
      )}
      
      <div className="entity-card-content">
        <div className="entity-card-header">
          <span className="entity-type-badge">{typeLabel}</span>
          <h4 className="entity-title">{title}</h4>
        </div>
        
        {projectName && (
          <div className="entity-project">
            <Icon name="folder" size="xs" />
            <span>{projectName}</span>
          </div>
        )}
        
        {activityName && entityType !== 'activity' && (
          <div className="entity-activity">
            <Icon name="activity" size="xs" />
            <span>{activityName}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// استایل‌ها (CSS)
/*
.entity-rich-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  transition: all 0.2s ease;
}
.entity-rich-card:hover {
  border-color: var(--primary);
  box-shadow: var(--shadow-md);
}
.entity-card-cover {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  background-size: cover;
  background-position: center;
  position: relative;
  flex-shrink: 0;
}
.entity-card-content {
  flex: 1;
  min-width: 0;
}
.entity-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
*/
```

---

## ۵. Approval Status Badge

```tsx
// components/posts/ApprovalStatusBadge.tsx
interface ApprovalStatusBadgeProps {
  status: 'pending_approval' | 'approved' | 'rejected';
  postStatus: Post['status'];
  locale: 'fa' | 'en';
}

const ApprovalStatusBadge: React.FC<ApprovalStatusBadgeProps> = ({
  status,
  postStatus,
  locale
}) => {
  const labels = {
    pending_approval: { fa: 'در انتظار تایید', en: 'Pending Approval' },
    approved: { fa: 'تایید شده', en: 'Approved' },
    rejected: { fa: 'رد شده', en: 'Rejected' }
  };
  
  const variants = {
    pending_approval: 'warning',
    approved: 'success',
    rejected: 'danger'
  };
  
  if (postStatus === 'deleted') {
    return (
      <Badge variant="secondary" className="status-badge">
        {locale === 'fa' ? 'حذف شده' : 'Deleted'}
      </Badge>
    );
  }
  
  return (
    <Badge variant={variants[status]} className="status-badge">
      <Icon name={status === 'pending_approval' ? 'clock' : status === 'approved' ? 'check-circle' : 'x-circle'} size="xs" />
      {labels[status][locale]}
    </Badge>
  );
};
```

---

## ۶. Media Gallery (گالری مدیا)

```tsx
// components/posts/MediaGallery.tsx
interface MediaGalleryProps {
  items: MediaItem[];
  coverUrl?: string | null;
  direction: 'rtl' | 'ltr';
  onClick: (items: MediaItem[], index: number) => void;
}

const MediaGallery: React.FC<MediaGalleryProps> = ({ items, coverUrl, direction, onClick }) => {
  // Filter out cover from album if it's the same
  const albumItems = coverUrl 
    ? items.filter(item => item.url !== coverUrl)
    : items;
  
  if (albumItems.length === 0) return null;
  
  const isSingle = albumItems.length === 1;
  const isDouble = albumItems.length === 2;
  const isMultiple = albumItems.length > 2;
  
  return (
    <div className={`media-gallery ${isSingle ? 'single' : isDouble ? 'double' : 'multiple'} ${direction}`} dir={direction}>
      {isSingle && (
        <MediaItem 
          item={albumItems[0]} 
          index={0}
          onClick={() => onClick(albumItems, 0)}
        />
      )}
      
      {isDouble && (
        <>
          <MediaItem item={albumItems[0]} index={0} onClick={() => onClick(albumItems, 0)} />
          <MediaItem item={albumItems[1]} index={1} onClick={() => onClick(albumItems, 1)} />
        </>
      )}
      
      {isMultiple && (
        <>
          <MediaItem item={albumItems[0]} index={0} onClick={() => onClick(albumItems, 0)} />
          <MediaItem item={albumItems[1]} index={1} onClick={() => onClick(albumItems, 1)} />
          <MediaItem item={albumItems[2]} index={2} onClick={() => onClick(albumItems, 2)} />
          {albumItems.length > 3 && (
            <div className="media-more" onClick={() => onClick(albumItems, 3)}>
              <span>+{albumItems.length - 3}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

const MediaItem: React.FC<{item: MediaItem; index: number; onClick: () => void}> = ({ item, index, onClick }) => (
  <div className="media-item" onClick={onClick} role="button" tabIndex={0}>
    {item.type === 'video' ? (
      <video src={item.url} muted playsInline />
    ) : (
      <img src={item.url} alt="" loading="lazy" />
    )}
    {(item.caption_fa || item.caption_en) && (
      <div className="media-caption">{item.caption_fa || item.caption_en}</div>
    )}
  </div>
);
```

---

## ۷. مثال‌های کامل رندر شده (Complete Rendered Examples)

### ۷.۱ پست پروژه ایجاد شده (Project Created)

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 جان اسمیت @pm_john  ●  Project Owner                         │
│ 📁 پروژه «آلفا»  ·  ۲ ساعت پیش  ●  🟡 در انتظار تایید            │
├─────────────────────────────────────────────────────────────────┤
│  [Cover Image]                                                  │
│                                                                 │
│  پروژه «آلفا» ایجاد شد                                          │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [📁] پروژه آلفا                                           │   │
│  │      پروژه                                                │   │
│  └─────────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│  ❤️ 0    💬 0    🔄 0    🔖 0      [تایید] [رد]                │
└─────────────────────────────────────────────────────────────────┘
```

### ۷.۲ پست فعالیت آپدیت شده (Activity Updated - Cover Changed)

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 سارا احمدی @sara_designer  ●  Coordinator                    │
│ 📁 پروژه «آلفا» / 📋 فعالیت «طراحی UI»  ·  ۱ ساعت پیش  ●  ✅ تایید شده │
├─────────────────────────────────────────────────────────────────┤
│  [Cover Image - Updated]                                        │
│                                                                 │
│  تصویر کاور به‌روزرسانی شد                                      │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [🖼️] طراحی UI                                             │   │
│  │      فعالیت  ·  پروژه آلفا                                │   │
│  └─────────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│  ❤️ 5    💬 2    🔄 1    🔖 3      [حذف پست]                   │
└─────────────────────────────────────────────────────────────────┘
```

### ۷.۳ پست منبع برای فروش (Resource For Sale)

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 احمد محمدی @ahmad_dev  ●  Provider                           │
│ 📁 پروژه «بتا» / 📦 منبع «UI Kit»  ·  ۳۰ دقیقه پیش  ●  🟡 در انتظار تایید │
├─────────────────────────────────────────────────────────────────┤
│  [Cover Image - For Sale Badge]                                 │
│                                                                 │
│  منبع «UI Kit» برای فروش در دسترس است                          │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [🏷️] UI Kit                                              │   │
│  │      تحویلی  ·  پروژه بتا          [برای فروش]            │   │
│  └─────────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│  ❤️ 0    💬 0    🔄 0    🔖 0      [تایید] [رد]                │
└─────────────────────────────────────────────────────────────────┘
```

### ۷.۴ پست مدیا آپدیت شده (Media Changed - Album)

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 جان اسمیت @pm_john  ●  Project Owner                         │
│ 📁 پروژه «گاما»  ·  ۱۰ دقیقه پیش  ●  ✅ تایید شده               │
├─────────────────────────────────────────────────────────────────┤
│  [Cover Image]                                                  │
│                                                                 │
│  مدیا به‌روزرسانی شد                                            │
│                                                                 │
│  ┌───┬───┬───┐                                                   │
│  │ 🖼️│ 🖼️│ +3 │   ← 5 عکس در آلبوم (۳ نمایش داده شده)          │
│  └───┴───┴───┘                                                   │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [📁] پروژه گاما                                           │   │
│  │      پروژه                                                │   │
│  └─────────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│  ❤️ 12   💬 3    🔄 2    🔖 5      [حذف پست]                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## ۸. RTL/LTR CSS Utilities

```css
/* Global direction support */
[dir="rtl"] {
  --text-align-start: right;
  --text-align-end: left;
  --margin-start: margin-right;
  --margin-end: margin-left;
  --padding-start: padding-right;
  --padding-end: padding-left;
  --border-start: border-right;
  --border-end: border-left;
}

[dir="ltr"] {
  --text-align-start: left;
  --text-align-end: right;
  --margin-start: margin-left;
  --margin-end: margin-right;
  --padding-start: padding-left;
  --padding-end: padding-right;
  --border-start: border-left;
  --border-end: border-right;
}

/* Post Card */
.post-card {
  direction: var(--direction, ltr);
  text-align: var(--text-align-start);
}

.post-card[dir="rtl"] {
  --direction: rtl;
}

.post-card[dir="ltr"] {
  --direction: ltr;
}

/* Content text - preserve line breaks, handle mixed content */
.post-text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  font-size: 15px;
}

/* Entity links - inline with proper direction */
.entity-link {
  color: var(--primary);
  text-decoration: none;
  font-weight: 500;
  border-bottom: 1px solid transparent;
  transition: border-color 0.2s;
  direction: inherit;
  unicode-bidi: isolate;
}

.entity-link:hover {
  border-bottom-color: var(--primary);
}

/* Badges - RTL aware */
.status-badge,
.primary-role-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

/* Media gallery - responsive grid */
.media-gallery {
  display: grid;
  gap: 4px;
  border-radius: 12px;
  overflow: hidden;
}

.media-gallery.single {
  grid-template-columns: 1fr;
  aspect-ratio: 16/9;
  max-height: 500px;
}

.media-gallery.double {
  grid-template-columns: 1fr 1fr;
  aspect-ratio: 16/9;
}

.media-gallery.multiple {
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: 1fr 1fr;
}

.media-item {
  position: relative;
  overflow: hidden;
  background: var(--surface-variant);
}

.media-item img,
.media-item video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.media-item:hover img {
  transform: scale(1.05);
}

.media-more {
  position: relative;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 600;
}

.media-more::before {
  content: '';
  position: absolute;
  inset: 0;
  background: inherit;
}

/* Entity Rich Card */
.entity-rich-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  text-decoration: none;
  color: inherit;
  transition: all 0.2s ease;
}

.entity-rich-card:hover {
  border-color: var(--primary);
  box-shadow: var(--shadow-md);
}

.entity-card-cover {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  background-size: cover;
  background-position: center;
  position: relative;
  flex-shrink: 0;
}

.entity-card-content {
  flex: 1;
  min-width: 0;
}

.entity-type-badge {
  display: inline-block;
  padding: 2px 6px;
  background: var(--primary-light);
  color: var(--primary);
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.entity-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 0 0 4px;
}

.entity-project,
.entity-activity {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
```

---

## ۹. Utility Functions

```typescript
// utils/postUtils.ts

// Format relative time
export const formatRelativeTime = (dateString: string, locale: 'fa' | 'en'): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  const labels = {
    fa: {
      justNow: 'همین الان',
      mins: 'دقیقه پیش',
      hours: 'ساعت پیش',
      days: 'روز پیش',
      at: 'در'
    },
    en: {
      justNow: 'Just now',
      mins: 'min ago',
      hours: 'hr ago',
      days: 'days ago',
      at: 'at'
    }
  };
  
  const l = labels[locale];
  
  if (diffMins < 1) return l.justNow;
  if (diffMins < 60) return `${diffMins} ${l.mins}`;
  if (diffHours < 24) return `${diffHours} ${l.hours}`;
  if (diffDays < 7) return `${diffDays} ${l.days}`;
  
  // Full date for older
  return date.toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

// Escape HTML for safe rendering
export const escapeHtml = (text: string): string => {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
};

// Get entity link URL
export const getEntityUrl = (entityType: string, entityId: string, projectId?: string): string => {
  switch (entityType) {
    case 'project':
      return `/projects/${entityId}`;
    case 'activity':
      return `/projects/${projectId}/activities/${entityId}`;
    case 'resource':
      return `/resources/${entityId}`;
    default:
      return '#';
  }
};

// Determine resource label
export const getResourceLabel = (resourceData: any, locale: 'fa' | 'en'): string => {
  const isDeliverable = resourceData?.metadata?.isDeliverable === true || 
                        resourceData?.resource_status === 'for_sale';
  return locale === 'fa' 
    ? (isDeliverable ? 'تحویلی' : 'سرویس')
    : (isDeliverable ? 'Deliverable' : 'Resource');
};
```

---

## ۱۰. State Management (React Query / SWR)

```typescript
// hooks/usePosts.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface PostsQueryParams {
  entityType?: 'project' | 'activity' | 'resource';
  entityId?: string;
  projectId?: string;
  activityId?: string;
  status?: 'active' | 'pending_approval' | 'all';
  locale: 'fa' | 'en';
  cursor?: string;
  limit?: number;
}

export const usePosts = (params: PostsQueryParams) => {
  return useQuery({
    queryKey: ['posts', params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) searchParams.append(key, String(value));
      });
      const res = await fetch(`/api/v1/posts?${searchParams}`);
      return res.json();
    }
  });
};

export const useLikePost = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => 
      fetch(`/api/v1/posts/${postId}/like`, { method: 'POST' }).then(r => r.json()),
    onSuccess: (data, postId) => {
      queryClient.setQueryData(['posts'], (old: any) => 
        old?.map((post: Post) => 
          post.id === postId ? { ...post, ...data } : post
        )
      );
    }
  });
};

export const useApprovePost = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => 
      fetch(`/api/v1/posts/${postId}/approve`, { method: 'POST' }).then(r => r.json()),
    onSuccess: (data, postId) => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['posts', 'pending-approval'] });
    }
  });
};
```

---

این پترن نمایش کامل، دوزبانه، RTL/LTR-aware و شامل تمام состояثت‌های پست (pending/approved/rejected) با اکشن‌های نقش اصلی است.