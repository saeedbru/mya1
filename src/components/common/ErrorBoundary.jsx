import React from 'react';
import { Alert, Box, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';

/**
 * Error Boundary component to catch and display errors
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Error caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 3 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            <strong>Something went wrong</strong>
            <pre style={{ whiteSpace: 'pre-wrap', marginTop: 8, fontSize: '0.85rem' }}>
              {this.state.error?.message || 'Unknown error'}
            </pre>
          </Alert>
          <Button 
            variant="contained" 
            onClick={this.handleReset}
            sx={{ mt: 2 }}
          >
            Reload Page
          </Button>
        </Box>
      );
    }

    return this.props.children;
  }
}

/**
 * Hook version of error boundary using React.useErrorHandler
 * Requires React 18.1+
 */
export function useErrorHandler(onError) {
  return (error) => {
    console.error('[useErrorHandler]', error);
    onError?.(error);
  };
}
