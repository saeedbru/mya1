import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Fab,
  Dialog,
  DialogTitle,
  DialogContent, TextField,
  IconButton,
  Typography,
  Paper,
  Avatar,
  CircularProgress,
  Chip,
  Tooltip,
  useMediaQuery,
  Drawer,
} from '@mui/material';
import {
  AutoAwesomeRounded as AIIcon,
  CloseRounded as CloseRoundedIcon,
  Send as SendIcon,
  ExpandIcon as ExpandIcon,
  Minimize as MinimizeIcon,
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { useI18n } from '../../../contexts/I18nProvider';

interface Message {
  role: 'user' | 'ai';
  text: string;
  time?: string;
}

const AIFloatingChat: React.FC = () => {
  const { t } = useTranslation();
  const { t: _tI18n } = useI18n();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [_open, setOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'ai',
      text: t('ai_chat_greeting'),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (chatOpen) {
      scrollToBottom();
    }
  }, [messages, chatOpen]);

  const handleToggle = () => {
    if (!chatOpen) {
      setChatOpen(true);
      setOpen(true);
    } else {
      setChatOpen(false);
      setOpen(false);
    }
  };

  const handleClose = () => {
    setChatOpen(false);
    setOpen(false);
    setMessage('');
  };

  const handleSend = () => {
    if (!message.trim()) return;

    const userMessage: Message = {
      role: 'user',
      text: message.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setMessage('');
    setIsTyping(true);

    setTimeout(() => {
      const responses = [
        t('ai_demo_response_1'),
        t('ai_demo_response_2'),
        t('ai_demo_response_3'),
        t('ai_demo_response_4'),
        t('ai_demo_response_5'),
      ];
      const aiMessage: Message = {
        role: 'ai',
        text: responses[Math.floor(Math.random() * responses.length)],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMessage]);
      setIsTyping(false);
    }, 1500);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickActions = [
    { label: t('ai_generate_report') || 'Generate Report', icon: '??', query: 'Generate a report' },
    { label: t('ai_optimize') || 'Optimize', icon: '??', query: 'Optimize my schedule' },
    { label: t('ai_find_issues') || 'Find Issues', icon: '??', query: 'Find potential issues' },
  ];

  const handleQuickAction = (query: string) => {
    setMessage(query);
    setTimeout(() => {
      handleSend();
    }, 100);
  };

  const renderChatContent = () => (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: isMobile ? 'calc(100vh - 180px)' : 480,
        width: isMobile ? '100vw' : 400,
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
            <AIIcon sx={{ fontSize: 20, color: 'white' }} />
          </Avatar>
          <Box>
            <Typography variant="subtitle1" fontWeight="bold">
              {t('ai_assistant_title') || 'AI Assistant'}
            </Typography>
            <Chip label={t('ai_beta_badge') || 'Beta'} size="small" color="warning" sx={{ height: 20 }} />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title={chatOpen ? t('minimize') || 'Minimize' : t('expand') || 'Expand'}>
            <IconButton size="small" onClick={handleToggle}>
              {chatOpen ? <MinimizeIcon fontSize="small" /> : <ExpandIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title={t('close') || 'CloseRounded'}>
            <IconButton size="small" onClick={handleClose}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
        {/* Messages Area */}
        <Box
          sx={{
            flex: 1,
            overflowY: 'auto',
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            bgcolor: 'grey.50',
          }}
        >
          {messages.map((msg, idx) => (
            <Box
              key={idx}
              sx={{
                display: 'flex',
                flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                alignItems: 'flex-end',
                gap: 1,
              }}
            >
              {msg.role === 'ai' && (
                <Avatar sx={{ bgcolor: 'primary.main', width: 28, height: 28 }}>
                  <AIIcon sx={{ fontSize: 16, color: 'white' }} />
                </Avatar>
              )}
              <Paper
                elevation={1}
                sx={{
                  px: 2,
                  py: 1,
                  maxWidth: '75%',
                  bgcolor: msg.role === 'user' ? 'primary.main' : 'white',
                  color: msg.role === 'user' ? 'white' : 'text.primary',
                  borderRadius: 2,
                  borderTopLeftRadius: msg.role === 'user' ? 2 : 0.5,
                  borderTopRightRadius: msg.role === 'ai' ? 2 : 0.5,
                }}
              >
                <Typography variant="body2">{msg.text}</Typography>
                {msg.time && (
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      mt: 0.5,
                      opacity: 0.7,
                      fontSize: '0.65rem',
                      textAlign: msg.role === 'user' ? 'left' : 'right',
                    }}
                  >
                    {msg.time}
                  </Typography>
                )}
              </Paper>
            </Box>
          ))}
          {isTyping && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 4 }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 28, height: 28 }}>
                <AIIcon sx={{ fontSize: 16, color: 'white' }} />
              </Avatar>
              <Paper sx={{ px: 2, py: 1, borderRadius: 2, borderTopLeftRadius: 0.5 }}>
                <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                  <CircularProgress size={12} thickness={6} />
                  <Typography variant="caption" color="text.secondary">
                    {t('ai_typing') || 'Thinking...'}
                  </Typography>
                </Box>
              </Paper>
            </Box>
          )}
          <div ref={chatEndRef} />
        </Box>

        {/* Quick Actions */}
        <Box sx={{ px: 2, pb: 1, display: 'flex', gap: 1, overflowX: 'auto' }}>
          {quickActions.map((action, idx) => (
            <Chip
              key={idx}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <span>{action.icon}</span>
                  <span>{action.label}</span>
                </Box>
              }
              size="small"
              variant="outlined"
              onClick={() => handleQuickAction(action.query)}
              sx={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
            />
          ))}
        </Box>

        {/* Input Area */}
        <Box sx={{ p: 2, pt: 1, borderTop: 1, borderColor: 'divider', bgcolor: 'white' }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
            <TextField
              fullWidth
              size="small"
              placeholder={t('ai_chat_placeholder') || 'Type your question...'}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              multiline
              maxRows={3}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 3,
                  bgcolor: 'grey.50',
                },
              }}
            />
            <IconButton
              color="primary"
              onClick={handleSend}
              disabled={!message.trim()}
              sx={{
                bgcolor: 'primary.main',
                color: 'white',
                '&:hover': { bgcolor: 'primary.dark' },
                '&.Mui-disabled': { bgcolor: 'grey.300', color: 'grey.500' },
              }}
            >
              <SendIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>
      </DialogContent>
    </Box>
  );

  return (
    <>
      {/* Floating Action Button - Fixed at Bottom Right */}
      {!chatOpen && (
        <Box
          sx={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 1300,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 1,
          }}
        >
          <Tooltip title={t('ai_assistant_title') || 'AI Assistant'} arrow placement="left">
            <Fab
              color="primary"
              onClick={handleToggle}
              sx={{
                width: 56,
                height: 56,
                bgcolor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
                '&:hover': {
                  transform: 'scale(1.1)',
                  boxShadow: '0 6px 16px rgba(102, 126, 234, 0.6)',
                },
                transition: 'all 0.3s',
              }}
            >
              <AIIcon sx={{ fontSize: 28, color: 'white' }} />
            </Fab>
          </Tooltip>
        </Box>
      )}

      {/* Chat Dialog/Drawer */}
      {chatOpen && (
        <>
          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={chatOpen}
              onClose={handleClose}
              PaperProps={{
                sx: {
                  borderTopLeftRadius: 3,
                  borderTopRightRadius: 3,
                  maxHeight: '85vh',
                },
              }}
            >
              {renderChatContent()}
            </Drawer>
          ) : (
            <Dialog
              open={chatOpen}
              onClose={handleClose}
              maxWidth="sm"
              fullWidth
              PaperProps={{
                sx: {
                  position: 'fixed',
                  bottom: 24,
                  right: 24,
                  m: 0,
                  maxWidth: 400,
                  borderRadius: 3,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
                },
              }}
            >
              {renderChatContent()}
            </Dialog>
          )}
        </>
      )}
    </>
  );
};

export default AIFloatingChat;

