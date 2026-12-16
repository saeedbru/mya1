import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  IconButton,
  CircularProgress,
  Chip,
  FormControl,
  Select,
  MenuItem,
  Grid,
  Card,
  CardContent,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Download as DownloadIcon,
  DeleteRounded as DeleteRoundedIcon,
  VisibilityRounded as ViewIcon,
  EditRounded as EditRoundedIcon,
  VisibilityRounded as VisibilityRoundedIcon,
} from '@mui/icons-material';

export interface DocumentRow {
  id: string;
  name: string;
  title?: string;
  file?: string;
  fileName?: string;
  fileSize?: number;
  uploaded_by?: string;
  description?: string;
  type?: string;
  size: number;
  url?: string;
  uploadedBy?: string;
  uploadedAt?: string;
  status?: string;
  visibility?: string;
}

interface DocumentsTableProps {
  documents: DocumentRow[];
  loading?: boolean;
  onDownload?: (doc: DocumentRow) => void;
  onDelete?: (doc: DocumentRow) => void;
  onView?: (doc: DocumentRow) => void;
  onEdit?: (doc: DocumentRow) => void;
  onVisibilityChange?: (doc: DocumentRow, visibility: string) => void;
  canEdit?: boolean;
  showActions?: boolean;
  emptyMessage?: string;
}

const DocumentsTable: React.FC<DocumentsTableProps> = ({
  documents,
  loading = false,
  onDownload,
  onDelete,
  onView,
  onEdit,
  onVisibilityChange,
  canEdit = false,
  showActions = true,
  emptyMessage = 'هیچ سند یافت نشد',
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isXs = useMediaQuery(theme.breakpoints.down('sm'));
  const formatSize = (bytes?: number) => {
    if (!bytes || bytes === 0) return '—';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!documents || documents.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography variant="body2" color="text.secondary">{emptyMessage}</Typography>
      </Box>
    );
  }

  const getVisibilityColor = (visibility?: string) => {
    switch (visibility) {
      case 'public':
        return 'success';
      case 'private':
        return 'default';
      case 'restricted':
        return 'warning';
      case 'hidden':
        return 'error';
      default:
        return 'default';
    }
  };

  return (
    isXs ? (
      <Grid container spacing={2}>
        {documents.map((doc) => {
          const visibility = doc.visibility || doc.status || 'private';
          const visibilityCycle = ['public', 'private', 'restricted', 'hidden'];
          const nextVisibility =
            visibilityCycle[(visibilityCycle.indexOf(visibility) + 1) % visibilityCycle.length];
          return (
            <Grid item xs={12} key={doc.id}>
              <Card>
                <CardContent sx={{ pb: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                    {doc.title || doc.name}
                  </Typography>
                  {doc.description ? (
                    <Typography variant="body2">{doc.description}</Typography>
                  ) : null}
                  <Typography variant="body2" color="text.secondary">
                    {doc.uploadedAt
                      ? `${doc.uploadedAt} • ${formatSize(doc.size || 0)}`
                      : formatSize(doc.size || 0)}
                  </Typography>
                  {showActions && (
                    <Box sx={{ display: 'flex', gap: 0.5, mt: 1 }}>
                      {onEdit && (
                        <IconButton size="small" onClick={() => onEdit(doc)}>
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onView && (
                        <IconButton size="small" onClick={() => onView(doc)}>
                          <ViewIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onDownload && (
                        <IconButton size="small" onClick={() => onDownload(doc)}>
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onDelete && (
                        <IconButton size="small" onClick={() => onDelete(doc)} color="error">
                          <DeleteRoundedIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onVisibilityChange && canEdit && (
                        <IconButton
                          size="small"
                          onClick={() => onVisibilityChange(doc, nextVisibility)}
                        >
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    ) : (
      <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>{t('documents_table_name')}</TableCell>
            <TableCell>{t('documents_table_description') || 'DescriptionRounded'}</TableCell>
            <TableCell>{t('documents_table_size')}</TableCell>
            <TableCell>{t('documents_table_uploaded_by')}</TableCell>
            <TableCell>{t('visibility') || 'VisibilityRounded'}</TableCell>
            {showActions && <TableCell align="right">{t('documents_table_actions')}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {documents.map((doc) => {
            const visibility = doc.visibility || doc.status || 'private';
            return (
              <TableRow key={doc.id} hover>
                <TableCell>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 500,
                    }}
                  >
                    {doc.name}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{doc.description || '—'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{formatSize(doc.size || 0)}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{doc.uploadedBy || '—'}</Typography>
                </TableCell>
                <TableCell>
                  {onVisibilityChange && canEdit ? (
                    <FormControl size="small" variant="standard">
                      <Select
                        value={visibility}
                        onChange={(e) => onVisibilityChange(doc, e.target.value)}
                        displayEmpty
                        inputProps={{ 'aria-label': 'Without label' }}
                      >
                        <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
                        <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
                        <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
                        <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
                      </Select>
                    </FormControl>
                  ) : (
                    <Chip
                      label={visibility === 'public' ? (t('visibility_public') || 'عمومی') : visibility === 'private' ? (t('visibility_private') || 'خصوصی') : visibility === 'restricted' ? (t('visibility_restricted') || 'محدود') : (t('visibility_hidden') || 'پنهان')}
                      size="small"
                      color={getVisibilityColor(visibility) as any}
                    />
                  )}
                </TableCell>
                {showActions && (
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                      {onEdit && (
                        <IconButton size="small" onClick={() => onEdit(doc)}>
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onView && (
                        <IconButton size="small" onClick={() => onView(doc)}>
                          <ViewIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onDownload && (
                        <IconButton size="small" onClick={() => onDownload(doc)}>
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                      )}
                      {onDelete && (
                        <IconButton size="small" onClick={() => onDelete(doc)} color="error">
                          <DeleteRoundedIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
        </Table>
      </TableContainer>
    )
  );
};

export default DocumentsTable;
