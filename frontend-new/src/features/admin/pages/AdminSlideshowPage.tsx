import React from 'react';
import { Container, Box, Typography, IconButton } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SlideshowManager from '../components/SlideshowManager';

const AdminSlideshowPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: { xs: 2, sm: 3 } }}>
          <IconButton onClick={() => navigate('/settings')} aria-label={t('back') || 'Back'} size="medium">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {t('slideshow_management') || 'Slideshow Management'}
          </Typography>
        </Box>

        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 2, sm: 3 } }}>
          {t('slideshow_management_description') || 'Manage the homepage slideshow carousel'}
        </Typography>
      </Box>

      <Box sx={{ mt: { xs: 2, sm: 3 } }}>
        <SlideshowManager open={true} onClose={() => navigate('/settings')} />
      </Box>
    </Container>
  );
};

export default AdminSlideshowPage;
