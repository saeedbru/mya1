import React, { useMemo, useState } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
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
  const [orderBy, setOrderBy] = useState<string>('title');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('asc');
  const handleRequestSort = (property: string) => {
    const isAsc = orderBy === property && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };
  const sortedDocuments = useMemo(() => {
    const getValue = (d: (typeof documents)[number]): string | number => {
      const row = d as { title?: string; file_name?: string; visibility?: string };
      switch (orderBy) {
        case 'title': return String(row.title || row.file_name || '').toLowerCase();
        case 'file': return String(row.file_name || '').toLowerCase();
        case 'visibility': return String(row.visibility || '').toLowerCase();
        default: return '';
      }
    };
    return [...documents].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return orderDirection === 'asc' ? -1 : 1;
      if (av > bv) return orderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [documents, orderBy, orderDirection]);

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
            <TableCell>
              <TableSortLabel active={orderBy === 'title'} direction={orderBy === 'title' ? orderDirection : 'asc'} onClick={() => handleRequestSort('title')}>
                {t('title')}
              </TableSortLabel>
            </TableCell>
            <TableCell>
              <TableSortLabel active={orderBy === 'file'} direction={orderBy === 'file' ? orderDirection : 'asc'} onClick={() => handleRequestSort('file')}>
                {t('file')}
              </TableSortLabel>
            </TableCell>
            <TableCell>
              <TableSortLabel active={orderBy === 'visibility'} direction={orderBy === 'visibility' ? orderDirection : 'asc'} onClick={() => handleRequestSort('visibility')}>
                {t('visibility')}
              </TableSortLabel>
            </TableCell>
            <TableCell align="right">{t('actions')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sortedDocuments.map((doc) => (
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
