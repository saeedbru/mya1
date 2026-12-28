import React, { useState, useRef, useEffect } from 'react';
import StandardDialog from './StandardDialog';
import { Button, Select, MenuItem, FormControl, InputLabel, Box, Typography, CircularProgress, Alert } from '@mui/material';
import { CloudUploadRounded as CloudUploadRoundedIcon, Upload as UploadIcon, FolderRounded as FolderRoundedIcon, CameraAlt as CameraIcon, Videocam as VideoIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import projectService from '../../features/projects/services/project.service';
import activityService from '../../features/activities/services/activity.service';
import resourceService from '../../features/resources/services/resource.service';
import { useProjectStore } from '../../features/projects/store/project.store';
import {  } from '../../features/projects/types/project.types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

type EntityType = 'project' | 'activity' | 'resource';

interface EntityOption {
  type: EntityType;
  id: string;
  name: string;
}

type EntityRecord = {
  id: string | number;
  name?: string;
  title?: string;
  projectname?: string;
  resourcename?: string;
};

interface ImageUploadDialogProps {
  open: boolean;
  onClose: () => void;
}

const LAST_ENTITY_KEY = 'lastUploadedEntity';

const ImageUploadDialog: React.FC<ImageUploadDialogProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraPhotoRef = useRef<HTMLInputElement>(null);
  const cameraVideoRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedEntity, setSelectedEntity] = useState<EntityOption | null>(null);
  const [entities, setEntities] = useState<EntityOption[]>([]);
  const [isLoadingEntities, setIsLoadingEntities] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [_captureMode, setCaptureMode] = useState<'photo' | 'video' | null>(null);

  const { currentProject } = useProjectStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      loadEntities();
      resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadEntities changes every render
  }, [open]);

  const loadEntities = async () => {
    setIsLoadingEntities(true);
    setError(null);
    try {
      const [projectsResult, activitiesResult, resourcesResult] = await Promise.allSettled([
        projectService.getEditableProjects({ limit: 50, sortBy: 'created', sortOrder: 'desc' }),
        activityService.getActivities({ limit: 50, sortBy: 'created', sortOrder: 'desc', editableOnly: true }),
        resourceService.getResources({ limit: 50, sortBy: 'created', sortOrder: 'desc', editableOnly: true }),
      ]);

      const entityOptions: EntityOption[] = [];

      if (projectsResult.status === 'fulfilled') {
        const projectsList = (Array.isArray(projectsResult.value?.data)
          ? projectsResult.value.data
          : Array.isArray(projectsResult.value)
            ? projectsResult.value
            : []) as EntityRecord[];
        projectsList.forEach((p) => {
          entityOptions.push({
            type: 'project',
            id: String(p.id),
            name: p.projectname || p.name || p.title || t('untitled_project'),
          });
        });
      }

      if (activitiesResult.status === 'fulfilled') {
        const activitiesList = (Array.isArray(activitiesResult.value?.data)
          ? activitiesResult.value.data
          : Array.isArray(activitiesResult.value)
            ? activitiesResult.value
            : []) as EntityRecord[];
        activitiesList.forEach((a) => {
          entityOptions.push({
            type: 'activity',
            id: String(a.id),
            name: a.title || a.name || t('untitled_activity'),
          });
        });
      }

      if (resourcesResult.status === 'fulfilled') {
        const resourcesList = (Array.isArray(resourcesResult.value)
            ? resourcesResult.value
            : []) as EntityRecord[];
        resourcesList.forEach((r) => {
          entityOptions.push({
            type: 'resource',
            id: String(r.id),
            name: r.resourcename || r.name || r.title || t('untitled_resource'),
          });
        });
      }

      setEntities(entityOptions);

      const savedLastEntity = localStorage.getItem(LAST_ENTITY_KEY);
      if (savedLastEntity) {
        try {
          const lastEntity: EntityOption = JSON.parse(savedLastEntity);
          const exists = entityOptions.some((e) => e.type === lastEntity.type && e.id === lastEntity.id);
          if (exists) {
            setSelectedEntity(lastEntity);
            return;
          }
        } catch {
          // ignore parse error
        }
      }

      if (entityOptions.length > 0 && !selectedEntity) {
        const defaultEntity = currentProject
          ? entityOptions.find((e) => e.type === 'project' && e.id === currentProject.id) || entityOptions[0]
          : entityOptions[0];
        setSelectedEntity(defaultEntity);
      }
    } catch (err) {
      console.error('Failed to load entities:', err);
    } finally {
      setIsLoadingEntities(false);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
    setSuccess(null);
    setIsUploading(false);
    setCaptureMode(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (cameraPhotoRef.current) {
      cameraPhotoRef.current.value = '';
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.value = '';
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError(t('select_file_photo_video'));
      return;
    }

    setSelectedFile(file);
    setError(null);
    setSuccess(null);
    setCaptureMode(file.type.startsWith('image/') ? 'photo' : 'video');

    if (file.type.startsWith('video/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      const reader = new FileReader();
      reader.onload = () => setPreviewUrl(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const getEntityValue = (entity: EntityOption): string => `${entity.type}:${entity.id}`;

  const handleEntityChange = (value: string) => {
    const entity = entities.find((e) => getEntityValue(e) === value);
    if (entity) {
      setSelectedEntity(entity);
    }
  };

  const getEntityLabel = (entity: EntityOption): string => {
    const typeLabels: Record<EntityType, string> = {
      project: t('entity_project') || 'Project',
      activity: t('entity_activity') || 'Activity',
      resource: t('entity_resource') || 'Resource',
    };
    return `${typeLabels[entity.type]}: ${entity.name}`;
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedEntity) {
      setError(t('select_file_and_entity'));
      return;
    }

    setIsUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('generate_thumbnail', 'true');

      const uploadResponse = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token') || localStorage.getItem('token')}`,
        },
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errData = await uploadResponse.json().catch(() => ({}));
        throw new Error(errData.message || t('failed_to_upload_media'));
      }

      const uploadResult = await uploadResponse.json();
      const mediaUrl = uploadResult.file_url || uploadResult.url || uploadResult.cdn_url;

      if (!mediaUrl) {
        throw new Error(t('no_media_url_returned'));
      }

      let _albumResponse;
      if (selectedEntity.type === 'project') {
        _albumResponse = await projectService.addAlbumImage(selectedEntity.id, mediaUrl);
      } else if (selectedEntity.type === 'activity') {
        _albumResponse = await activityService.addAlbumImage(selectedEntity.id, mediaUrl);
      } else if (selectedEntity.type === 'resource') {
        _albumResponse = await resourceService.addAlbumImage(selectedEntity.id, mediaUrl);
      }

      localStorage.setItem(
        LAST_ENTITY_KEY,
        JSON.stringify({
          type: selectedEntity.type,
          id: selectedEntity.id,
          name: selectedEntity.name,
        })
      );

      setSuccess(t('media_uploaded_successfully'));
      setSelectedFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      const entityUrl =
        selectedEntity.type === 'project'
          ? `/projects/${selectedEntity.id}?tab=media`
          : selectedEntity.type === 'activity'
            ? `/activities/${selectedEntity.id}?tab=media`
            : `/resources/${selectedEntity.id}?tab=media`;

      setTimeout(() => {
        onClose();
        navigate(entityUrl);
      }, 1500);
    } catch (err: unknown) {
      console.error('Upload error:', err);
      setError(err instanceof Error ? err.message : t('failed_to_upload_media'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <StandardDialog
      open={open}
      onClose={onClose}
      size="sm"
      fullScreenOnMobile
      title={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CloudUploadRoundedIcon color="primary" />
          <Typography variant="h6" component="span">
            {t('upload_media') || 'Upload Media'}
          </Typography>
        </Box>
      }
      actions={
        <>
          <Button onClick={onClose} disabled={isUploading}>
            {t('cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleUpload}
            disabled={!selectedFile || !selectedEntity || isUploading}
            startIcon={isUploading ? <CircularProgress size={16} color="inherit" /> : <UploadIcon />}
          >
            {isUploading ? t('uploading') : t('upload')}
          </Button>
        </>
      }
    >
      {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, gap: 1.5, flexDirection: { sm: 'row' }, flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              startIcon={<CameraIcon />}
              onClick={() => cameraPhotoRef.current?.click()}
              disabled={isUploading}
              sx={{ flex: 1, minWidth: 140 }}
            >
              {t('take_photo')}
            </Button>
            <Button
              variant="outlined"
              startIcon={<VideoIcon />}
              onClick={() => cameraVideoRef.current?.click()}
              disabled={isUploading}
              sx={{ flex: 1, minWidth: 140 }}
            >
              {t('record_video')}
            </Button>
            <Button
              variant="outlined"
              startIcon={<UploadIcon />}
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              sx={{ flex: 1, minWidth: 140 }}
            >
              {t('choose_from_gallery')}
            </Button>
          </Box>

          <input
            ref={cameraPhotoRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={handleFileSelect}
          />
          <input
            ref={cameraVideoRef}
            type="file"
            accept="video/*"
            capture="environment"
            hidden
            onChange={handleFileSelect}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            hidden
            onChange={handleFileSelect}
          />

          <Box
            sx={{
              border: '2px dashed',
              borderColor: selectedFile ? 'primary.main' : 'divider',
              borderRadius: 2,
              p: { xs: 2.5, sm: 4 },
              minHeight: { xs: 160, sm: 200 },
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              cursor: isUploading ? 'default' : 'pointer',
              transition: 'border-color 0.2s ease, background-color 0.2s ease',
              bgcolor: selectedFile ? 'action.hover' : 'transparent',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'action.hover',
              },
            }}
            onClick={() => !isUploading && fileInputRef.current?.click()}
          >
            {previewUrl ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, width: '100%' }}>
                {selectedFile?.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    controls
                    style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 8 }}
                  />
                ) : (
                  <Box
                    component="img"
                    src={previewUrl}
                    alt={t('preview_title')}
                    sx={{ maxWidth: '100%', maxHeight: { xs: 180, sm: 220 }, borderRadius: 2, objectFit: 'contain' }}
                  />
                )}
                <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
                  {selectedFile?.name}
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <UploadIcon sx={{ fontSize: 48, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  {t('click_to_select_image')}
                </Typography>
                <Typography variant="caption" color="text.disabled">
                  {t('select_file_photo_video')}
                </Typography>
              </Box>
            )}
          </Box>

          <FormControl fullWidth size="small" disabled={isLoadingEntities || isUploading}>
            <InputLabel id="entity-select-label">{t('select_entity')}</InputLabel>
            <Select
              labelId="entity-select-label"
              value={selectedEntity ? getEntityValue(selectedEntity) : ''}
              label={t('select_entity')}
              onChange={(e) => handleEntityChange(String(e.target.value))}
              renderValue={(value) => {
                const entity = entities.find((item) => getEntityValue(item) === value);
                return entity ? getEntityLabel(entity) : '';
              }}
            >
              {isLoadingEntities ? (
                <MenuItem disabled>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  {t('loading')}
                </MenuItem>
              ) : entities.length === 0 ? (
                <MenuItem disabled>{t('no_entities_found')}</MenuItem>
              ) : (
                entities.map((entity) => (
                  <MenuItem key={getEntityValue(entity)} value={getEntityValue(entity)}>
                    {getEntityLabel(entity)}
                  </MenuItem>
                ))
              )}
            </Select>
          </FormControl>

          {selectedEntity && (
            <Alert severity="info" icon={<FolderRoundedIcon fontSize="small" />} sx={{ alignItems: 'center' }}>
              {t('media_will_be_added_to')} {getEntityLabel(selectedEntity)}
            </Alert>
          )}
        </Box>
      </StandardDialog>
  );
};

export default ImageUploadDialog;

