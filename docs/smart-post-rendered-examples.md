# مثال‌های رندر شده کامل برای تمام انواع رویداد پست‌های هوشمند

این سند تمام نوع رویدادهای پشتیبانی‌شده در سیستم Smart Posts را با متن نهایی رندر شده (Persian RTL و English LTR) مستند می‌کند.

---

## ۱. چرخه حیات موجودیت (Lifecycle Events)

### ۱.۱ پروژه (Project)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `project_created` | `{projectName: "پروژه آلفا"}` | **پروژه «آلفا» ایجاد شد** | **Project "Alpha" created** |
| `project_updated` | `{projectName: "پروژه آلفا"}` | **پروژه «آلفا» به‌روزرسانی شد** | **Project "Alpha" updated** |
| `project_deleted` | `{projectName: "پروژه آلفا"}` | **پروژه «آلفا» حذف شد** | **Project "Alpha" deleted** |

### ۱.۲ فعالیت (Activity)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `activity_created` | `{activityName: "طراحی UI"}` | **فعالیت «طراحی UI» ایجاد شد** | **Activity "UI Design" created** |
| `activity_created_to_project` | `{activityName: "طراحی UI", projectName: "پروژه آلفا"}` | **فعالیت «طراحی UI» به پروژه «آلفا» اضافه شد** | **Activity "UI Design" added to project "Alpha"** |
| `activity_updated` | `{activityName: "طراحی UI"}` | **فعالیت «طراحی UI» به‌روزرسانی شد** | **Activity "UI Design" updated** |
| `activity_updated_in_project` | `{activityName: "طراحی UI", projectName: "پروژه آلفا"}` | **فعالیت «طراحی UI» در پروژه «آلفا» به‌روزرسانی شد** | **Activity "UI Design" in project "Alpha" updated** |
| `activity_deleted` | `{activityName: "طراحی UI"}` | **فعالیت «طراحی UI» حذف شد** | **Activity "UI Design" deleted** |
| `activity_deleted_from_project` | `{activityName: "طراحی UI", projectName: "پروژه آلفا"}` | **فعالیت «طراحی UI» از پروژه «آلفا» حذف شد** | **Activity "UI Design" removed from project "Alpha"** |

### ۱.۳ منبع/سرویس (Resource)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `resource_added` | `{resourceLabel: "توسعه فرانت‌اند"}` | **سرویس «توسعه فرانت‌اند» اضافه شد** | **Resource "Frontend Development" added** |
| `resource_added_to_project` | `{resourceLabel: "توسعه فرانت‌اند", projectName: "پروژه آلفا"}` | **سرویس «توسعه فرانت‌اند» به پروژه «آلفا» اضافه شد** | **Resource "Frontend Development" added to project "Alpha"** |
| `resource_added_to_activity` | `{resourceLabel: "توسعه فرانت‌اند", activityName: "توسعه"}` | **سرویس «توسعه فرانت‌اند» به فعالیت «توسعه» اضافه شد** | **Resource "Frontend Development" added to activity "Development"** |
| `resource_added_to_activity_project` | `{resourceLabel: "توسعه فرانت‌اند", activityName: "توسعه", projectName: "پروژه آلفا"}` | **سرویس «توسعه فرانت‌اند» به فعالیت «توسعه» در پروژه «آلفا» اضافه شد** | **Resource "Frontend Development" added to activity "Development" in project "Alpha"** |
| `resource_updated` | `{resourceLabel: "توسعه فرانت‌اند"}` | **سرویس «توسعه فرانت‌اند» به‌روزرسانی شد** | **Resource "Frontend Development" updated** |
| `resource_deleted` | `{resourceLabel: "توسعه فرانت‌اند"}` | **سرویس «توسعه فرانت‌اند» حذف شد** | **Resource "Frontend Development" deleted** |

> **نکته:** `resourceLabel` برای deliverableها به «تحویلی» و برای موارد عادی به «سرویس» ترجمه می‌شود.

---

## ۲. مدیا و کاور (Media & Cover Events)

### ۲.۱ مدیا

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `media_added` | `{}` | **مدیا اضافه شد** | **Media added** |
| `media_added_to_project` | `{projectName: "پروژه آلفا"}` | **مدیا به پروژه «آلفا» اضافه شد** | **Media added to project "Alpha"** |
| `media_added_to_activity` | `{activityName: "طراحی UI"}` | **مدیا به فعالیت «طراحی UI» اضافه شد** | **Media added to activity "UI Design"** |
| `media_removed` | `{}` | **مدیا حذف شد** | **Media removed** |
| `media_removed_from_project` | `{projectName: "پروژه آلفا"}` | **مدیا از پروژه «آلفا» حذف شد** | **Media removed from project "Alpha"** |
| `media_removed_from_activity` | `{activityName: "طراحی UI"}` | **مدیا از فعالیت «طراحی UI» حذف شد** | **Media removed from activity "UI Design"** |
| `media_changed` | `{}` | **مدیا تغییر کرد** | **Media changed** |
| `media_changed_in_project` | `{projectName: "پروژه آلفا"}` | **مدیا در پروژه «آلفا» تغییر کرد** | **Media changed in project "Alpha"** |
| `media_changed_in_activity` | `{activityName: "طراحی UI"}` | **مدیا در فعالیت «طراحی UI» تغییر کرد** | **Media changed in activity "UI Design"** |

### ۲.۲ کاور (Cover Image)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `cover_changed` | `{actor: "سارا احمدی"}` | **تصویر کاور توسط سارا احمدی به‌روزرسانی شد** | **Cover image updated by Sara Ahmadi** |
| `cover_removed` | `{actor: "سارا احمدی"}` | **تصویر کاور توسط سارا احمدی حذف شد** | **Cover image removed by Sara Ahmadi** |

---

## ۳. تیم و تخصیص (Team & Assignment Events)

### ۳.۱ عضو تیم

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `team_member_added` | `{actor: "احمد محمدی", role: "توسعه‌دهنده"}` | **احمد محمدی به عنوان توسعه‌دهنده اضافه شد** | **Ahmad Mohammadi added as Developer** |
| `team_member_removed` | `{actor: "احمد محمدی"}` | **احمد محمدی حذف شد** | **Ahmad Mohammadi removed** |

### ۳.۲ سند (Document)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `document_added` | `{actor: "سارا احمدی", documentTitle: "برندبوک"}` | **سند «برندبوک» توسط سارا احمدی اضافه شد** | **Document "Brandbook" added by Sara Ahmadi** |
| `document_added_no_title` | `{actor: "سارا احمدی"}` | **سند توسط سارا احمدی اضافه شد** | **Document added by Sara Ahmadi** |
| `document_removed` | `{actor: "سارا احمدی"}` | **سند توسط سارا احمدی حذف شد** | **Document removed by Sara Ahmadi** |

---

## ۴. برنامه زمانی و وظیفه‌ها (Schedule & Task Events)

### ۴.۱ برنامه زمانی

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `schedule_updated` | `{actor: "مدیر پروژه"}` | **برنامه زمانی توسط مدیر پروژه به‌روزرسانی شد** | **Schedule updated by Project Manager** |

### ۴.۲ نقاط عطف (Milestones)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `milestone_added` | `{actor: "مدیر پروژه"}` | **نقطه عطف توسط مدیر پروژه اضافه شد** | **Milestone added by Project Manager** |
| `milestone_updated` | `{actor: "مدیر پروژه"}` | **نقطه عطف توسط مدیر پروژه به‌روزرسانی شد** | **Milestone updated by Project Manager** |
| `milestone_removed` | `{actor: "مدیر پروژه"}` | **نقطه عطف توسط مدیر پروژه حذف شد** | **Milestone removed by Project Manager** |

### ۴.۳ وظیفه‌ها (Tasks)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `task_added` | `{actor: "احمد محمدی"}` | **وظیفه توسط احمد محمدی اضافه شد** | **Task added by Ahmad Mohammadi** |
| `task_updated` | `{actor: "احمد محمدی"}` | **وظیفه توسط احمد محمدی به‌روزرسانی شد** | **Task updated by Ahmad Mohammadi** |
| `task_removed` | `{actor: "احمد محمدی"}` | **وظیفه توسط احمد محمدی حذف شد** | **Task removed by Ahmad Mohammadi** |

---

## ۵. تغییر فیلدها (Field Changes)

| نوع رویداد | پارامترها | فارسی (RTL) | انگلیسی (LTR) |
|------------|-----------|-------------|---------------|
| `field_updated` | `{actor: "سارا احمدی", field: "توضیحات"}` | **توضیحات توسط سارا احمدی به‌روزرسانی شد** | **Description updated by Sara Ahmadi** |
| `field_updated_no_field` | `{actor: "سارا احمدی"}` | **به‌روزرسانی توسط سارا احمدی** | **Updated by Sara Ahmadi** |

---

## ۶. مثال‌های کامل با Context (Full Rendered Examples)

### ۶.۱ سناریو: پروژه با فعالیت و منبع

```
┌─────────────────────────────────────────────────────────────────┐
│  📌 پروژه «آلفا»                                                    │
│  ─────────────────────────────────────────────────────────────  │
│  ✅ پروژه «آلفا» ایجاد شد                                          │
│     └─ Project "Alpha" created                                   │
│                                                                 │
│  📋 فعالیت «تحلیل نیازمندی‌ها» اضافه شد                           │
│     └─ Activity "Requirements Analysis" added to project "Alpha"│
│                                                                 │
│  👥 احمد محمدی به عنوان تحلیل‌گر اضافه شد                          │
│     └─ Ahmad Mohammadi added as Analyst                          │
│                                                                 │
│  📄 سند «برندبوک» اضافه شد                                        │
│     └─ Document "Brandbook" added                                │
│                                                                 │
│  🖼️ کاور پروژه به‌روزرسانی شد                                      │
│     └─ Cover image updated                                       │
│                                                                 │
│  📅 برنامه زمانی به‌روزرسانی شد                                    │
│     └─ Schedule updated                                          │
│                                                                 │
│  🎯 نقطه عطف «Kick-off» اضافه شد                                  │
│     └─ Milestone "Kick-off" added                                │
│                                                                 │
│  ✅ وظیفه «مصاحبه با مشتری» اضافه شد                                 │
│     └─ Task "Client Interview" added                             │
│                                                                 │
│  🛠️ سرویس «طراحی UX» به فعالیت اضافه شد                            │
│     └─ Resource "UX Design" added to activity "Requirements"     │
│                                                                 │
│  🖼️ مدیا به فعالیت اضافه شد                                        │
│     └─ Media added to activity "Requirements Analysis"           │
└─────────────────────────────────────────────────────────────────┘
```

### ۶.۲ سناریو: آپدیت پروژه با جزئیات تغییر

```
┌─────────────────────────────────────────────────────────────────┐
│  🔄 پروژه «آلفا» - به‌روزرسانی شده                                │
│  ─────────────────────────────────────────────────────────────  │
│  📝 پروژه «آلفا» به‌روزرسانی شد: برنامه زمانی، تیم، کاور          │
│     └─ Project "Alpha" updated: schedule, team, cover           │
│                                                                 │
│  📋 تغییرات جزئی:                                               │
│     ├─ 🎯 برنامه زمانی: نقطه عطف «MVP» اضافه شد                  │
│     │   └─ Milestone "MVP" added by Project Manager             │
│     ├─ 👥 تیم: سارا احمدی به عنوان طراح اضافه شد                 │
│     │   └─ Sara Ahmadi added as Designer                        │
│     ├─ 🖼️ کاور: تصویر کاور به‌روزرسانی شد                        │
│     │   └─ Cover image updated by Sara Ahmadi                   │
│     └─ 📄 سند: «قرارداد» اضافه شد                                │
│         └─ Document "Contract" added by Sara Ahmadi             │
└─────────────────────────────────────────────────────────────────┘
```

### ۶.۳ سناریو: فعالیت با منبع تحویلی (Deliverable)

```
┌─────────────────────────────────────────────────────────────────┐
│  📦 فعالیت «توسعه فرانت‌اند» - تحویل شده                          │
│  ─────────────────────────────────────────────────────────────  │
│  ✅ تحویلی «UI Kit کامل» به فعالیت «توسعه فرانت‌اند»              │
│     در پروژه «آلفا» اضافه شد                                    │
│     └─ Deliverable "Complete UI Kit" added to activity          │
│         "Frontend Development" in project "Alpha"               │
│                                                                 │
│  📄 سند «استایل گاید» اضافه شد                                   │
│     └─ Document "Style Guide" added                             │
│                                                                 │
│  🖼️ کاور فعالیت به‌روزرسانی شد                                    │
│     └─ Cover image updated                                      │
│                                                                 │
│  ✅ وظیفه «پیاده‌سازی کامپوننت‌ها» کامل شد                          │
│     └─ Task "Implement Components" completed                    │
└─────────────────────────────────────────────────────────────────┘
```

### ۶.۴ سناریو: حذف موجودیت‌ها

```
┌─────────────────────────────────────────────────────────────────┐
│  🗑️ عملیات حذف                                                     │
│  ─────────────────────────────────────────────────────────────  │
│  🗑️ پروژه «بتا» حذف شد                                            │
│     └─ Project "Beta" deleted                                    │
│     🔸 تمام پست‌های مرتبط آرشیو شدند                              │
│                                                                 │
│  🗑️ فعالیت «تست» از پروژه «آلفا» حذف شد                            │
│     └─ Activity "Testing" removed from project "Alpha"          │
│                                                                 │
│  🗑️ سرویس «API قدیمی» حذف شد                                      │
│     └─ Resource "Legacy API" deleted                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## ۷. قالب JSON برای Frontend (API Response)

### ۷.۱ پست پروژه ایجاد شده

```json
{
  "id": "post-uuid-1",
  "type": "project_created",
  "post_category": "auto",
  "content_fa": "پروژه «آلفا» ایجاد شد",
  "content_en": "Project \"Alpha\" created",
  "entity_data": {
    "title": "پروژه آلفا",
    "name": "Alpha",
    "cover_image_url": "https://cdn.example.com/covers/alpha.jpg",
    "media_urls": []
  },
  "author": {
    "id": "user-uuid-1",
    "name": "جون اسمیت",
    "username": "pm_john",
    "avatar": "https://cdn.example.com/avatars/john.jpg"
  },
  "metadata": {
    "projectId": "project-uuid-1",
    "projectName": "آلفا"
  }
}
```

### ۷.۲ پست فعالیت آپدیت شده با جزئیات

```json
{
  "id": "post-uuid-2",
  "type": "activity_updated",
  "last_known_type": "activity_updated",
  "post_category": "auto",
  "content_fa": "فعالیت «طراحی UI» در پروژه «آلفا» به‌روزرسانی شد",
  "content_en": "Activity \"UI Design\" in project \"Alpha\" updated",
  "entity_data": {
    "title": "طراحی UI",
    "name": "UI Design",
    "cover_image_url": "https://cdn.example.com/covers/ui-design.jpg",
    "media_urls": [
      "https://cdn.example.com/media/ui-mockup-1.png",
      "https://cdn.example.com/media/ui-mockup-2.png"
    ]
  },
  "author": {
    "id": "user-uuid-2",
    "name": "سارا احمدی",
    "username": "sara_designer",
    "avatar": "https://cdn.example.com/avatars/sara.jpg"
  },
  "metadata": {
    "projectId": "project-uuid-1",
    "projectName": "آلفا",
    "activityId": "activity-uuid-1",
    "activityName": "طراحی UI",
    "changeFields": ["cover_image_url", "schedule"],
    "changeDetails": {
      "action": "cover_changed",
      "actor": "سارا احمدی"
    }
  }
}
```

### ۷.۳ پست منبع تحویلی اضافه شده

```json
{
  "id": "post-uuid-3",
  "type": "resource_added",
  "post_category": "auto",
  "content_fa": "تحویلی «UI Kit کامل» به فعالیت «توسعه فرانت‌اند» در پروژه «آلفا» اضافه شد",
  "content_en": "Deliverable \"Complete UI Kit\" added to activity \"Frontend Development\" in project \"Alpha\"",
  "entity_data": {
    "title": "UI Kit کامل",
    "name": "Complete UI Kit",
    "servicename": "",
    "cover_image_url": "https://cdn.example.com/resources/ui-kit-cover.jpg",
    "media_urls": [
      "https://cdn.example.com/resources/ui-kit/buttons.png",
      "https://cdn.example.com/resources/ui-kit/forms.png",
      "https://cdn.example.com/resources/ui-kit/modals.png"
    ]
  },
  "author": {
    "id": "user-uuid-3",
    "name": "احمد محمدی",
    "username": "ahmad_dev",
    "avatar": "https://cdn.example.com/avatars/ahmad.jpg"
  },
  "metadata": {
    "projectId": "project-uuid-1",
    "projectName": "آلفا",
    "activityId": "activity-uuid-2",
    "activityName": "توسعه فرانت‌اند",
    "resourceId": "resource-uuid-1",
    "resourceLabel": "UI Kit کامل",
    "isDeliverable": true
  }
}
```

### ۷.۴ پست تغییر تیم

```json
{
  "id": "post-uuid-4",
  "type": "project_updated",
  "last_known_type": "project_updated",
  "post_category": "auto",
  "content_fa": "پروژه «آلفا» به‌روزرسانی شد: تیم",
  "content_en": "Project \"Alpha\" updated: team",
  "entity_data": {
    "title": "پروژه آلفا",
    "name": "Alpha",
    "cover_image_url": "https://cdn.example.com/covers/alpha.jpg",
    "media_urls": []
  },
  "author": {
    "id": "user-uuid-1",
    "name": "جون اسمیت",
    "username": "pm_john",
    "avatar": "https://cdn.example.com/avatars/john.jpg"
  },
  "metadata": {
    "projectId": "project-uuid-1",
    "projectName": "آلفا",
    "changeFields": ["team"],
    "changeDetails": {
      "action": "team_member_added",
      "userName": "سارا احمدی",
      "role": "طراح UI/UX"
    }
  }
}
```

### ۷.۵ پست تغییر فیلد

```json
{
  "id": "post-uuid-5",
  "type": "activity_updated",
  "last_known_type": "activity_updated",
  "post_category": "auto",
  "content_fa": "توضیحات فعالیت «طراحی UI» توسط سارا احمدی به‌روزرسانی شد",
  "content_en": "Description of activity \"UI Design\" updated by Sara Ahmadi",
  "entity_data": {
    "title": "طراحی UI",
    "name": "UI Design",
    "cover_image_url": "https://cdn.example.com/covers/ui-design.jpg",
    "media_urls": []
  },
  "author": {
    "id": "user-uuid-2",
    "name": "سارا احمدی",
    "username": "sara_designer",
    "avatar": "https://cdn.example.com/avatars/sara.jpg"
  },
  "metadata": {
    "projectId": "project-uuid-1",
    "projectName": "آلفا",
    "activityId": "activity-uuid-1",
    "activityName": "طراحی UI",
    "changeFields": ["description"],
    "changeDetails": {
      "action": "field_updated",
      "actor": "سارا احمدی",
      "field": "توضیحات"
    }
  }
}
```

---

## ۸. Mapping کامل Type → i18n Key

| Event Type | i18n Key (Base) | Category | Requires Actor | Requires Entity Context |
|------------|-----------------|----------|----------------|------------------------|
| `project_created` | `smartPost.project_created` | lifecycle | ❌ | projectName |
| `project_updated` | `smartPost.project_updated` | lifecycle | ❌ | projectName |
| `project_deleted` | `smartPost.project_deleted` | lifecycle | ❌ | projectName |
| `activity_created` | `smartPost.activity_created` | lifecycle | ❌ | activityName |
| `activity_created_to_project` | `smartPost.activity_created_to_project` | lifecycle | ❌ | activityName, projectName |
| `activity_updated` | `smartPost.activity_updated` | lifecycle | ❌ | activityName |
| `activity_updated_in_project` | `smartPost.activity_updated_in_project` | lifecycle | ❌ | activityName, projectName |
| `activity_deleted` | `smartPost.activity_deleted` | lifecycle | ❌ | activityName |
| `activity_deleted_from_project` | `smartPost.activity_deleted_from_project` | lifecycle | ❌ | activityName, projectName |
| `resource_added` | `smartPost.resource_added` | lifecycle | ❌ | resourceLabel |
| `resource_added_to_project` | `smartPost.resource_added_to_project` | lifecycle | ❌ | resourceLabel, projectName |
| `resource_added_to_activity` | `smartPost.resource_added_to_activity` | lifecycle | ❌ | resourceLabel, activityName |
| `resource_added_to_activity_project` | `smartPost.resource_added_to_activity_project` | lifecycle | ❌ | resourceLabel, activityName, projectName |
| `resource_updated` | `smartPost.resource_updated` | lifecycle | ❌ | resourceLabel |
| `resource_deleted` | `smartPost.resource_deleted` | lifecycle | ❌ | resourceLabel |
| `media_added` | `smartPost.media_added` | media | ✅ (optional) | projectName/activityName |
| `media_added_to_project` | `smartPost.media_added_to_project` | media | ✅ (optional) | projectName |
| `media_added_to_activity` | `smartPost.media_added_to_activity` | media | ✅ (optional) | activityName |
| `media_removed` | `smartPost.media_removed` | media | ✅ (optional) | projectName/activityName |
| `media_removed_from_project` | `smartPost.media_removed_from_project` | media | ✅ (optional) | projectName |
| `media_removed_from_activity` | `smartPost.media_removed_from_activity` | media | ✅ (optional) | activityName |
| `media_changed` | `smartPost.media_changed` | media | ✅ (optional) | projectName/activityName |
| `media_changed_in_project` | `smartPost.media_changed_in_project` | media | ✅ (optional) | projectName |
| `media_changed_in_activity` | `smartPost.media_changed_in_activity` | media | ✅ (optional) | activityName |
| `cover_changed` | `smartPost.change.cover_changed` | media | ✅ | - |
| `cover_removed` | `smartPost.change.cover_removed` | media | ✅ | - |
| `team_member_added` | `smartPost.change.team_member_added` | team | ✅ | role |
| `team_member_removed` | `smartPost.change.team_member_removed` | team | ✅ | - |
| `document_added` | `smartPost.change.document_added` | document | ✅ | documentTitle (optional) |
| `document_added_no_title` | `smartPost.change.document_added_no_title` | document | ✅ | - |
| `document_removed` | `smartPost.change.document_removed` | document | ✅ | - |
| `schedule_updated` | `smartPost.change.schedule_updated` | schedule | ✅ | - |
| `milestone_added` | `smartPost.change.milestone_added` | schedule | ✅ | - |
| `milestone_updated` | `smartPost.change.milestone_updated` | schedule | ✅ | - |
| `milestone_removed` | `smartPost.change.milestone_removed` | schedule | ✅ | - |
| `task_added` | `smartPost.change.task_added` | schedule | ✅ | - |
| `task_updated` | `smartPost.change.task_updated` | schedule | ✅ | - |
| `task_removed` | `smartPost.change.task_removed` | schedule | ✅ | - |
| `field_updated` | `smartPost.change.field_updated` | field | ✅ | field |
| `field_updated_no_field` | `smartPost.change.field_updated_no_field` | field | ✅ | - |

---

## ۹. نکات مهم برای پیاده‌سازی Frontend

### ۹.۱ RTL/LTR Handling
```tsx
// همیشه direction را بر اساس locale تنظیم کنید
<div dir={locale === 'fa' ? 'rtl' : 'ltr'} className="post-content">
  {locale === 'fa' ? post.content_fa : post.content_en}
</div>
```

### ۹.۲ متغیرهای động (Interpolation)
```typescript
// تمام قالب‌ها از {{variable}} استفاده می‌کنند
const renderTemplate = (template: string, params: Record<string, string>) => {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => params[key] || '');
};
```

### ۹.۳ Fallback Chain
```typescript
// اولویت محتوا: content_fa/content_en → content → i18n key
const getContent = (post: Post, locale: 'fa' | 'en') => {
  if (locale === 'fa' && post.content_fa) return post.content_fa;
  if (locale === 'en' && post.content_en) return post.content_en;
  if (post.content) return post.content;
  // Fallback to i18n key if available
  return i18n.t(`smartPost.${post.type}`, locale, post.metadata);
};
```

### ۹.۴ Resource Label Logic
```typescript
const getResourceLabel = (resource: Resource, locale: 'fa' | 'en') => {
  const isDeliverable = resource.metadata?.isDeliverable === true;
  if (isDeliverable) {
    return locale === 'fa' ? 'تحویلی' : 'Deliverable';
  }
  return locale === 'fa' ? 'سرویس' : 'Resource';
};
```

---

## ۱۰. تست‌های پیشنهادی برای QA

| Test Case | Event Type | Expected FA | Expected EN |
|-----------|------------|-------------|-------------|
| TC-001 | project_created | پروژه «X» ایجاد شد | Project "X" created |
| TC-002 | activity_created_to_project | فعالیت «Y» به پروژه «X» اضافه شد | Activity "Y" added to project "X" |
| TC-003 | resource_added_to_activity_project (deliverable) | تحویلی «Z» به فعالیت «Y» در پروژه «X» اضافه شد | Deliverable "Z" added to activity "Y" in project "X" |
| TC-004 | team_member_added | «کاربر» به عنوان «نقش» اضافه شد | "User" added as "Role" |
| TC-005 | cover_changed | تصویر کاور توسط «کاربر» به‌روزرسانی شد | Cover image updated by "User" |
| TC-006 | field_updated | «فیلد» توسط «کاربر» به‌روزرسانی شد | "Field" updated by "User" |
| TC-007 | media_added_to_project | مدیا به پروژه «X» اضافه شد | Media added to project "X" |
| TC-008 | milestone_added | نقطه عطف توسط «کاربر» اضافه شد | Milestone added by "User" |

این مثال‌ها می‌توانند مستقیماً برای Unit Tests، Storybook Stories و E2E Tests استفاده شوند.