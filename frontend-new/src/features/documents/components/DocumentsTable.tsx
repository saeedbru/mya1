import React from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Typography,
} from '@mui/material';
import {
  VisibilityRounded as VisibilityRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  Download as DownloadIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { Document } from '../types/document.types';

interface DocumentsTableProps {
  documents: Document[];
  onView?: (document: Document) => void;
  onDelete?: (documentId: string) => void;
  onDownload?: (document: Document) => void;
}

const DocumentsTable: React.FC<DocumentsTableProps> = ({
  documents,
  onView,
  onDelete,
  onDownload,
}) => {
  const { t } = useTranslation();

  const getVisibilityColor = (visibility?: string): 'success' | 'default' | 'warning' => {
    switch (visibility) {
      case 'public':
        return 'success';
      case 'private':
        return 'default';
      case 'restricted':
        return 'warning';
      default:
        return 'default';
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '-';
    const sizes = ['bytes', 'kilobytes', 'megabytes', 'gigabytes'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${t(sizes[i])}`;
  };

  if (!documents || documents.length === 0) {
    return (
      <Box sx={{ py: 4, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          {t('no_documents_yet')}
        </Typography>
      </Box>
    );
  }

  return (
    <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>{t('title')}</TableCell>
            <TableCell>{t('file')}</TableCell>
            <TableCell>{t('visibility')}</TableCell>
            <TableCell align="right">{t('actions')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {documents.map((doc) => (
            <TableRow key={doc.id} hover>
              <TableCell>
                <Typography variant="body2">{doc.title || doc.file_name}</Typography>
              </TableCell>
              <TableCell>
                <Typography variant="caption" color="text.secondary">
                  {doc.file_name || '-'}
                </Typography>
                <br />
                <Typography variant="caption" color="text.secondary">
                  {formatFileSize(doc.file_size)}
                </Typography>
              </TableCell>
              <TableCell>
                <Chip
                  label={t(`visibility_${doc.visibility}`) || t('visibility_private')}
                  size="small"
                  color={getVisibilityColor(doc.visibility)}
                />
              </TableCell>
              <TableCell align="right">
                <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                  {onView && (
                    <IconButton size="small" onClick={() => onView(doc)}>
                      <VisibilityRoundedIcon fontSize="small" />
                    </IconButton>
                  )}
                  {onDownload && (
                    <IconButton size="small" onClick={() => onDownload(doc)}>
                      <DownloadIcon fontSize="small" />
                    </IconButton>
                  )}
                  {onDelete && (
                    <IconButton size="small" color="error" onClick={() => onDelete(doc.id)}>
                      <DeleteRoundedIcon fontSize="small" />
                    </IconButton>
                  )}
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default DocumentsTable;
