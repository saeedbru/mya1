import React from 'react';
import { Box, FormControl, IconButton, MenuItem, Select, TextField } from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { Check as CheckIcon, CloseRounded as CloseRoundedIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

export interface TeamRoleOption {
  value: string;
  label: string;
}

interface TeamMemberRoleEditorProps {
  value: string;
  customValue: string;
  options: TeamRoleOption[];
  onChange: (value: string) => void;
  onCustomChange: (value: string) => void;
  onCommit: (value: string) => void;
  onCancel: () => void;
  onOtherSelected?: () => void;
  allowCloseCancel?: () => boolean;
  minWidth?: number | Record<string, unknown>;
  customLabel?: string;
  formControlVariant?: 'standard' | 'outlined' | 'filled';
  textFieldFullWidth?: boolean;
  placeholder?: string;
  customMode?: 'replace' | 'below';
  customSaveDisabled?: boolean;
  onCustomSave?: () => void;
  onCustomCancel?: () => void;
}

const TeamMemberRoleEditor: React.FC<TeamMemberRoleEditorProps> = ({
  value,
  customValue,
  options,
  onChange,
  onCustomChange,
  onCommit,
  onCancel,
  onOtherSelected,
  allowCloseCancel,
  minWidth = 140,
  customLabel,
  formControlVariant,
  textFieldFullWidth,
  placeholder,
  customMode = 'replace',
  customSaveDisabled,
  onCustomSave,
  onCustomCancel,
}) => {
  const { t } = useTranslation();
  const showBelowCustom = customMode === 'below' && value === 'other';

  return (
    <FormControl size="small" variant={formControlVariant} sx={{ minWidth }}>
      {(customMode === 'below' || value !== 'other') ? (
        <Select
          value={value}
          onChange={(e: SelectChangeEvent) => {
            const val = e.target.value;
            onChange(val);
            if (val !== 'other') {
              onCommit(val);
            } else {
              onOtherSelected?.();
            }
          }}
          onClose={() => {
            if (allowCloseCancel ? allowCloseCancel() : true) onCancel();
          }}
          autoFocus={customMode === 'below' ? value !== 'other' : true}
          displayEmpty
          size="small"
          inputProps={{ 'aria-label': t('role') || 'Role' }}
        >
          {options.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
          ))}
          <MenuItem value="other">{t('other')}</MenuItem>
        </Select>
      ) : (
        <TextField
          value={customValue}
          onChange={(e) => onCustomChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const customRole = customValue.trim();
              if (customRole) onCommit(customRole);
              else onCancel();
            }
          }}
          onBlur={() => {
            if (customValue.trim()) onCommit(customValue.trim());
            else onCancel();
          }}
          autoFocus
          label={customLabel || t('legal_custom_role') || 'Custom Role'}
          placeholder={placeholder}
          size="small"
          fullWidth={textFieldFullWidth}
          InputLabelProps={{ shrink: true }}
        />
      )}
      {showBelowCustom && (
        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', mt: 1 }}>
          <TextField
            size="small"
            fullWidth
            value={customValue}
            onChange={(e) => onCustomChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && customValue.trim()) {
                if (onCustomSave) onCustomSave();
                else onCommit(customValue);
              }
              if (e.key === 'Escape') (onCustomCancel || onCancel)();
            }}
            autoFocus
            sx={{ minWidth: { xs: 80, sm: 100 } }}
            placeholder={placeholder}
            label={customLabel}
            InputLabelProps={customLabel ? { shrink: true } : undefined}
          />
          <IconButton
            size="small"
            color="primary"
            disabled={customSaveDisabled ?? !customValue.trim()}
            onClick={() => (onCustomSave ? onCustomSave() : onCommit(customValue))}
            aria-label="Save role"
          >
            <CheckIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={onCustomCancel || onCancel} aria-label="Cancel role edit">
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Box>
      )}
    </FormControl>
  );
};

export default TeamMemberRoleEditor;
