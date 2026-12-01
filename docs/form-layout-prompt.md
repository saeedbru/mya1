# Prompt: Enforce Form Layout & Responsiveness Rules

Use this prompt whenever implementing or reviewing any **edit mode** or **view mode** page/component in the A1 Platform frontend.

---

## Prompt

You are implementing a new page or editing an existing page in the A1 Platform frontend (`frontend-new/src`). This page contains form fields (edit mode) and/or read-only data display (view mode).

Before writing any code, read and strictly follow `docs/form-layout-responsiveness-rules.md`. Those rules are mandatory.

This task must follow professional **UI**, **UX**, and **Responsive Design** principles defined in that document:
- **UI**: clarity, consistency, visual feedback, visual hierarchy, white space, accessibility, typography & color.
- **UX**: usability, information architecture, interaction design, learnability, user satisfaction.
- **Responsive**: fluid grid, flexible media, mobile-first breakpoints, adaptive navigation, performance.

### Implementation Requirements

1. **Container**: Wrap the entire page in `<Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>`. Choose a different `maxWidth` only if the content genuinely requires more width (e.g., wide tables → `lg`).

2. **Edit Mode Layout**:
   - Use `<Paper sx={{ p: { xs: 2, sm: 3 } }}>` as the form card.
   - Place the `<form>` tag directly inside the Paper.
   - Group fields into sections with `<Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>` headers.
   - Use `<Grid container spacing={3}>` for field layout.
   - Every `<Grid item>` MUST start with `xs={12}`.
   - Paired fields MUST use `xs={12} sm={6}`.
   - All inputs MUST use `size="small"`, `fullWidth`, and `InputLabelProps={{ shrink: true }}`.
   - Place Save/Cancel buttons in a Box with `display: 'flex'`, `justifyContent: 'flex-end'`, `gap: 2`, and `mt: 3`.

3. **View Mode Layout**:
   - Display fields as label-value pairs using `<Typography variant="caption" color="text.secondary">` for labels and `<Typography variant="body2">` for values.
   - Use `<Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>` or a responsive `<Grid container spacing={3}>` with `xs={12} sm={6}` for paired fields.
   - Separate sections with `<Divider sx={{ my: 3 }} />`.

4. **Responsiveness**:
   - Use responsive object syntax for all spacing and typography: `{ xs: ..., sm: ... }`.
   - Use design tokens from `tokens.ts` for colors, spacing, shadows, and border radius.
   - Use breakpoints from `breakpoints.ts` for conditional logic (via `useIsMobile`, `useIsTablet`, `useIsDesktop`).
   - Never hardcode pixel values for layout.
   - Wrap tables in `<TableContainer sx={{ overflowX: 'auto' }}>`.
   - Use `variant="scrollable"` + `allowScrollButtonsMobile` for Tabs on mobile.

5. **Accessibility & RTL**:
   - All inputs must have labels.
   - Icon-only buttons must have `aria-label`.
   - Do NOT use `marginLeft`/`marginRight`/`paddingLeft`/`paddingRight` in shared components. Use `ml`/`mr`/`pl`/`pr` only in feature-specific code, or use logical properties (`marginInlineStart`, etc.) for shared components.

### Review Checklist

After implementing, verify every item in Section 10 of `docs/form-layout-responsiveness-rules.md` before considering the task complete.

If you are reviewing existing code, flag any violations of the rules above and provide the exact fix.
