import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Typography,
} from '@mui/material';
import {
  EditRounded as EditRoundedIcon,
  DynamicFeedRounded as PostIcon,
  Favorite as LikeIcon,
  FavoriteBorder as LikeBorderIcon,
  Comment as CommentIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Project } from '../../types/project.types';
import ResponsiveCoverImage from '../../../../components/common/ResponsiveCoverImage';
import EntityComments from '../../../../components/common/EntityComments';
import ViewCount from '../../../../components/common/ViewCount';
import {
  getTranslatedDomainLabel,
  getCurrentLanguage,
  tUI,
} from '../../../../constants/projectDomainTranslations';
import { getProjectDisplayName } from '../../utils/projectName';
import { apiFetch } from '../../../../utils/api';
import { getStoredUser } from '../../utils/authStorage';
import { useRTL } from '../../../../contexts/RTLContext';
import { detailEditTriggerButtonSx } from '../../../../components/common/detailEditStyles';
import CreatePost from '../../../../features/posts/components/CreatePost';

interface ProjectDetailHeaderProps {
  currentProject: Project;
  coverPreview: string;
  canEditProject: boolean;
  showEditProjectDialog: boolean;
  handleOpenProjectEdit: () => void;
  id: string | undefined;
  setCurrentProject: (project: Project | null | ((prev: Project | null) => Project | null)) => void;
  showComments: boolean;
  setShowComments: React.Dispatch<React.SetStateAction<boolean>>;
  children?: React.ReactNode;
}

const ProjectDetailHeader: React.FC<ProjectDetailHeaderProps> = ({
  currentProject,
  coverPreview,
  canEditProject,
  showEditProjectDialog,
  handleOpenProjectEdit,
  id,
  setCurrentProject,
  showComments,
  setShowComments,
  children,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isRTL } = useRTL();
  const currentUser = getStoredUser();
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [checkingPosts, setCheckingPosts] = useState(false);

  const handlePostIconClick = async () => {
    if (!id || !canEditProject) {
      navigate(`/feed?entityType=project&entityId=${id}`);
      return;
    }

    setCheckingPosts(true);
    try {
      const response = await apiFetch(`/api/v1/posts?entityType=project&entityId=${id}&limit=1`);
      const data = await response.json();
      const posts = Array.isArray(data?.data) ? data.data : Array.isArray(data?.posts) ? data.posts : Array.isArray(data) ? data : [];
      
      if (posts.length === 0) {
        setCreatePostOpen(true);
      } else {
        navigate(`/feed?entityType=project&entityId=${id}`);
      }
    } catch {
      navigate(`/feed?entityType=project&entityId=${id}`);
    } finally {
      setCheckingPosts(false);
    }
  };

  const projectCoverImage = coverPreview || currentProject.coverimage || currentProject.cover_image_url;
  const projectMediaUrls = currentProject.image_album || currentProject.imageAlbum || [];

  return (
    <>
      {/* Project Name Section */}
<Box sx={{ position: 'fixed', top: { xs: 56, sm: 64 }, left: isRTL ? { xs: 0, sm: 0 } : { xs: 0, sm: 240 }, right: isRTL ? { xs: 0, sm: 240 } : { xs: 0, sm: 0 }, zIndex: 1200, backgroundColor: 'background.paper', py: 1, borderBottom: '1px solid', borderColor: 'divider', boxShadow: 0, maxWidth: { xs: '100%', sm: 1200 }, marginLeft: isRTL ? 'auto' : { sm: 'auto' }, marginRight: isRTL ? { sm: 'auto' } : 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', px: { xs: 1.5, sm: 2, md: 3 } }}>
            <IconButton size="small" aria-label={t('posts_title')} onClick={handlePostIconClick} sx={{ mr: 1 }} disabled={checkingPosts}>
              <PostIcon fontSize="small" />
            </IconButton>
              <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.5rem' }, mb: 0, textAlign: 'center', color: 'text.primary' }}>
                {getProjectDisplayName(currentProject)}
              </Typography>
            </Box>
          </Box>
      {/* Header */}
          <Box sx={{ pt: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Card sx={{ mb: 0, borderBottom: 'none', pt: 4, pb: 2, pl: 2, pr: 2 }}>
            {(currentProject.coverimage || coverPreview) && (
              <ResponsiveCoverImage
                src={coverPreview || currentProject.coverimage || ''}
                alt={currentProject.projectname || 'Project cover'}
              />
            )}
            <CardContent>
              <Box
                sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap', minWidth: 0 }}
              >
                <Box sx={{ flexGrow: 1, minWidth: 0, width: '100%' }}>

                  <Box
                    sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2, alignItems: 'center' }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {tUI('projectDomain')}:
                    </Typography>
                    {currentProject.projectDomain || currentProject.project_domain ? (
                      <Chip
                        label={getTranslatedDomainLabel(
                          (currentProject.projectDomain || currentProject.project_domain) as string,
                          getCurrentLanguage()
                        )}
                        size="small"
                        variant="outlined"
                      />
                    ) : null}
                  </Box>
                </Box>
                <Box>
                  {canEditProject && !showEditProjectDialog && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditRoundedIcon />}
                      sx={detailEditTriggerButtonSx}
                      onClick={handleOpenProjectEdit}
                    >
                      {t('edit')}
                    </Button>
                  )}
                </Box>
              </Box>
      {children}
      <Divider sx={{ my: 1 }} />

               {/* Likes & Comments Row */}
               <Box sx={{ mt: 2, display: 'flex', gap: 2, alignItems: 'center' }}>
                 <ViewCount count={currentProject.views || 0} />
                 <Box
                   sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                   onClick={async () => {
                     try {
const userEmail = String(currentUser?.email || '').toLowerCase();
                       const likedBy = currentProject.likedBy || [];
                       const isLiked = likedBy.some(
                         (email: string) => String(email || '').toLowerCase() === userEmail
                       );
                       const method = isLiked ? 'DELETE' : 'POST';
                       const resp = await apiFetch(`/api/v1/projects/${id}/like`, {
                         method,
                       });
                       if (resp.ok) {
                         const data = await resp.json();
                         setCurrentProject((prev: Project | null) => {
                           if (!prev) return prev;
                           return {
                             ...prev,
                             likes:
                               data.likes ??
                               (isLiked ? (prev.likes || 0) - 1 : (prev.likes || 0) + 1),
                             likedBy:
                               data.likedBy ??
                               (isLiked
                                 ? [...(prev.likedBy || [])].filter(
                                     (email: string) =>
                                       String(email || '').toLowerCase() !== userEmail
                                   )
                                 : [...(prev.likedBy || []), currentUser?.email]),
                           };
                         });
                       }
                     } catch (_) {
                       /* ignore like error */
                     }
                    }}
                  >
                    <IconButton
                     size="small"
                     color={
(currentProject.likedBy || []).some((email: string) => String(currentUser?.email || '').toLowerCase() === String(email || '').toLowerCase())
                         ? 'error'
                         : 'default'
                     }
                    >
                      {(currentProject.likedBy || []).some((email: string) => String(currentUser?.email || '').toLowerCase() === String(email || '').toLowerCase())
                         ? <LikeIcon sx={{ color: 'error.main' }} />
                         : <LikeBorderIcon />}
                    </IconButton>
                   <Typography variant="body2" color="text.secondary">
                     {currentProject.likes || 0}
                   </Typography>
                 </Box>
                 <Box
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                  onClick={() => setShowComments((v) => !v)}
                >
                   <IconButton size="small">
                     <CommentIcon />
                   </IconButton>
                  <Typography variant="body2" color="text.secondary">
                    {typeof currentProject.comments === 'number' ? currentProject.comments : 0}
                  </Typography>
                </Box>
              </Box>
              {showComments && id && (
                <Box sx={{ mt: 2 }}>
                  <EntityComments
                    entityType="project"
                    entityId={id}
                    currentUser={getStoredUser()}
                    onCommentAdded={() => setCurrentProject(p => p ? { ...p, comments: (p.comments || 0) + 1 } : p)}
                    onCommentDeleted={() => setCurrentProject(p => p ? { ...p, comments: Math.max(0, (p.comments || 0) - 1) } : p)}
                  />
                </Box>
              )}
      </CardContent>
            </Card>
          </Box>
          <CreatePost
            open={createPostOpen}
            onClose={() => setCreatePostOpen(false)}
            entityId={id}
            entityType="project"
            entityCoverImage={projectCoverImage}
            entityMediaUrls={projectMediaUrls}
            defaultContent={currentProject.projectname || currentProject.name}
          />
    </>
  );
};

export default ProjectDetailHeader;
