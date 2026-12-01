import React from 'react';
import { Container, Typography, Button, Box } from '@mui/material';
import { Lock as LockIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const Unauthorized: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
          textAlign: 'center',
        }}
      >
        <LockIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h3" component="h1" gutterBottom>
          {t('unauthorized_title') || 'Unauthorized'}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          {t('unauthorized_message') || 'You do not have permission to access this page.'}
        </Typography>
        <Button variant="contained" onClick={() => navigate('/home')}>
          {t('unauthorized_go_home') || 'Go to Dashboard'}
        </Button>
      </Box>
    </Container>
  );
};

export default Unauthorized;
