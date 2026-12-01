# Form Layout & Responsiveness Rules

## 1. Scope

These rules apply to every **view mode** and **edit mode** page/component across the entire frontend (`frontend-new/src`). They guarantee consistent layout, predictable responsiveness, and a uniform experience on mobile, tablet, and desktop.

All rules are built on professional **UI**, **UX**, and **Responsive Design** principles:

### UI Principles (User Interface Design)
- **Clarity**: Elements must be obvious and easy to understand.
- **Consistency**: Colors, fonts, and buttons must be uniform across the product.
- **Visual Feedback**: Users must see the result of their action (e.g., button state change).
- **Visual Hierarchy**: Important elements must stand out.
- **White Space**: Proper spacing improves readability.
- **Accessibility**: Design for all users, including those with visual or motor impairments.
- **Typography & Color**: Readable fonts and a brand-aligned color palette.

### UX Principles (User Experience Design)
- **User Research**: Understand user needs and behavior.
- **Usability**: The product must be simple and usable.
- **Information Architecture**: Logical organization of content.
- **Interaction Design**: How the system responds to users.
- **Learnability**: Users should be able to learn quickly.
- **User Satisfaction**: Experience should be pleasant and stress-free.
- **Usability Testing**: Real user validation.

### Responsive Design Principles
- **Fluid Grid**: Use relative units (`%`, `fr`) instead of fixed pixels.
- **Flexible Media**: Images and media scale within their containers.
- **Breakpoint-Driven Layouts**: Adjust layout at defined viewport widths.
- **Mobile First**: Start from mobile, then enhance for larger screens.
- **Relative Units**: Prefer `rem`, `em`, `vw`, `vh` over `px`.
- **Adaptive Navigation**: Menus collapse on mobile and expand on desktop.
- **Performance**: Optimize for fast loading on all devices.

---

## 2. Design Tokens & Breakpoints (Do Not Hardcode)

Use the existing design tokens and breakpoints exclusively. Never hardcode pixel values for layout.

| Token / Hook | Value | Usage |
|---|---|---|
| `tokens.breakpoints.xs` | `0px` | Mobile-first base |
| `tokens.breakpoints.sm` | `600px` | Small tablet / large phone |
| `tokens.breakpoints.md` | `900px` | Tablet / small desktop |
| `tokens.breakpoints.lg` | `1200px` | Desktop |
| `tokens.breakpoints.xl` | `1536px` | Large desktop |
| `useIsMobile()` | `max-width:600px` | Conditional rendering / sizing |
| `useIsTablet()` | `max-width:900px` | Conditional rendering / sizing |
| `useIsDesktop()` | `min-width:900px` | Conditional rendering / sizing |

Allowed spacing values: `tokens.spacing[0..16]` (e.g. `1`, `2`, `3`, `4`).  
Allowed typography sizes: `tokens.typography.fontSize.{xs,sm,base,lg,xl,2xl,3xl,4xl}`.

---

## 3. Page Container

Every page MUST wrap content in a single `Container`:

```tsx
<Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
```

- `maxWidth`: choose the smallest adequate value (`sm`, `md`, `lg`, `xl`, `false`). Default to `md` for forms.
- Horizontal padding MUST be responsive: `{ xs: 1, sm: 2, md: 3 }` so content never touches the screen edge on mobile.

---

## 4. Edit Mode Structure

### 4.1 Page Header

```tsx
<Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: { xs: 2, sm: 3 } }}>
  <Icon /> {/* optional */}
  <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
    {title}
  </Typography>
  {success && <Alert severity="success" sx={{ ml: 'auto' }}>...</Alert>}
</Box>
```

- `mb`: `{ xs: 2, sm: 3 }` — tight on mobile, roomier on desktop.
- Success/error alerts use `ml: 'auto'` to align right without breaking flow.

### 4.2 Form Card

```tsx
<Paper sx={{ p: { xs: 2, sm: 3 } }}>
  <Box component="form" onSubmit={handleSubmit(...)}>
    ...
  </Box>
</Paper>
```

- Paper padding MUST be responsive: `{ xs: 2, sm: 3 }`.
- The form tag MUST be a direct child of Paper (or a Box inside Paper).

### 4.3 Section Headers

Inside the form, group related fields under section headers:

```tsx
<Box sx={{ mb: 3 }}>
  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
    {t('section_title')}
  </Typography>
  {/* fields */}
</Box>
```

- Use `subtitle2` (or `subtitle1` for top-level tabs).
- `mb: 3` between sections.
- Do not place fields outside a section unless there are 3 or fewer total fields.

### 4.4 Field Layout (Grid)

Use `Grid container` with `spacing={3}` for form fields:

```tsx
<Grid container spacing={3}>
  <Grid item xs={12} sm={6}>
    <TextField ... />
  </Grid>
  <Grid item xs={12} sm={6}>
    <TextField ... />
  </Grid>
</Grid>
```

**Rules:**
- Every `Grid item` MUST start with `xs={12}` (full width on mobile).
- Paired fields (e.g. first name + last name, country code + phone) MUST use `sm={6}` on each.
- Single fields that should stay full-width on all screens use only `xs={12}`.
- Never use `md={...}` unless the field is part of a 3-column layout on desktop. If 3 columns are needed, use `xs={12} md={4}`.
- Do NOT nest Grid inside Grid unless absolutely necessary. Prefer one flat Grid per form section.
- `spacing={3}` is the default. Use `spacing={2}` only for compact dialogs.

### 4.5 Input Sizing

- All `TextField` / custom `Input` inside forms MUST use `size="small"`.
- All inputs MUST use `fullWidth`.
- Labels MUST have `InputLabelProps={{ shrink: true }}`.
- Do NOT set fixed widths on inputs. Let `Grid` control width.

```tsx
<TextField
  size="small"
  fullWidth
  label={t('field_label')}
  InputLabelProps={{ shrink: true }}
  {...register('fieldName')}
  error={!!errors.fieldName}
  helperText={errors.fieldName?.message}
/>
```

### 4.6 Action Buttons (Save / Cancel)

Place action buttons in a sticky footer or at the bottom of the form:

```tsx
<Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
  <Button variant="outlined" onClick={handleCancel} disabled={isLoading}>
    {t('cancel')}
  </Button>
  <Button type="submit" variant="contained" disabled={isLoading}>
    {isLoading ? <CircularProgress size={24} /> : t('save')}
  </Button>
</Box>
```

- `justifyContent: 'flex-end'` — buttons align right.
- `gap: 2` between buttons.
- `mt: 3` separates from last field.
- Use `size="small"` for buttons in dialogs; default size for page-level forms.
- For tabbed settings (like Settings.tsx), place actions outside the `Paper` in a sticky/fixed bar or below the Paper.

---

## 5. View Mode Structure

### 5.1 Read-Only Fields

Present fields as label-value pairs:

```tsx
<Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
  <Box>
    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
      {t('label')}
    </Typography>
    <Typography variant="body2" sx={{ mt: 0.5 }}>
      {value || '—'}
    </Typography>
  </Box>
</Box>
```

- Use `caption` for labels, `body2` for values.
- `gap: 2` between field rows.
- For related fields that are short, use a responsive Grid:

```tsx
<Grid container spacing={3}>
  <Grid item xs={12} sm={6}>
    {/* label-value pair */}
  </Grid>
  <Grid item xs={12} sm={6}>
    {/* label-value pair */}
  </Grid>
</Grid>
```

### 5.2 Section Divider

Between sections in view mode, use a divider:

```tsx
<Divider sx={{ my: 3 }} />
```

### 5.3 Edit Trigger

If the user can edit, place the edit button at the top-right of the section:

```tsx
<Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
  <Typography variant="subtitle1" fontWeight={600}>
    {t('section_title')}
  </Typography>
  {canEdit && (
    <Button variant="outlined" size="small" onClick={handleEdit}>
      {t('edit')}
    </Button>
  )}
</Box>
```

---

## 6. Responsive Rules (Universal)

### 6.1 Mobile First

Always write styles mobile-first. Base styles = mobile. Add `sm:`, `md:`, `lg:` overrides for larger screens.

### 6.2 Typography Responsiveness

Page titles: `fontSize: { xs: '1.5rem', sm: '2rem' }`  
Section headers: `fontSize: { xs: '1rem', sm: '1.25rem' }`  
Body text: rely on MUI responsive defaults; avoid fixed sizes.

### 6.3 Spacing Responsiveness

- Section vertical spacing: `mb: { xs: 2, sm: 3 }` or `my: { xs: 2, sm: 3 }`.
- Card padding: `p: { xs: 2, sm: 3 }`.
- Button groups: `gap: { xs: 1, sm: 2 }` if buttons feel cramped on mobile.

### 6.4 Overflow & Scrolling

- Tables: wrap in `<TableContainer component={Paper} sx={{ overflowX: 'auto' }}>`.
- Tabs: use `variant="scrollable"` + `allowScrollButtonsMobile` on mobile.
- Long text: truncate with ellipsis or wrap; never let content overflow its container.

### 6.5 Touch Targets

- Buttons and icon buttons MUST be at least `40px` tall. Use `size="small"` only when parent padding provides enough touch area.
- Icon buttons: always provide an accessible label (`aria-label`).

---

## 7. RTL Support

- The app supports RTL (Persian/Farsi). Always use MUI's logical properties or `sx` with `marginInlineStart`, `marginInlineEnd`, `paddingInlineStart`, `paddingInlineEnd` when custom spacing is needed.
- Do NOT use `marginLeft` / `marginRight` / `paddingLeft` / `paddingRight` in shared components. Use `ml`, `mr`, `pl`, `pr` only in feature-specific code when direction is known.
- Grid and Flexbox automatically flip in RTL. Verify visually when adding new layouts.

---

## 8. Accessibility

- Every form field MUST have an associated label.
- Use `InputLabelProps={{ shrink: true }}` for all TextFields.
- Error states MUST set `error={Boolean(error)}` and pass the message to `helperText`.
- Buttons with icon-only content MUST have `aria-label`.
- Form submission on Enter MUST work (use `<Box component="form">` with `onSubmit`).

---

## 9. Naming Conventions

- Edit mode variable: `isEditing`
- View mode: default branch (no extra variable needed)
- Loading state per section: `isLoadingThis`
- Cancel handler: `handleCancel(sectionKey)`
- Submit handler: `handleSubmit((data) => onSubmit(data, sectionKey))`

---

## 10. Checklist for New Pages

Before merging any page with forms or detail views, verify:

- [ ] Wrapped in `Container` with responsive `px`.
- [ ] Edit form uses `Paper` with responsive `p`.
- [ ] Fields use `Grid container spacing={3}` with `xs={12}` on every item.
- [ ] Paired fields use `sm={6}`.
- [ ] All inputs use `size="small"` + `fullWidth` + `InputLabelProps={{ shrink: true }}`.
- [ ] Action buttons use `justifyContent: 'flex-end'` + `gap: 2`.
- [ ] View mode uses label-value pairs with responsive Grid where applicable.
- [ ] Sections separated by `Divider` or spacing, not raw margins.
- [ ] Typography and spacing use responsive object syntax (`{ xs: ..., sm: ... }`).
- [ ] No hardcoded `px` values for layout; only design tokens or responsive objects.
- [ ] RTL-compatible (no hardcoded LTR margins/paddings).
- [ ] Tables wrapped in `overflowX: 'auto'`.
- [ ] Touch targets >= 40px.
