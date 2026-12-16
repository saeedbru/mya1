import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import Typography from '@mui/material/Typography';
import { formatNumber } from '@/utils/number';
// import { tokens } from '../../styles/tokens';

export interface LikeButtonProps {
  entityType: string;
  entityId: string;
  initialLikes: number;
  initialLiked: boolean;
}

const LikeButton: React.FC<LikeButtonProps> = ({
  entityType: _entityType,
  entityId: _entityId,
  initialLikes,
  initialLiked,
}) => {
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const { t } = useTranslation();

  const handleToggle = () => {
    setLiked((prev) => {
      const newLiked = !prev;
      setLikes((count) => (newLiked ? count + 1 : count - 1));
      return newLiked;
    });
  };

  return (
    <Tooltip title={liked ? t('like_unlike') : t('like_like')}>
      <IconButton onClick={handleToggle} size="small" color={liked ? 'error' : 'default'}>
        {liked ? (
          <FavoriteIcon sx={{ fontSize: 20, color: 'error.main' }} />
        ) : (
          <FavoriteBorderIcon sx={{ fontSize: 20 }} />
        )}
        <Typography variant="caption" sx={{ ml: 0.5 }}>
          {formatNumber(likes)}
        </Typography>
      </IconButton>
    </Tooltip>
  );
};

export default LikeButton;
