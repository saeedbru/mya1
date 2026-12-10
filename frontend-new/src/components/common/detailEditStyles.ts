import type { SxProps, Theme } from '@mui/material';
import { tokens } from '../../styles/tokens';

/**
 * Shared sx constants for the edit forms inside the entity detail pages
 * (ProjectDetail / ActivityDetails / ResourceDetails).
 *
 * Everything is expressed with theme palette tokens (`primary.main`,
 * `text.primary`, `divider`, `background.paper`, ...) so the forms follow
 * the active light/dark theme automatically. Layout values are responsive:
 * fields stack on `xs` and move side-by-side from `sm`/`md` upwards, and
 * the action row becomes full-width on mobile.
 */

const detailEditFieldBase = {
  width: '100%',
  '& .MuiOutlinedInput-root': {
    borderRadius: tokens.borderRadius.md,
    bgcolor: 'background.paper',
    transition: tokens.transitions.fast,
    '& fieldset': { borderColor: 'divider' },
    '&:hover fieldset': { borderColor: 'primary.main' },
    '&.Mui-focused fieldset': { borderColor: 'primary.main', borderWidth: 2 },
    '&.Mui-focused': { boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.15)' },
  },
  '& .MuiInputLabel-root': { color: 'text.secondary', fontWeight: 500 },
  '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
} satisfies SxProps<Theme>;

export const detailEditFieldSx = detailEditFieldBase;

export const detailEditTextareaSx = detailEditFieldBase;

/** Small bold label placed above a field (description sections, read-only rows). */
export const detailEditLabelSx = {
  fontWeight: tokens.typography.fontWeight.semibold,
  color: 'text.primary',
  fontSize: { xs: '0.8125rem', sm: '0.875rem' },
  lineHeight: tokens.typography.lineHeight.normal,
  mb: 0.75,
};

/** Section heading inside a detail page (h6 scale, theme primary text). */
export const detailEditHeadingSx = {
  fontWeight: tokens.typography.fontWeight.semibold,
  color: 'text.primary',
  fontSize: { xs: '1.125rem', sm: '1.25rem' },
  lineHeight: tokens.typography.lineHeight.tight,
};

/** Card-like surface that wraps an edit form. */
export const detailEditSectionSx = {
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: tokens.borderRadius.lg,
  bgcolor: 'background.paper',
  p: { xs: 1.5, sm: 2.5 },
};

/** Responsive two-column grid used by the description / meta field groups. */
export const detailEditGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
  gap: { xs: 1.5, sm: 2 },
  minWidth: 0,
};

/** "Edit" trigger button shown in view mode. */
export const detailEditTriggerButtonSx = {
  borderColor: 'primary.main',
  color: 'primary.main',
  bgcolor: 'background.paper',
  borderRadius: tokens.borderRadius.md,
  fontWeight: tokens.typography.fontWeight.medium,
  px: { xs: 1.5, sm: 2 },
  minHeight: { xs: 40, sm: 32 },
  flexShrink: 0,
  '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.dark' },
};

/** Dashed drop-zone shown when there is no cover image yet. */
export const detailEditCoverBoxSx = {
  p: { xs: 2, sm: 3 },
  border: '2px dashed',
  borderColor: 'primary.main',
  borderRadius: tokens.borderRadius.md,
  bgcolor: 'action.hover',
  textAlign: 'center',
  mb: 2,
};

/** Button row anchored inside an edit form (Cancel / Save). */
export const detailEditActionsSx = {
  display: 'flex',
  flexDirection: { xs: 'column-reverse', sm: 'row' },
  gap: 1.5,
  justifyContent: { xs: 'stretch', sm: 'flex-end' },
  alignItems: { xs: 'stretch', sm: 'center' },
  mt: { xs: 2, sm: 2.5 },
  width: '100%',
};

export const detailEditSaveButtonSx = {
  width: { xs: '100%', sm: 'auto' },
  minWidth: { sm: 120 },
  minHeight: 40,
  borderRadius: tokens.borderRadius.md,
  fontWeight: tokens.typography.fontWeight.semibold,
  justifyContent: 'center',
};

export const detailEditCancelButtonSx = {
  width: { xs: '100%', sm: 'auto' },
  minWidth: { sm: 120 },
  minHeight: 40,
  borderRadius: tokens.borderRadius.md,
  fontWeight: tokens.typography.fontWeight.medium,
  borderColor: 'divider',
  color: 'text.primary',
  bgcolor: 'background.paper',
  justifyContent: 'center',
  '&:hover': { borderColor: 'text.secondary', bgcolor: 'action.hover' },
};
