import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  ListItem as _Item,
  ListItemIcon as _ItemIcon,
  ListItemText as _ItemText,
  Grid,
  TextField,
  Button,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  ManageSearchRounded as ManageSearchRoundedIcon,
  ExpandMore as ExpandIcon,
  Help as SupportIcon,
} from '@mui/icons-material';

const HelpCenter: React.FC = () => {
  const { t } = useTranslation();
  const faqs = [
    { question: 'How do I create a project?', answer: 'Navigate to the Projects page and click the "Create New Project" button. Fill in the required details and click Create.' },
    { question: 'How do I invite team members?', answer: 'Open a project, go to the Team tab, and click "Invite Member". Enter the email address and select a role.' },
    { question: 'How do I reset my password?', answer: 'Click "Forgot password" on the login page. Enter your email and follow the instructions sent to your inbox.' },
    { question: 'What file types are supported?', answer: 'Documents: PDF, DOC, DOCX. Images: PNG, JPG, GIF. Videos: MP4, MOV. Archives: ZIP, RAR.' },
    { question: 'How do I change notification settings?', answer: 'Go to SettingsRounded > Notifications to customize email, push, and in-app notification preferences.' },
    { question: t('helpFaqAdminVisibilityQ'), answer: t('helpFaqAdminVisibilityA') },
    { question: t('help_faq_pmp_question'), answer: t('help_faq_pmp_answer') },
  ];

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4, textAlign: 'center' }}>
        <SupportIcon sx={{ fontSize: 64, color: 'primary.main', mb: 2 }} />
        <Typography variant="h3" gutterBottom>{t('help_center')}</Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          {t('help_center_subtitle')}
        </Typography>

        <Grid container justifyContent="center" sx={{ mb: 4 }}>
          <Grid item xs={12} md={8}>
            <TextField
              fullWidth
              placeholder={t('help_search_placeholder') || 'ManageSearchRounded...'}
              InputProps={{
                startAdornment: <ManageSearchRoundedIcon sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
        </Grid>

        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h5" gutterBottom>{t('help_faq')}</Typography>
                {faqs.map((faq, idx) => (
                  <Accordion key={idx}>
                    <AccordionSummary expandIcon={<ExpandIcon />}>
                      <Typography>{faq.question}</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Typography variant="body2" color="text.secondary">{faq.answer}</Typography>
                    </AccordionDetails>
                  </Accordion>
                ))}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h5" gutterBottom>{t('help_contact_support')}</Typography>
                <Typography variant="body2" paragraph>
                  {t('help_no_results')}
                </Typography>
                <TextField fullWidth label={t('help_your_email')} sx={{ mb: 2 }} />
                <TextField fullWidth label={t('help_subject')} sx={{ mb: 2 }} />
                <TextField fullWidth label={t('help_message')} multiline rows={4} sx={{ mb: 2 }} />
                <Button variant="contained">{t('help_start_chat')}</Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default HelpCenter;

