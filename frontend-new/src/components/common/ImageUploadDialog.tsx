import React, { useState, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Box,
  Typography,
  IconButton,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  CloseRounded as CloseRoundedIcon,
  CloudUploadRounded as CloudUploadRoundedIcon,
  Upload as UploadIcon,
  FolderRounded as FolderRoundedIcon,
  CameraAlt as CameraIcon,
  Videocam as VideoIcon,
} from '@mui/icons-material';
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

  const { projects: storeProjects, currentProject } = useProjectStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      loadEntities();
      resetForm();
    }
  }, [open]);

  useEffect(() => {
    if (storeProjects.length > 0 && entities.length === 0) {
      const projectOptions: EntityOption[] = storeProjects.map((p) => ({
        type: 'project',
        id: p.id,
        name: (p as any).projectname || t('untitled_project'),
      }));
      setEntities((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const newProjects = projectOptions.filter((p) => !existingIds.has(p.id));
        return [...prev, ...newProjects];
      });
    }
  }, [storeProjects, entities.length]);

  const loadEntities = async () => {
    setIsLoadingEntities(true);
    setError(null);
    try {
      const [projectsResult, activitiesResult, resourcesResult] = await Promise.allSettled([
        projectService.getProjects({ limit: 50, sortBy: 'created', sortOrder: 'desc' }),
        activityService.getActivities({ limit: 50, sortBy: 'created', sortOrder: 'desc' }),
        resourceService.getResources({ limit: 50, sortBy: 'created', sortOrder: 'desc' }),
      ]);

      const entityOptions: EntityOption[] = [];

      if (projectsResult.status === 'fulfilled') {
        const projectsList = Array.isArray(projectsResult.value?.data)
          ? projectsResult.value.data
          : Array.isArray(projectsResult.value)
            ? projectsResult.value
            : [];
        projectsList.forEach((p: any) => {
          entityOptions.push({
            type: 'project',
            id: p.id,
        name: p.projectname || t('untitled_project'),
          });
        });
      }

      if (activitiesResult.status === 'fulfilled') {
        const activitiesList = Array.isArray(activitiesResult.value?.data)
          ? activitiesResult.value.data
          : Array.isArray(activitiesResult.value)
            ? activitiesResult.value
            : [];
        activitiesList.forEach((a: any) => {
          entityOptions.push({
            type: 'activity',
            id: a.id,
            name: a.title || t('untitled_activity'),
          });
        });
      }

      if (resourcesResult.status === 'fulfilled') {
        const resourcesList = Array.isArray(resourcesResult.value?.data)
          ? resourcesResult.value.data
          : Array.isArray(resourcesResult.value)
            ? resourcesResult.value
            : [];
        resourcesList.forEach((r: any) => {
          entityOptions.push({
            type: 'resource',
            id: r.id,
            name: r.title || r.name || t('untitled_resource'),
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

  const handleEntityChange = (entityId: string) => {
    const entity = entities.find((e) => e.id === entityId);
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
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || t('failed_to_upload_media'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CloudUploadRoundedIcon color="primary" />
          <Typography variant="h6" component="span">
            {t('upload_media') || 'Upload Media'}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={isUploading}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent>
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
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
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
              variant="text"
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
              borderColor: 'divider',
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              cursor: 'pointer',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'action.hover',
              },
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            {previewUrl ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                {selectedFile?.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    controls
                    style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }}
                  />
                ) : (
                  <img
                    src={previewUrl}
                     alt={t('preview_title')}
                    style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }}
                  />
                )}
                <Typography variant="caption" color="text.secondary">
                  {selectedFile?.name}
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <UploadIcon sx={{ fontSize: 48, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  {t('click_to_select_image')}
                </Typography>
              </Box>
            )}
          </Box>

          <FormControl fullWidth size="small" disabled={isLoadingEntities || isUploading}>
            <InputLabel id="entity-select-label" shrink>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <FolderRoundedIcon fontSize="small" />
                {t('select_entity')}
              </Box>
            </InputLabel>
            <Select
              labelId="entity-select-label"
              value={selectedEntity?.id || ''}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <FolderRoundedIcon fontSize="small" />
                  {t('select_entity')}
                </Box>
              }
              onChange={(e) => handleEntityChange(e.target.value)}
              displayEmpty
            >
              {isLoadingEntities ? (
                  <MenuItem disabled>
                    <CircularProgress size={16} sx={{ mr: 1 }} />
                    {t('loading')}
                  </MenuItem>
              ) : entities.length === 0 ? (
                <MenuItem disabled>                  {t('no_entities_found')}</MenuItem>
              ) : (
                entities.map((entity) => (
                  <MenuItem key={`${entity.type}-${entity.id}`} value={entity.id}>
                    {getEntityLabel(entity)}
                  </MenuItem>
                ))
              )}
            </Select>
          </FormControl>

          {selectedEntity && (
            <Alert severity="info" icon={<FolderRoundedIcon fontSize="small" />}>
              {t('media_will_be_added_to')} {getEntityLabel(selectedEntity)}
            </Alert>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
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
      </DialogActions>
    </Dialog>
  );
};

export default ImageUploadDialog;

