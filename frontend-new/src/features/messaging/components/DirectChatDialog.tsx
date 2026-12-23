import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  IconButton,
  TextField,
  CircularProgress,
  Alert,
  Paper,
  Stack,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import { useTranslation } from 'react-i18next';
import UserAvatar from '@/components/common/UserAvatar';
import { messagingService, Message } from '../services/messaging.service';
import websocketService from '../services/websocket.service';
import { useUserStore } from '@/features/users/store/user.store';
import { formatTime } from '@/utils/date';

interface DirectChatDialogProps {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName?: string;
  targetAvatar?: string;
}

export const DirectChatDialog: React.FC<DirectChatDialogProps> = ({
  open,
  onClose,
  targetUserId,
  targetUserName,
  targetAvatar,
}) => {
  const { t } = useTranslation();
  const currentUserId = String(useUserStore((s) => s.profile?.id) || '');
  const [conversationId, setConversationId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  useEffect(() => {
    if (!open || !targetUserId) return;
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      setError(null);
      setMessages([]);
      setConversationId('');
      try {
        const conversation = await messagingService.getOrCreateDirectConversation(targetUserId);
        if (cancelled) return;
        setConversationId(conversation.id);
        const msgs = await messagingService.getMessages(conversation.id, 50, 0);
        if (cancelled) return;
        // API may return array or wrapped object; normalize to oldest-first for display
        const raw: any = msgs;
        const list: Message[] = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.messages)
            ? raw.messages
            : Array.isArray(raw?.data)
              ? raw.data
              : [];
        const ordered = [...list].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        setMessages(ordered);
        messagingService.markConversationAsRead(conversation.id).catch(() => undefined);
        setTimeout(scrollToBottom, 0);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || t('common_error') || 'Failed to load conversation');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => { cancelled = true; };
  }, [open, targetUserId, t]);

  useEffect(() => {
    if (!open || !conversationId) return;
    try {
      websocketService.joinConversation(conversationId);
    } catch {
      // websocket may not be connected; chat still works via API
    }
    const handler = (data: any) => {
      const msg = data?.message || data;
      if (!msg || String(msg.conversation_id) !== String(conversationId)) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (String(msg.sender_id) !== currentUserId) {
        messagingService.markConversationAsRead(conversationId).catch(() => undefined);
      }
      setTimeout(scrollToBottom, 0);
    };
    websocketService.on('new-message', handler);
    return () => {
      websocketService.off('new-message', handler);
      try { websocketService.leaveConversation(conversationId); } catch { /* ignore */ }
    };
  }, [open, conversationId, currentUserId]);

  const handleSend = async () => {
    const content = text.trim();
    if (!content || !conversationId || sending) return;
    setSending(true);
    setError(null);
    try {
      const msg = await messagingService.createMessage({
        conversation_id: conversationId,
        content,
        message_type: 'text',
      });
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setText('');
      setTimeout(scrollToBottom, 0);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || t('common_error') || 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const titleName = targetUserName || t('message_button') || 'Message';

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pr: 6, display: 'flex', alignItems: 'center', gap: 1 }}>
        <UserAvatar
          user={{ id: targetUserId, name: targetUserName, avatar: targetAvatar }}
          size={32}
        />
        <Typography variant="subtitle1" sx={{ fontWeight: 600, minWidth: 0 }} noWrap>
          {titleName}
        </Typography>
        <IconButton
          aria-label={t('close') || 'Close'}
          onClick={onClose}
          sx={{ position: 'absolute', right: 8, top: 8 }}
        >
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, display: 'flex', flexDirection: 'column', minHeight: 320 }}>
        {error && (
          <Box sx={{ p: 1.5 }}>
            <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>
          </Box>
        )}
        <Box ref={listRef} sx={{ flex: 1, overflowY: 'auto', p: 2, minHeight: 260, maxHeight: 420, bgcolor: 'background.default' }}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={24} />
            </Box>
          ) : messages.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              {t('messaging_no_messages') || t('no_messages') || 'No messages yet'}
            </Typography>
          ) : (
            <Stack spacing={1}>
              {messages.map((m) => {
                const mine = String(m.sender_id) === currentUserId;
                return (
                  <Box key={m.id} sx={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
                    <Paper
                      elevation={0}
                      sx={{
                        px: 1.5,
                        py: 1,
                        maxWidth: '80%',
                        bgcolor: mine ? 'primary.main' : 'background.paper',
                        color: mine ? 'primary.contrastText' : 'text.primary',
                        border: '1px solid',
                        borderColor: mine ? 'primary.main' : 'divider',
                        borderRadius: 2,
                      }}
                    >
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {m.content}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ display: 'block', mt: 0.5, opacity: 0.75, textAlign: mine ? 'right' : 'left' }}
                      >
                        {m.created_at ? formatTime(m.created_at) : ''}
                      </Typography>
                    </Paper>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 1.5, gap: 1, alignItems: 'flex-end' }}>
        <TextField
          fullWidth
          size="small"
          multiline
          maxRows={4}
          placeholder={t('messaging_type_message') || t('type_message') || 'Type a message...'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading || !conversationId}
        />
        <IconButton
          color="primary"
          onClick={handleSend}
          disabled={loading || sending || !text.trim() || !conversationId}
          aria-label={t('send') || 'Send'}
        >
          {sending ? <CircularProgress size={20} /> : <SendRoundedIcon />}
        </IconButton>
      </DialogActions>
    </Dialog>
  );
};

export default DirectChatDialog;
