import React from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemText,
  Divider,
  Chip,
} from '@mui/material';
import { ChevronLeftRounded, ChevronRightRounded } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useRTL } from '../../../contexts/RTLContext';
import { tokens } from '../../../styles/tokens';

interface DocItem {
  title: string;
  description?: string;
}

interface DocSection {
  title: string;
  text?: string;
  items: DocItem[];
}

interface DocumentationSectionProps {
  title: string;
  intro: string;
  sections: DocSection[];
  relatedLinks?: { title: string; path: string }[];
  lastUpdated?: string;
  date?: string;
}

const DocumentationSection: React.FC<DocumentationSectionProps> = ({
  title,
  intro,
  sections,
  relatedLinks,
  lastUpdated,
  date,
}) => {
  const { t } = useTranslation();
  const { isRTL } = useRTL();
  const ChevronIcon = isRTL ? ChevronLeftRounded : ChevronRightRounded;

  return (
    <Container
      maxWidth="xl"
      dir={isRTL ? 'rtl' : 'ltr'}
      lang={isRTL ? 'fa' : 'en'}
      sx={{ px: { xs: 1, sm: 2, md: 3 } }}
    >
      <Box sx={{ mt: { xs: 2, sm: 3, md: 5 }, mb: { xs: 3, sm: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
          <Typography variant="h2" sx={{ fontWeight: 700, letterSpacing: '-0.5px' }}>
            {title}
          </Typography>
          {lastUpdated && date && (
            <>
              <Chip
                size="small"
                variant="outlined"
                label={t(lastUpdated) || lastUpdated}
                sx={{ color: 'text.secondary', borderColor: 'divider', ml: 0.5 }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                {date}
              </Typography>
            </>
          )}
        </Box>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 720, mt: 1.5, mb: 3, lineHeight: 1.7 }}>
          {intro}
        </Typography>

        <Grid container spacing={3}>
          {sections.map((section) => (
            <Grid item xs={12} md={6} key={section.title}>
              <Card
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: tokens.borderRadius.lg,
                  transition: tokens.transitions.base,
                  height: '100%',
                }}
              >
                <CardContent sx={{ p: { xs: 2.5, sm: 3 }, display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 600, mb: 1, lineHeight: 1.4, color: 'primary.dark' }}>
                    {section.title}
                  </Typography>
                  {section.text && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
                      {section.text}
                    </Typography>
                  )}
                  <List sx={{ flexGrow: 1, mb: 2 }}>
                    {section.items.map((item, idx) => (
                      <ListItem
                        key={idx}
                        sx={{ borderRadius: 1, '&:hover': { bgcolor: 'action.hover' }, py: 0.75 }}
                      >
                        <ListItemText
                          primary={item.title}
                          primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                          secondary={item.description}
                          secondaryTypographyProps={{ variant: 'caption', color: 'text.secondary' }}
                        />
                        <ChevronIcon sx={{ color: 'text.secondary', fontSize: 16 }} />
                      </ListItem>
                    ))}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {relatedLinks && relatedLinks.length > 0 && (
          <Paper sx={{ mt: { xs: 4, sm: 5 }, p: { xs: 3, sm: 4 }, borderRadius: tokens.borderRadius.xl }}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 2 }}>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>
                {t('documentation_related') || 'Related'}
              </Typography>
            </Box>
            <Divider sx={{ mb: 2 }} />
            <List>
              {relatedLinks.map((link) => (
                <ListItem
                  key={link.title}
                  component="a"
                  href={link.path}
                  sx={{ borderRadius: tokens.borderRadius.md, '&:hover': { bgcolor: 'action.hover' }, py: 1 }}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ListItemText
                    primary={link.title}
                    primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                  />
                  <ChevronIcon sx={{ color: 'text.secondary', fontSize: 16 }} />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default DocumentationSection;
