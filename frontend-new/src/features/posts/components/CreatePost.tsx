import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  IconButton,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  ImageList,
  ImageListItem,
  InputAdornment,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  CloudUploadOutlined as CloudUploadIcon,
  Send as SendIcon,
  CloseRounded as CloseRoundedIcon,
  Tag as TagIcon,
} from '@mui/icons-material';
import postService from '../services/post.service';
import { usePostStore } from '../store/post.store';
import { useAuth } from '../../auth/context/AuthContext';
import { useUserStore } from '../../../features/users/store/user.store';
import { Post } from '../types/post.types';
import UserAvatar from '../../../components/common/UserAvatar';

const createPostSchema = yup.object().shape({
  content: yup.string().max(5000, 'Content must not exceed 5000 characters'),
  content_fa: yup.string().max(5000, 'Content must not exceed 5000 characters'),
  content_en: yup.string().max(5000, 'Content must not exceed 5000 characters'),
});

interface CreatePostProps {
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  onPostCreated?: (post: Post) => void;
  defaultContent?: string;
  entityId?: string;
  entityType?: 'project' | 'activity' | 'resource';
  entityCoverImage?: string;
  entityMediaUrls?: string[];
}

const CreatePost: React.FC<CreatePostProps> = ({ open, onOpen, onClose, onPostCreated, defaultContent, entityId, entityType, entityCoverImage, entityMediaUrls }) => {
  const _navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as { defaultContent?: string; entityName?: string; entityId?: string; entityType?: 'project' | 'activity' | 'resource'; returnTo?: string } | null;
  const postEntityId = entityId ?? routeState?.entityId;
  const postEntityType = entityType ?? routeState?.entityType;
  const { user } = useAuth();
  const { profile } = useUserStore();
  const { addPost } = usePostStore();
  const [internalOpen, setInternalOpen] = useState(location.pathname === '/posts/create');
  const [images, setImages] = useState<File[]>([]);
  const [videos, setVideos] = useState<File[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>(entityCoverImage ? [entityCoverImage] : (entityMediaUrls || []));
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const entityMessageKey = postEntityType ? `create_entity_post_${postEntityType}` : '';
  const defaultContentFa = routeState?.entityName && entityMessageKey
    ? t(`${entityMessageKey}_fa`, { name: routeState.entityName })
    : defaultContent ?? routeState?.defaultContent;
  const defaultContentEn = routeState?.entityName && entityMessageKey
    ? t(`${entityMessageKey}_en`, { name: routeState.entityName })
    : defaultContent ?? routeState?.defaultContent;
  const postDefaultContent = i18n.language.toLowerCase().startsWith('fa')
    ? defaultContentFa
    : defaultContentEn;

  const isControlled = typeof open === 'boolean';
  const dialogOpen = isControlled ? open : internalOpen;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<any>({
    resolver: yupResolver(createPostSchema) as any,
    defaultValues: {
      content: postDefaultContent || '',
      content_fa: defaultContentFa || postDefaultContent || '',
      content_en: defaultContentEn || postDefaultContent || '',
    },
  });

  useEffect(() => {
    if (dialogOpen && (defaultContentFa || defaultContentEn)) {
      reset({
        content: postDefaultContent || '',
        content_fa: defaultContentFa || '',
        content_en: defaultContentEn || '',
      });
      setImageUrls(entityCoverImage ? [entityCoverImage] : (entityMediaUrls || []));
      setVideoUrls([]);
    }
  }, [dialogOpen, postDefaultContent, defaultContentFa, defaultContentEn, reset, entityCoverImage, entityMediaUrls]);

  const handleOpen = () => {
    if (isControlled && onOpen) {
      onOpen();
    } else {
      setInternalOpen(true);
    }
  };
  const handleClose = () => {
    if (isControlled && onClose) {
      onClose();
    } else {
      setInternalOpen(false);
    }
    reset();
    setImages([]);
    setVideos([]);
    setImageUrls(entityCoverImage ? [entityCoverImage] : (entityMediaUrls || []));
    setVideoUrls([]);
    setTags([]);
    setErrorState('');
    if (location.pathname === '/posts/create') {
      _navigate(routeState?.returnTo || '/posts');
    }
  };

  const handleMediaUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const selected = Array.from(files);
      const unsupported = selected.filter((file) => !file.type.startsWith('image/') && !file.type.startsWith('video/'));
      if (unsupported.length > 0) {
        setErrorState(t('create_post_media_error') || 'Only images and videos are allowed');
        event.target.value = '';
        return;
      }

      const newImages = selected.filter((file) => file.type.startsWith('image/'));
      const newVideos = selected.filter((file) => file.type.startsWith('video/'));

      setImages((prev) => [...prev, ...newImages]);
      setVideos((prev) => [...prev, ...newVideos]);

      try {
        if (newImages.length > 0) {
          const uploadResult = await postService.uploadMedia(newImages);
          const uploaded = uploadResult?.mediaFiles || uploadResult?.data || [];
          const urls = uploaded.filter((item: any) => item.type === 'image').map((item: any) => item.url);
          setImageUrls((prev) => [...prev, ...urls]);
        }
        if (newVideos.length > 0) {
          const uploadResult = await postService.uploadMedia(newVideos);
          const uploaded = uploadResult?.mediaFiles || uploadResult?.data || [];
          const urls = uploaded.filter((item: any) => item.type === 'video').map((item: any) => item.url);
          setVideoUrls((prev) => [...prev, ...urls]);
        }
      } catch (uploadError) {
        console.error('Media upload failed:', uploadError);
        setErrorState(t('create_post_upload_failed') || 'Failed to upload some media');
      }
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
    setImageUrls(imageUrls.filter((_, i) => i !== index));
  };

  const handleRemoveVideo = (index: number) => {
    setVideos(videos.filter((_, i) => i !== index));
    setVideoUrls(videoUrls.filter((_, i) => i !== index));
  };

  const handleAddTag = () => {
    const normalizedTag = tagInput.trim().replace(/^#/, '');
    if (normalizedTag && !tags.some((tag) => tag.toLocaleLowerCase() === normalizedTag.toLocaleLowerCase())) {
      setTags([...tags, normalizedTag]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const onSubmit = async (data: any) => {
    setErrorState('');
    setIsLoading(true);

    try {
      const mediaUrls = imageUrls.length > 0 ? [...imageUrls] : [];
      const uploadedVideos = videoUrls.length > 0 ? [...videoUrls] : [];

      const postData = {
        content: data.content,
        content_fa: data.content_fa || data.content,
        content_en: data.content_en || data.content,
        images: mediaUrls,
        videos: uploadedVideos,
        media_urls: [...mediaUrls, ...uploadedVideos],
        tags,
        ...(postEntityId && postEntityType ? { entity_id: postEntityId, entity_type: postEntityType } : {}),
      };

      const newPost = await postService.createPost(postData);
      addPost(newPost);
      onPostCreated?.(newPost);
      handleClose();
    } catch (err: any) {
      setErrorState(err.message || t('create_post_failed') || 'Failed to create post');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!isControlled && (
        <Paper sx={{ p: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              onClick={() => _navigate('/profile')}
              sx={{ display: 'inline-flex', cursor: 'pointer' }}
            >
              <UserAvatar user={{
                name: `${(profile || user)?.firstName || ''} ${(profile || user)?.lastName || ''}`.trim() || (profile || user)?.name,
                username: (profile || user)?.username,
                avatarThumb: (profile || user)?.avatarThumb,
                avatar: (profile || user)?.avatar,
                id: (profile || user)?.id,
                email: (profile || user)?.email,
              }} size={40} />
            </Box>
            <TextField
              fullWidth
              placeholder={t('create_post_whats_on_your_mind')}
              onClick={handleOpen}
              InputProps={{
                readOnly: true,
              }}
            />
            <IconButton onClick={handleOpen} color="primary">
              <SendIcon />
            </IconButton>
          </Box>
        </Paper>
      )}

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="md" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 }, pr: 7 }}>
          {t('create_post_title')}
          <IconButton
            onClick={handleClose}
            sx={{ position: 'absolute', [i18n.language === 'fa' ? 'left' : 'right']: 8, top: 8 }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5, minWidth: 0 }}>
            <UserAvatar user={{
              name: `${(profile || user)?.firstName || ''} ${(profile || user)?.lastName || ''}`.trim() || (profile || user)?.name,
              username: (profile || user)?.username,
              avatarThumb: (profile || user)?.avatarThumb,
              avatar: (profile || user)?.avatar,
              id: (profile || user)?.id,
              email: (profile || user)?.email,
            }} size={40} />
            <Typography variant="subtitle2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {t('create_post_posting_as')} {(profile || user)?.firstName} {(profile || user)?.lastName}
            </Typography>
          </Box>

          <TextField
            fullWidth
            multiline
            rows={isMobile ? 5 : 4}
            placeholder={t('create_post_whats_on_your_mind')}
            {...register('content')}
            error={!!errors.content}
            helperText={typeof errors.content?.message === 'string' ? errors.content.message : ''}
            sx={{ mb: 2 }}
          />

          <Box sx={{ mb: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <TextField
              fullWidth
              multiline
              rows={2}
              placeholder={t('create_post_content_fa_placeholder')}
              {...register('content_fa')}
              error={!!errors.content_fa}
              helperText={typeof errors.content_fa?.message === 'string' ? errors.content_fa.message : ''}
              sx={{ mb: 0 }}
              InputLabelProps={{ shrink: true }}
              label={t('create_post_content_fa')}
            />
            <TextField
              fullWidth
              multiline
              rows={2}
              placeholder={t('create_post_content_en_placeholder')}
              {...register('content_en')}
              error={!!errors.content_en}
              helperText={typeof errors.content_en?.message === 'string' ? errors.content_en.message : ''}
              sx={{ mb: 0 }}
              InputLabelProps={{ shrink: true }}
              label={t('create_post_content_en')}
            />
          </Box>

          <Box sx={{ mb: 2.5, p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
              <Box>
                <Typography variant="subtitle2">{t('create_post_upload_media')}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {i18n.language.toLowerCase().startsWith('fa') ? 'تصویر یا ویدیو انتخاب کنید' : 'Choose images or videos'}
                </Typography>
              </Box>
              <Button
                variant="outlined"
                component="label"
                fullWidth={isMobile}
                startIcon={<CloudUploadIcon />}
                sx={{ minHeight: 44, px: 2, whiteSpace: 'nowrap', bgcolor: 'background.paper' }}
              >
                {t('create_post_upload_media')}
                <input type="file" accept="image/*,video/*" multiple hidden onChange={handleMediaUpload} />
              </Button>
            </Box>
          </Box>

          {images.length > 0 && (
            <ImageList sx={{ mb: 2 }} cols={isMobile ? 2 : 3} rowHeight={isMobile ? 120 : 140}>
              {images.map((image, index) => (
                <ImageListItem key={index}>
                  <img
                    src={imageUrls[index] || URL.createObjectURL(image)}
                    alt={`upload-${index}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <IconButton
                    sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'white' }}
                    onClick={() => handleRemoveImage(index)}
                  >
                    <CloseRoundedIcon />
                  </IconButton>
                </ImageListItem>
              ))}
            </ImageList>
          )}

          {videos.length > 0 && (
            <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {videos.map((video, index) => (
                <Chip
                  key={index}
                  label={video.name}
                  onDelete={() => handleRemoveVideo(index)}
                  deleteIcon={<CloseRoundedIcon />}
                />
              ))}
            </Box>
          )}

          <Box sx={{ mb: 1.5 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <TagIcon fontSize="small" /> {t('create_post_add_tags')}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 1 }}>
              <TextField
                fullWidth
                size="small"
                placeholder={t('create_post_add_tags')}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                InputProps={{ startAdornment: <InputAdornment position="start">#</InputAdornment> }}
              />
              <Button
                variant="outlined"
                onClick={handleAddTag}
                disabled={!tagInput.trim()}
                sx={{ minWidth: { xs: 48, sm: 88 }, px: { xs: 1, sm: 2 }, flexShrink: 0 }}
                aria-label={t('addTag')}
              >
                {t('add')}
              </Button>
            </Box>
          </Box>

          {tags.length > 0 && (
            <Box sx={{ mb: 2.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {tags.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  onDelete={() => handleRemoveTag(tag)}
                  deleteIcon={<CloseRoundedIcon />}
                />
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 }, flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: 'stretch', gap: 1 }}>
          <Button onClick={handleClose} disabled={isLoading}>
            {t('create_post_cancel')}
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            variant="contained"
            disabled={isLoading}
            fullWidth={isMobile}
          >
            {isLoading ? <CircularProgress size={24} /> : t('create_post_post')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CreatePost;

