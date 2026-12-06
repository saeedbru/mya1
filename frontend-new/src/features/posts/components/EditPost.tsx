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
} from '@mui/material';
import {
  CloseRounded as CloseRoundedIcon,
  AddPhotoAlternate as AddPhotoIcon,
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

const EditPost: React.FC<EditPostProps> = ({ post: postProp = null, open = false, onClose, onPostUpdated, onPostDeleted }: EditPostProps) => {
  const params = useParams<{ id: string }>();
  const id = postProp?.id || params.id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();

  const [post, setPost] = useState<Post | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [status, setStatus] = useState('published');
  const [pinned, setPinned] = useState(false);

  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [existingVideos, setExistingVideos] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [newVideos, setNewVideos] = useState<File[]>([]);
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
      setError(err.message || 'Failed to load post');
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
      setUploadError('Only images and videos are allowed');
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
      setUploadError('Failed to upload some media');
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
    if (!id || !post || !content.trim()) return;
    setSaving(true);
    setUploadError('');
    try {
      const mediaUrls = [...existingImages, ...newImageUrls];
      const uploadedVideos = [...existingVideos, ...newVideoUrls];

      const updated = await postService.updatePost(id, {
        content: content.trim(),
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
        setPost(normalized as Post);
        onPostUpdated?.(normalized as Post);
      }
      (onClose ? onClose() : navigate(`/posts/${id}`));
    } catch (err: any) {
      setError(err.message || 'Failed to update post');
    } finally {
      setSaving(false);
    }
  }

  const handleDelete = async () => {
    if (!id) return;
    setDeleteLoading(true);
    try {
      await postService.deletePost(id);
      onPostDeleted?.(id);
      if (onClose) { onClose(); } else { navigate('/feed'); }
    } catch (err: any) {
      setError(err.message || 'Failed to delete post');
    } finally {
      setDeleteLoading(false);
      setDeleteOpen(false);
    }
  }

  const canManagePost = () => {
    if (!user || !post) return false;
    const isAuthor = user.id === post.authorId;
    const isAdmin = (user.role || '').toLowerCase() === 'admin';
    return isAuthor || isAdmin;
  }

  const isDialog = typeof open === 'boolean' || Boolean(postProp) || Boolean(onClose);

  if (isLoading) {
    const loadingContent = <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>;
    return isDialog
      ? <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md">{loadingContent}</Dialog>
      : <Container maxWidth="md" sx={{ mt: 3 }}><Paper>{loadingContent}</Paper></Container>;
  }

  if (!post) {
    const message = error || 'Post not found';
    return isDialog
      ? <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md">
          <DialogTitle>{t('post_card_edit')}</DialogTitle>
          <DialogContent><Alert severity="error">{message}</Alert></DialogContent>
          <DialogActions><Button onClick={onClose}>CloseRounded</Button></DialogActions>
        </Dialog>
      : <Container maxWidth="md" sx={{ mt: 3 }}><Alert severity="error">{message}</Alert></Container>;
  }

  const addTag = () => {
    const value = tagInput.trim();
    if (value && !tags.includes(value)) setTags((current) => [...current, value]);
    setTagInput('');
  };

  const formContent = (
    <Box sx={{ p: 2 }}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {uploadError && <Alert severity="error" sx={{ mb: 2 }}>{uploadError}</Alert>}
      <TextField
        label="Post content"
        fullWidth
        multiline
        minRows={5}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        sx={{ mb: 2 }}
      />
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <TextField
          label="AddRounded a tag"
          size="small"
          value={tagInput}
          onChange={(event) => setTagInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addTag(); } }}
        />
        <Button onClick={addTag} disabled={!tagInput.trim()}>AddRounded tag</Button>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        {tags.map((tag) => <Chip key={tag} label={tag} onDelete={() => setTags((current) => current.filter((item) => item !== tag))} />)}
      </Box>
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={4}>
          <FormControl fullWidth>
            <InputLabel>VisibilityRounded</InputLabel>
            <Select value={visibility} label="VisibilityRounded" onChange={(event) => setVisibility(event.target.value)}>
              <MenuItem value="public">Public</MenuItem>
              <MenuItem value="private">Private</MenuItem>
              <MenuItem value="followers">Followers</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4}>
          <FormControl fullWidth>
            <InputLabel>Status</InputLabel>
            <Select value={status} label="Status" onChange={(event) => setStatus(event.target.value)}>
              <MenuItem value="draft">Draft</MenuItem>
              <MenuItem value="published">Published</MenuItem>
              <MenuItem value="archived">Archived</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4}>
          <FormControlLabel control={<Switch checked={pinned} onChange={(event) => setPinned(event.target.checked)} />} label="Pinned" />
        </Grid>
      </Grid>
      <Button variant="outlined" component="label" startIcon={<AddPhotoIcon />}>
        Upload images or videos
        <input type="file" accept="image/*,video/*" multiple hidden onChange={handleMediaUpload} />
      </Button>
      {(existingImages.length > 0 || newImageUrls.length > 0) && (
        <ImageList cols={3} rowHeight={140}>
          {existingImages.map((url, index) => (
            <ImageListItem key={`existing-${url}`}>
              <img src={url} alt="Post media" />
              <IconButton aria-label="Remove image" onClick={() => handleRemoveExistingImage(index)} sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'white' }}><CloseRoundedIcon /></IconButton>
            </ImageListItem>
          ))}
          {newImageUrls.map((url, index) => (
            <ImageListItem key={`new-${url}`}>
              <img src={url} alt="Uploaded post media" />
              <IconButton aria-label="Remove image" onClick={() => handleRemoveNewImage(index)} sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'white' }}><CloseRoundedIcon /></IconButton>
            </ImageListItem>
          ))}
        </ImageList>
      )}
      {[...existingVideos.map((url, index) => ({ url, remove: () => handleRemoveExistingVideo(index) })), ...newVideoUrls.map((url, index) => ({ url, remove: () => handleRemoveNewVideo(index) }))].map(({ url, remove }) => (
        <Box key={url} sx={{ display: 'flex', alignItems: 'center', gap: 1, my: 1 }}>
          <Typography noWrap sx={{ flex: 1 }}>{url}</Typography>
          <IconButton aria-label="Remove video" onClick={remove}><CloseRoundedIcon /></IconButton>
        </Box>
      ))}
    </Box>
  );

  const actions = (
    <>
      {canManagePost() && <Button color="error" onClick={() => setDeleteOpen(true)}>DeleteRounded post</Button>}
      <Box sx={{ flex: 1 }} />
      <Button onClick={() => (onClose ? onClose() : navigate(`/posts/${id}`))}>Cancel</Button>
      <Button variant="contained" onClick={handleSave} disabled={saving || !content.trim()}>
        {saving ? <CircularProgress size={20} /> : 'Save changes'}
      </Button>
    </>
  );

  const deleteDialog = (
    <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
      <DialogTitle>DeleteRounded post?</DialogTitle>
      <DialogContent>This action cannot be undone.</DialogContent>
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
        <Dialog open={open ?? true} onClose={onClose} fullWidth maxWidth="md">
          <DialogTitle>
            {t('post_card_edit')}
            {onClose && <IconButton aria-label="CloseRounded" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseRoundedIcon /></IconButton>}
          </DialogTitle>
          <DialogContent dividers>{formContent}</DialogContent>
          <DialogActions>{actions}</DialogActions>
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
          <Button onClick={() => navigate(`/posts/${id}`)}>Cancel</Button>
        </Box>
        <Divider />
        {formContent}
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>{actions}</Box>
      </Paper>
      {deleteDialog}
    </Container>
  );
};

export default EditPost;

