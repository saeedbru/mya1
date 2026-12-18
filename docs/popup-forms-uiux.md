# Popup Forms UI/UX Unified Scenario

## Popup Form Inventory (MUI Dialog-based)
- common/AddActivityDialog, ConfirmDeleteDialog, ImageUploadDialog, Modal, EntityAutocomplete create-dialog
- activities: ActivityDetails dialogs (add member, task, document, marketplace list/confirm, transfer), ActivityList delete-confirm
- projects: ProjectList create, ProjectDetail (edit project dialog, marketplace list/confirm, transfer, team add/edit)
- resources: ResourceDetails (add member, upload docs/images, transfer, delete), AddResourceModal
- users/profile: UserProfile (document, CV, education, resource, task), CoverUpload/AvatarUpload dialogs
- admin: AdminUsers (edit/add/delete/status/password), Settings (disable-confirm, ads, slideshow), AdsManager, SlideshowManager
- messaging: MessagingPage new-conversation, ChatInterface preview/participants
- posts: CreatePost, EditPost, PostCard/PostDetails share & delete
- ai: AIPage demo chat/predict/optimize, AIFloatingChat
- home: InviteTeamModal, UpcomingDeadlines calendar
- shared: ContentAccessTab add-member
- legal: LegalEntityTeamTab add-member
- inbox: InboxPage info/new-conversation
- documents: DocumentUpload

## Unified Scenario
1. Layout: Dialog maxWidth sm/md, fullWidth, rounded 12px, consistent padding (px 3, py 2), title with icon + close button, content scrollable, sticky actions.
2. Fields: label above input, required asterisk, helper/error text, consistent spacing 16px, autofocus first field, Enter submits.
3. Titles/headers: t('...') with fallback; sentence case; bilingual.
4. Cards/sections: Paper/Card with 8px radius, elevation 1, consistent gutters.
5. Colors: primary for submit, error for delete, grey for cancel; theme-aware (light/dark), no hard-coded hex.
6. Actions: Cancel (text) left, Submit (contained) right; disable during loading; spinner on submit.
7. RTL/LTR: dir from RTLContext; mirror icons/margins; text-align start; number/date localization via DateInputL10n.
8. i18n: all labels/placeholders/errors via t(); two locales (fa/en) with complete key parity; direction flips; font family per locale.
9. Accessibility: aria labels, keyboard close (Esc), focus trap, announce errors.
10. Responsive: full-width on xs, centered on sm+; max height 80vh; touch targets 44px.
11. User selectors: search the server-filtered users the current viewer may access as text is entered; when no accessible result matches, show a prominent localized “Add user” action.
