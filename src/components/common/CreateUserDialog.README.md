# CreateUserDialog Component

یک کامپوننت قابل استفاده مجدد برای ایجاد کاربر جدید در سیستم.

## استفاده

```jsx
import CreateUserDialog from '../../components/common/CreateUserDialog';

function MyComponent() {
  const [showDialog, setShowDialog] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  
  const handleUserCreated = async (createdUser) => {
    console.log('User created:', createdUser);
    // Refresh users list
    // Add user to your list/table
  };
  
  return (
    <>
      <button onClick={() => setShowDialog(true)}>
        Add New User
      </button>
      
      <CreateUserDialog
        open={showDialog}
        onClose={() => setShowDialog(false)}
        onUserCreated={handleUserCreated}
        initialUsername="john_doe"
        role="Team Member"
        allUsers={allUsers}
      />
    </>
  );
}
```

## Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `open` | boolean | Yes | - | کنترل نمایش/مخفی کردن dialog |
| `onClose` | function | Yes | - | تابع callback برای بستن dialog |
| `onUserCreated` | function | Yes | - | تابع callback که بعد از ایجاد موفق کاربر فراخوانی می‌شود. شیء کاربر ایجاد شده را دریافت می‌کند |
| `initialUsername` | string | No | "" | مقدار اولیه فیلد username |
| `role` | string | No | "" | نقش کاربر برای نمایش (مثلا "Project Manager") |
| `allUsers` | array | No | [] | آرایه کاربران موجود برای اعتبارسنجی تکراری نبودن |

## Features

- ✅ اعتبارسنجی خودکار ایمیل (regex)
- ✅ بررسی تکراری نبودن username، email، mobile
- ✅ نمایش خطاهای اعتبارسنجی زیر هر فیلد
- ✅ پاک کردن خطا هنگام تایپ
- ✅ غیرفعال کردن دکمه‌ها در حین ایجاد کاربر
- ✅ نمایش CircularProgress در حین ایجاد
- ✅ Reset خودکار form هنگام بسته شدن
- ✅ پشتیبانی کامل از چند زبانه (i18n)
- ✅ نمایش نقش کاربر (اختیاری)

## Validation Rules

### Username
- الزامی است
- نباید تکراری باشد (case-insensitive)

### Email
- الزامی است  
- باید فرمت معتبر ایمیل داشته باشد
- نباید تکراری باشد (case-insensitive)

### Mobile
- اختیاری است
- در صورت وارد کردن، نباید تکراری باشد

## Backend Endpoint

این کامپوننت با endpoint زیر ارتباط برقرار می‌کند:

```
POST /users/create-placeholder
Authorization: Bearer <token>

Body:
{
  "username": "string",
  "email": "string",
  "mobile": "string" (optional)
}

Response:
{
  "user": {
    "id": "uuid",
    "username": "string",
    "email": "string",
    "mobile": "string"
  }
}
```

## Translation Keys

کلیدهای ترجمه مورد استفاده:

- `createNewUser`
- `userNotFoundCreateNew`
- `username`
- `email`
- `mobile`
- `emailHelperText`
- `mobileHelperText`
- `projectRole`
- `cancel`
- `createAndAdd`
- `creating`
- `usernameRequired`
- `emailRequired`
- `invalidEmail`
- `emailAlreadyExists`
- `mobileAlreadyExists`
- `usernameAlreadyExists`
- `failedToCreateUser`
- `loginRequired`

## Examples

### مثال 1: افزودن کاربر به پروژه

```jsx
const handleUserCreated = async (createdUser) => {
  // Refresh users list
  const usersResp = await fetch(`${API_BASE}/public/users`);
  if (usersResp.ok) {
    const usersData = await usersResp.json();
    setAllUsers(usersData);
  }
  
  // Add to project team
  await addTeamMember(createdUser.username, 'Developer');
};

<CreateUserDialog
  open={showDialog}
  onClose={() => setShowDialog(false)}
  onUserCreated={handleUserCreated}
  initialUsername={enteredName}
  role="Software Developer"
  allUsers={allUsers}
/>
```

### مثال 2: ساده (بدون نقش)

```jsx
<CreateUserDialog
  open={showDialog}
  onClose={() => setShowDialog(false)}
  onUserCreated={(user) => console.log('Created:', user)}
  allUsers={allUsers}
/>
```

### مثال 3: با استفاده در Stakeholders

```jsx
const handleAddStakeholder = async () => {
  const userExists = allUsers.find(u => 
    u.username?.toLowerCase() === name.toLowerCase()
  );
  
  if (!userExists) {
    setNewUserUsername(name);
    setNewUserRole('Client');
    setShowDialog(true);
    return;
  }
  
  // User exists, proceed normally
  await addStakeholder(name, role);
};
```

## Notes

- کامپوننت به صورت خودکار form را هنگام باز و بسته شدن reset می‌کند
- تمام اعتبارسنجی‌ها قبل از ارسال به سرور انجام می‌شود
- در صورت خطای سرور، پیام مناسب به کاربر نمایش داده می‌شود
- فیلد username به صورت خودکار focus می‌شود
