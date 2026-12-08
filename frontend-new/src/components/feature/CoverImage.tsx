import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { tokens } from '../../styles/tokens';
import { useTranslation } from 'react-i18next';
import ResponsiveCoverImage from '../common/ResponsiveCoverImage';

interface CoverImageProps {
  url?: string;
  onUpload: (file: File) => void;
  onRemove: () => void;
  editable?: boolean;
  height?: number;
}

const CoverImage: React.FC<CoverImageProps> = ({
  url,
  onUpload,
  onRemove,
  editable = true,
  height,
}) => {
  const { t } = useTranslation();
  const [isHovered, setIsHovered] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
  };

  return (
    <Box
      sx={{
        position: 'relative',
        borderRadius: tokens.borderRadius.md,
        overflow: 'hidden',
        bgcolor: 'grey.200',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {url ? (
        <ResponsiveCoverImage
          src={url}
          alt="Cover"
          sx={{ borderRadius: tokens.borderRadius.md }}
          imgStyle={{ borderRadius: tokens.borderRadius.md }}
        />
      ) : (
        <Box display="flex" alignItems="center" justifyContent="center" height={height || 200}>
          <Typography color="text.secondary">{t('no_cover_image')}</Typography>
        </Box>
      )}

      {editable && isHovered && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          <Button variant="contained" component="label">
            {t('upload')}
            <input type="file" hidden accept="image/*" onChange={handleFileChange} />
          </Button>
          {url && (
            <Button variant="outlined" color="error" onClick={onRemove}>
              {t('remove')}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
};

export default CoverImage;
