import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Paper,
  Button,
  TextField,
  Grid,
  Divider,
  Chip,
  IconButton,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Switch,
  FormControlLabel,
  ImageList,
  ImageListItem,
  InputAdornment,
  useMediaQuery,
} from '@mui/material';
import {
  CloseRounded as CloseRoundedIcon,
  CloudUploadOutlined as AddPhotoIcon,
  EditRounded as EditRoundedIcon,
  Tag as TagIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import postService from '../services/post.service';
import { Post } from '../types/post.types';
import { useAuth } from '../../../features/auth/context/AuthContext';

interface EditPostProps {
  post?: Post | null;
  open?: boolean;
  onClose?: () => void;
  onPostUpdated?: (post: Post) => void;
  onPostDeleted?: (postId: string) => void;
}

const EditPost: React.FC<EditPostProps> = ({ post: postProp = null, open, onClose, onPostUpdated, onPostDeleted }: EditPostProps) => {
  const params = useParams<{ id: string }>();
  const id = postProp?.id || params.id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const isMobile = useMediaQuery((theme: any) => theme.breakpoints.down('sm'));
  const isPersian = i18n.language.toLowerCase().startsWith('fa');

  const [post, setPost] = useState<Post | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [content, setContent] = useState('');
  const [contentFa, setContentFa] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [status, setStatus] = useState('published');
  const [pinned, setPinned] = useState(false);

  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [existingVideos, setExistingVideos] = useState<string[]>([]);
  const [, setNewImages] = useState<File[]>([]);
  const [, setNewVideos] = useState<File[]>([]);
  const [newImageUrls, setNewImageUrls] = useState<string[]>([]);
  const [newVideoUrls, setNewVideoUrls] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (postProp) {
      setPost(postProp);
      setContent(postProp.content || '');
      setContentFa(postProp.content_fa || (isPersian ? postProp.content : ''));
      setContentEn(postProp.content_en || (!isPersian ? postProp.content : ''));
      setTags(Array.isArray(postProp.tags) ? postProp.tags : []);
      setVisibility(postProp.visibility || 'public');
      setStatus(postProp.status || 'published');
      setPinned(!!postProp.pinned);
      const images = Array.isArray(postProp.images) ? postProp.images : [];
      const videos = Array.isArray(postProp.videos) ? postProp.videos : [];
      const allMedia = Array.isArray((postProp as any).media_urls) ? (postProp as any).media_urls : [];
      const videoExtensions = /(\.(mp4|webm|mov|avi|mkv|m4v|ogg))(\?.*)?$/i;
      const isVideo = (url: any) => typeof url === 'string' && videoExtensions.test(url);
      const imageUrls = images.filter((url: any) => !isVideo(url));
      const videoUrls = videos.length > 0 ? videos : allMedia.filter((url: any) => isVideo(url));
      setExistingImages(imageUrls);
      setExistingVideos(videoUrls);
      setIsLoading(false);
    } else if (id) {
      loadPost(id);
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isPersian derived from i18n, loadPost defined below
  }, [id, postProp]);

  const loadPost = async (postId: string) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await postService.getPost(postId);
      const normalized = data?.post || data;
      if (normalized && typeof normalized === 'object' && normalized.id) {
        setPost(normalized);
        setContent(normalized.content || '');
        setContentFa(normalized.content_fa || (isPersian ? normalized.content : ''));
        setContentEn(normalized.content_en || (!isPersian ? normalized.content : ''));
        setTags(Array.isArray(normalized.tags) ? normalized.tags : []);
        setVisibility(normalized.visibility || 'public');
        setStatus(normalized.status || 'published');
        setPinned(!!normalized.pinned);

        const images = Array.isArray(normalized.images) ? normalized.images : [];
        const videos = Array.isArray(normalized.videos) ? normalized.videos : [];
        const allMedia = Array.isArray(normalized.media_urls) ? normalized.media_urls : [];
        const videoExtensions = /\.(mp4|webm|mov|avi|mkv|m4v|ogg)(\?.*)?$/i;
        const isVideo = (url: any) => typeof url === 'string' && videoExtensions.test(url);

        const imageUrls = images.filter((url: any) => !isVideo(url));
        const videoUrls = videos.length > 0 ? videos : allMedia.filter((url: any) => isVideo(url));

        setExistingImages(imageUrls);
        setExistingVideos(videoUrls);
      } else {
        setPost(null);
      }
    } catch (err: any) {
      setError(err.message || t('edit_post_load_error'));
    } finally {
      setIsLoading(false);
    }
  }
  const handleMediaUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const selected = Array.from(files);
    const unsupported = selected.filter((file) => !file.type.startsWith('image/') && !file.type.startsWith('video/'));
    if (unsupported.length > 0) {
      setUploadError(t('create_post_media_error'));
      event.target.value = '';
      return;
    }

    const newImagesFiles = selected.filter((file) => file.type.startsWith('image/'));
    const newVideosFiles = selected.filter((file) => file.type.startsWith('video/'));

    setNewImages((prev) => [...prev, ...newImagesFiles]);
    setNewVideos((prev) => [...prev, ...newVideosFiles]);

    try {
      if (newImagesFiles.length > 0) {
        const uploadResult = await postService.uploadMedia(newImagesFiles);
        const uploaded = uploadResult?.mediaFiles || uploadResult?.data || [];
        const urls = uploaded.filter((item: any) => item.type === 'image').map((item: any) => item.url);
        setNewImageUrls((prev) => [...prev, ...urls]);
      }
      if (newVideosFiles.length > 0) {
        const uploadResult = await postService.uploadMedia(newVideosFiles);
        const uploaded = uploadResult?.mediaFiles || uploadResult?.data || [];
        const urls = uploaded.filter((item: any) => item.type === 'video').map((item: any) => item.url);
        setNewVideoUrls((prev) => [...prev, ...urls]);
      }
    } catch (uploadError) {
      console.error('Media upload failed:', uploadError);
      setUploadError(t('create_post_upload_failed'));
    }
  }

  const handleRemoveExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  }

  const handleRemoveExistingVideo = (index: number) => {
    setExistingVideos((prev) => prev.filter((_, i) => i !== index));
  }

  const handleRemoveNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
    setNewImageUrls((prev) => prev.filter((_, i) => i !== index));
  }

  const handleRemoveNewVideo = (index: number) => {
    setNewVideos((prev) => prev.filter((_, i) => i !== index));
    setNewVideoUrls((prev) => prev.filter((_, i) => i !== index));
  }

  const handleSave = async () => {
    if (!id || !post || !canEditPost() || (!contentFa.trim() && !contentEn.trim())) return;
    setSaving(true);
    setUploadError('');
    try {
      const mediaUrls = [...existingImages, ...newImageUrls];
      const uploadedVideos = [...existingVideos, ...newVideoUrls];

      const updated = await postService.updatePost(id, {
        content: (isPersian ? contentFa : contentEn).trim() || content.trim(),
        content_fa: contentFa.trim(),
        content_en: contentEn.trim(),
        tags,
        visibility,
        pinned,
        status,
        images: mediaUrls,
        videos: uploadedVideos,
        media_urls: [...mediaUrls, ...uploadedVideos],
      });

      const normalized = updated?.post || updated;
      if (normalized && typeof normalized === 'object' && normalized.id) {
        const updatedPost = { ...normalized, canEdit: post.canEdit, canDelete: post.canDelete } as Post;
        setPost(updatedPost);
        onPostUpdated?.(updatedPost);
      }
      (onClose ? onClose() : navigate(`/posts/${id}`));
    } catch (err: any) {
      setError(err.message || t('edit_post_update_error'));
    } finally {
      setSaving(false);
    }
  }

  const handleDelete = async () => {
    if (!id || !canDeletePost()) return;
    setDeleteLoading(true);
    try {
      await postService.deletePost(id);
      onPostDeleted?.(id);
      if (onClose) { onClose(); } else { navigate('/feed'); }
    } catch (err: any) {
      setError(err.message || t('edit_post_delete_error'));
    } finally {
      setDeleteLoading(false);
      setDeleteOpen(false);
    }
  }

  const isEntityPost = () => Boolean(post?.entityId && post?.entityType);

  const canEditPost = () => {
    if (!user || !post) return false;
    if (typeof post.canEdit === 'boolean') return post.canEdit;
    if (isEntityPost()) return false;
    return user.id === post.authorId || (user.role || '').toLowerCase() === 'admin';
  };

  const canDeletePost = () => {
    if (!user || !post) return false;
    if (typeof post.canDelete === 'boolean') return post.canDelete;
    if (isEntityPost()) return false;
    return user.id === post.authorId || (user.role || '').toLowerCase() === 'admin';
  }

  const isDialog = typeof open === 'boolean' || Boolean(postProp) || Boolean(onClose);

  if (isLoading) {
    const loadingContent = <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>;
    return isDialog
      ? <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md">{loadingContent}</Dialog>
      : <Container maxWidth="md" sx={{ mt: 3 }}><Paper>{loadingContent}</Paper></Container>;
  }

  if (!post) {
    const message = error || t('edit_post_not_found');
    return isDialog
      ? <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md">
          <DialogTitle>{t('post_card_edit')}</DialogTitle>
          <DialogContent><Alert severity="error">{message}</Alert></DialogContent>
          <DialogActions><Button onClick={onClose}>{t('close')}</Button></DialogActions>
        </Dialog>
      : <Container maxWidth="md" sx={{ mt: 3 }}><Alert severity="error">{message}</Alert></Container>;
  }

  if (!canEditPost()) {
    const accessMessage = t('edit_post_forbidden');
    return isDialog
      ? <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="sm" fullScreen={isMobile}>
          <DialogTitle>{t('post_card_edit')}</DialogTitle>
          <DialogContent><Alert severity="warning">{accessMessage}</Alert></DialogContent>
          <DialogActions><Button onClick={() => (onClose ? onClose() : navigate(`/posts/${id}`))}>{t('close')}</Button></DialogActions>
        </Dialog>
      : <Container maxWidth="md" sx={{ mt: 3 }}><Alert severity="warning">{accessMessage}</Alert></Container>;
  }

  const addTag = () => {
    const value = tagInput.trim().replace(/^#/, '');
    if (value && !tags.some((tag) => tag.toLocaleLowerCase() === value.toLocaleLowerCase())) setTags((current) => [...current, value]);
    setTagInput('');
  };

  const formContent = (
    <Box sx={{ p: { xs: 1, sm: 2 } }}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {uploadError && <Alert severity="error" sx={{ mb: 2 }}>{uploadError}</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
        <TextField label={t('edit_post_content_fa')} placeholder={t('create_post_content_fa_placeholder')} fullWidth multiline minRows={isMobile ? 4 : 5} value={contentFa} onChange={(event) => setContentFa(event.target.value)} inputProps={{ dir: 'rtl', maxLength: 5000 }} />
        <TextField label={t('edit_post_content_en')} placeholder={t('create_post_content_en_placeholder')} fullWidth multiline minRows={isMobile ? 4 : 5} value={contentEn} onChange={(event) => setContentEn(event.target.value)} inputProps={{ dir: 'ltr', maxLength: 5000 }} />
      </Box>
      <Typography variant="subtitle2" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}><TagIcon fontSize="small" />{t('edit_post_tags')}</Typography>
      <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
        <TextField
          fullWidth
          label={t('create_post_add_tags')}
          size="small"
          value={tagInput}
          onChange={(event) => setTagInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addTag(); } }}
          InputProps={{ startAdornment: <InputAdornment position="start">#</InputAdornment> }}
        />
        <Button variant="outlined" onClick={addTag} disabled={!tagInput.trim()} aria-label={t('addTag')} sx={{ minWidth: { xs: 48, sm: 88 }, flexShrink: 0 }}>{t('add')}</Button>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        {tags.map((tag) => <Chip key={tag} label={tag} onDelete={() => setTags((current) => current.filter((item) => item !== tag))} />)}
      </Box>
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={4}>
          <FormControl fullWidth>
            <InputLabel>{t('edit_post_visibility')}</InputLabel>
            <Select value={visibility} label={t('edit_post_visibility')} onChange={(event) => setVisibility(event.target.value)}>
              <MenuItem value="public">{t('public')}</MenuItem>
              <MenuItem value="private">{t('private')}</MenuItem>
              <MenuItem value="followers">{t('followers')}</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4}>
          <FormControl fullWidth>
            <InputLabel>{t('edit_post_status')}</InputLabel>
            <Select value={status} label={t('edit_post_status')} onChange={(event) => setStatus(event.target.value)}>
              <MenuItem value="draft">{t('draft')}</MenuItem>
              <MenuItem value="active">{t('active')}</MenuItem>
              <MenuItem value="published">{t('published')}</MenuItem>
              <MenuItem value="archived">{t('archived')}</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4}>
            <FormControlLabel sx={{ ml: 0, minHeight: 56 }} control={<Switch checked={pinned} onChange={(event) => setPinned(event.target.checked)} />} label={t('edit_post_pinned')} />
        </Grid>
      </Grid>
      <Box sx={{ p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', bgcolor: 'action.hover', borderRadius: 2, display: 'flex', alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
        <Box><Typography variant="subtitle2">{t('edit_post_media')}</Typography><Typography variant="caption" color="text.secondary">{t('edit_post_media_hint')}</Typography></Box>
      <Button variant="outlined" component="label" fullWidth={isMobile} startIcon={<AddPhotoIcon />} sx={{ minHeight: 44, bgcolor: 'background.paper' }}>
        {t('edit_post_upload_media')}
        <input type="file" accept="image/*,video/*" multiple hidden onChange={handleMediaUpload} />
      </Button>
      </Box>
      {(existingImages.length > 0 || newImageUrls.length > 0) && (
        <ImageList cols={isMobile ? 2 : 3} rowHeight={isMobile ? 120 : 140}>
          {existingImages.map((url, index) => (
            <ImageListItem key={`existing-${url}`}>
              <img src={url} alt="Post media" />
              <IconButton aria-label={t('edit_post_remove_image')} onClick={() => handleRemoveExistingImage(index)} sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'white' }}><CloseRoundedIcon /></IconButton>
            </ImageListItem>
          ))}
          {newImageUrls.map((url, index) => (
            <ImageListItem key={`new-${url}`}>
              <img src={url} alt="Uploaded post media" />
              <IconButton aria-label={t('edit_post_remove_image')} onClick={() => handleRemoveNewImage(index)} sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'white' }}><CloseRoundedIcon /></IconButton>
            </ImageListItem>
          ))}
        </ImageList>
      )}
      {[...existingVideos.map((url, index) => ({ url, remove: () => handleRemoveExistingVideo(index) })), ...newVideoUrls.map((url, index) => ({ url, remove: () => handleRemoveNewVideo(index) }))].map(({ url, remove }) => (
        <Box key={url} sx={{ display: 'flex', alignItems: 'center', gap: 1, my: 1 }}>
          <Typography noWrap sx={{ flex: 1 }}>{url}</Typography>
          <IconButton aria-label={t('edit_post_remove_video')} onClick={remove}><CloseRoundedIcon /></IconButton>
        </Box>
      ))}
    </Box>
  );

  const actions = (
    <>
      {canDeletePost() && <Button color="error" onClick={() => setDeleteOpen(true)}>{t('edit_post_delete')}</Button>}
      <Box sx={{ flex: 1 }} />
      <Button onClick={() => (onClose ? onClose() : navigate(`/posts/${id}`))}>{t('cancel')}</Button>
      <Button variant="contained" startIcon={!saving ? <EditRoundedIcon /> : undefined} onClick={handleSave} disabled={saving || (!contentFa.trim() && !contentEn.trim())}>
        {saving ? <CircularProgress size={20} /> : t('saveChanges')}
      </Button>
    </>
  );

  const deleteDialog = (
    <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
      <DialogTitle>{t('edit_post_delete_title')}</DialogTitle>
      <DialogContent>{t('deleteConfirm')}</DialogContent>
      <DialogActions>
        <Button onClick={() => setDeleteOpen(false)}>{t('cancel')}</Button>
        <Button color="error" onClick={handleDelete} disabled={deleteLoading}>
          {deleteLoading ? <CircularProgress size={20} /> : t('delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );

  if (isDialog) {
    return (
      <>
        <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile}>
          <DialogTitle sx={{ px: { xs: 2, sm: 3 }, py: 2, pr: 7 }}>
            {t('post_card_edit')}
            {onClose && <IconButton aria-label={t('close')} onClick={onClose} sx={{ position: 'absolute', [isPersian ? 'left' : 'right']: 8, top: 8 }}><CloseRoundedIcon /></IconButton>}
          </DialogTitle>
          <DialogContent dividers sx={{ px: { xs: 1.5, sm: 3 } }}>{formContent}</DialogContent>
          <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.5, flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1, '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1 } }, '& > .MuiBox-root': { flex: { xs: '0 0 auto', sm: 1 } } }}>{actions}</DialogActions>
        </Dialog>
        {deleteDialog}
      </>
    );
  }

  return (
    <Container maxWidth="md" sx={{ mt: { xs: 2, sm: 3 }, mb: 4 }}>
      <Paper>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h5">{t('post_card_edit')}</Typography>
          <Button onClick={() => navigate(`/posts/${id}`)}>{t('cancel')}</Button>
        </Box>
        <Divider />
        {formContent}
        <Box sx={{ p: { xs: 1.5, sm: 2 }, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>
      </Paper>
      {deleteDialog}
    </Container>
  );
};

export default EditPost;

