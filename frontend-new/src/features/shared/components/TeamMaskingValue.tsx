import React, { useState } from 'react';
import { Chip, FormControl, IconButton, Menu, MenuItem, Select, Tooltip } from '@mui/material';
import type { ChipProps, SelectChangeEvent } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { TEAM_MASKING_COLOR_MAP, TEAM_MASKING_ICON_MAP, type TeamMasking } from '../utils/teamMember';

interface TeamMaskingValueProps {
  masking: TeamMasking;
  canChange?: boolean;
  onChange?: (masking: TeamMasking) => void;
  allowedValues?: TeamMasking[];
  size?: 'small' | 'medium';
  minWidth?: number;
  controlVariant?: 'outlined' | 'standard' | 'filled';
  controlSx?: Record<string, unknown>;
  chipVariant?: ChipProps['variant'];
  chipSx?: Record<string, unknown>;
  iconFontSize?: 'small' | 'medium' | 'large' | 'inherit';
  label?: string;
  variant?: 'select' | 'icon-menu';
}

const TeamMaskingValue: React.FC<TeamMaskingValueProps> = ({
  masking,
  canChange = false,
  onChange,
  allowedValues = ['public', 'private', 'rejected'],
  size = 'small',
  minWidth = 110,
  controlVariant,
  controlSx,
  chipVariant,
  chipSx,
  iconFontSize,
  label,
  variant = 'select',
}) => {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const MaskingIcon = TEAM_MASKING_ICON_MAP[masking];
  const resolvedLabel = label ?? (t(`masking_${masking}`) || t(masking) || masking);

  if (canChange && onChange) {
    return (
      <FormControl size={size} variant={controlVariant} sx={{ minWidth, ...controlSx }}>
        <Select
          value={masking}
          onChange={(e: SelectChangeEvent) => onChange(e.target.value as TeamMasking)}
          displayEmpty
          inputProps={{ 'aria-label': 'Without label' }}
        >
          {allowedValues.includes('public') && <MenuItem value="public">{t('masking_public')}</MenuItem>}
          {allowedValues.includes('private') && <MenuItem value="private">{t('masking_private')}</MenuItem>}
          {allowedValues.includes('rejected') && <MenuItem value="rejected">{t('masking_rejected')}</MenuItem>}
        </Select>
      </FormControl>
    );
  }

  return (
    <Chip
      icon={<MaskingIcon fontSize={iconFontSize} />}
      label={resolvedLabel}
      color={TEAM_MASKING_COLOR_MAP[masking]}
      size="small"
      variant={chipVariant}
      sx={chipSx}
    />
  );
};

export default TeamMaskingValue;
