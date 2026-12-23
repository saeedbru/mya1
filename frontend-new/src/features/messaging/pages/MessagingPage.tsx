import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Alert,
  Typography,
} from '@mui/material';
import ChatIcon from '@mui/icons-material/Chat';
import { ConversationList } from '../components/ConversationList';
import { ChatInterface } from '../components/ChatInterface';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { messagingService } from '../services/messaging.service';
import resourceService from '@/features/resources/services/resource.service';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import { getStoredUser } from '../../projects/utils/authStorage';
import { tokens } from '../../../styles/tokens';

const MessagingPage: React.FC = () => {
  const { t } = useTranslation();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showUserPicker, setShowUserPicker] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [inquiryLoading, setInquiryLoading] = useState(false);

  useEffect(() => {
    const resourceId = searchParams.get('resourceId');
    const providerId = searchParams.get('providerId');
    if (!resourceId || !providerId) return;
    if (conversationId) return;

    const startProductInquiry = async () => {
      setInquiryLoading(true);
      try {
        const resource = await resourceService.getResource(resourceId);
        const resourceData = (resource?.resource || resource) as Record<string, unknown> | null;
        const title = String(resourceData?.title || resourceData?.name || 'this resource');
        const conversation = await messagingService.createProductInquiryConversation(providerId, resourceId, title);
        navigate(`/messages/conversations/${conversation.id}`, { replace: true });
      } catch (err: any) {
        console.error('Failed to start product inquiry:', err);
        setPickerError(err?.message || 'Failed to start conversation with provider');
      } finally {
        setInquiryLoading(false);
      }
    };

    startProductInquiry();
  }, [searchParams, conversationId, navigate]);

  useEffect(() => {
    const userId = searchParams.get('u');
    if (!userId || conversationId) return;

    const openConversation = async () => {
      setPickerLoading(true);
      setPickerError(null);
      try {
        const conversation = await messagingService.getOrCreateDirectConversation(userId);
        navigate(`/messages/conversations/${conversation.id}`, { replace: true });
      } catch (err: any) {
        console.error('Failed to open conversation from network:', err);
        setPickerError(err?.message || 'Failed to open conversation');
        setPickerLoading(false);
      }
    };

    openConversation();
  }, [searchParams, conversationId, navigate]);

  useEffect(() => {
    const fetchUsers = async () => {
      setUsersLoading(true);
      try {
        const base = import.meta.env.VITE_API_BASE_URL || '';
        const token = localStorage.getItem('access_token') || '';
        const res = await fetch(`${base}/users/public`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`Failed to load users: ${res.status}`);
        const data = await res.json();
        setAllUsers(Array.isArray(data?.data) ? data.data : []);
      } catch (err: any) {
        console.error('Failed to load users for messaging:', err);
        setAllUsers([]);
      } finally {
        setUsersLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const handleNewConversation = () => {
    setPickerError(null);
    setShowUserPicker(true);
  };

  const handleBackToConversations = () => {
    navigate('/messages');
  };

  const handleUserSelect = async (userId: string) => {
    if (!userId) return;
    setPickerLoading(true);
    setPickerError(null);
    try {
      const conversation = await messagingService.getOrCreateDirectConversation(userId);
      navigate(`/messages/conversations/${conversation.id}`);
      setShowUserPicker(false);
    } catch (err: any) {
      setPickerError(err?.message || 'Failed to start conversation');
    } finally {
      setPickerLoading(false);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        bgcolor: 'background.default',
      }}
    >
      <Box sx={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        <Box
          sx={{
            width: { xs: conversationId ? 0 : '100%', md: '320px', lg: '360px' },
            borderInlineEnd: { md: 1 },
            borderColor: { md: 'divider' },
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
            bgcolor: 'background.paper',
            height: { xs: '100%', md: 'calc(100vh - 80px)' },
            overflow: 'hidden',
            transition: 'width 0.3s ease',
          }}
        >
          <ConversationList onNewConversation={handleNewConversation} activeConversationId={conversationId} />
        </Box>
        <Box
          sx={{
            flex: 1,
            display: { xs: conversationId ? 'flex' : 'none', md: 'flex' },
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            height: { xs: '100%', md: 'calc(100vh - 80px)' },
            overflow: 'hidden',
            bgcolor: 'background.default',
          }}
        >
          {conversationId ? (
            <ChatInterface onBack={handleBackToConversations} />
          ) : inquiryLoading ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                flexDirection: 'column',
                gap: 2,
                p: { xs: 2, sm: 3 },
              }}
            >
              <CircularProgress size={32} />
              <Typography variant="body2" color="text.secondary">
                {t('messaging_starting_conversation') || 'Starting conversation with provider...'}
              </Typography>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                flexDirection: 'column',
                gap: { xs: 2, sm: 3 },
                p: { xs: 2, sm: 3 },
              }}
            >
              <Box
                sx={{
                  width: { xs: 64, sm: 80 },
                  height: { xs: 64, sm: 80 },
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                  opacity: 0.1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 2,
                }}
              >
                <ChatIcon sx={{ fontSize: { xs: 32, sm: 40 }, color: 'primary.main', opacity: 0.8 }} />
              </Box>
              <Typography
                variant="h6"
                sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' }, fontWeight: 600, textAlign: 'center' }}
              >
                {t('messaging_select_conversation')}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: 'center', maxWidth: { xs: '100%', sm: 320 } }}
              >
                {t('messaging_select_conversation_desc') || 'Select a conversation from the list or start a new one to begin messaging'}
              </Typography>
              <Button
                variant="contained"
                startIcon={<ChatIcon fontSize="small" />}
                onClick={handleNewConversation}
                aria-label={t('messaging_new_conversation') || 'New conversation'}
                sx={{
                  mt: 2,
                  borderRadius: tokens.borderRadius.md,
                  textTransform: 'none',
                  fontWeight: 600,
                }}
              >
                {t('messaging_new_conversation')}
              </Button>
            </Box>
          )}
        </Box>
      </Box>

      <Dialog open={showUserPicker} onClose={() => setShowUserPicker(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t('messaging_start_conversation') || 'Start new conversation'}</DialogTitle>
        <DialogContent>
          {pickerError && (
            <Box sx={{ mb: { xs: 1.5, sm: 2 } }}>
              <Alert severity="error" onClose={() => setPickerError(null)}>
                {pickerError}
              </Alert>
            </Box>
          )}
          {usersLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: { xs: 3, sm: 4 } }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Box sx={{ mt: { xs: 1, sm: 2 } }}>
              <EntityAutocomplete
                entityType="user"
                onSelect={(user) => {
                  if (user?.id) {
                    handleUserSelect(user.id);
                  }
                }}
                inputName="messaging-user-picker"
                placeholder={t('messaging_select_user') || 'Select a user to message'}
                showAllOnFocus={true}
                allUsers={allUsers}
                excludeIds={(() => { const me = getStoredUser() as any; const id = String(me?.id || me?.userId || ''); return id ? [id] : []; })()}
                allowCreate={true}
                createEndpoint="/users/create-placeholder"
                createPayload={{ role: 'user', entityType: t('conversation') }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
          <Button onClick={() => setShowUserPicker(false)} disabled={pickerLoading}>
            {t('cancel') || 'Cancel'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MessagingPage;
