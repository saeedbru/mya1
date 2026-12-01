import { Navigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';
import { Box, CircularProgress } from '@mui/material';

const IndexRouter = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isGuest, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/posts" replace />;
  }

  if (isGuest) {
    return <Navigate to="/posts" replace />;
  }

  return <>{children}</>;
};

export default IndexRouter;
