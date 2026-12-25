import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/utils/number';
import {
  Box,
  TextField,
  IconButton,
  List,
  ListItem,
  Paper,
  Typography,
  CircularProgress,
  Avatar,
  Chip,
  Divider,
  Menu,
  MenuItem,
  Fade,
  alpha,
  Badge,
  useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  ListItemAvatar,
  ListItemText,
  Card,
  Popover,
  Grid,
  LinearProgress,
  Alert,
  Tooltip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CheckIcon from '@mui/icons-material/Check';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import ReplyIcon from '@mui/icons-material/Reply';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import InsertEmoticonIcon from '@mui/icons-material/InsertEmoticon';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { useNavigate, useParams } from 'react-router-dom';
import { useRTL } from '@/contexts/RTLContext';
import { isToday, isYesterday, formatDate, formatTime } from '../../../utils/date';
import { getCurrentLanguage } from '../../../constants/projectDomainTranslations';
import { isVideoUrl } from '../../posts/utils/postMedia';
import { useUserStore } from '../../../features/users/store/user.store';
import { PlayArrow } from '@mui/icons-material';
import { apiFetch, normalizeAvatarUrl } from '@/utils/api';
import { messagingService } from '../services/messaging.service';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import websocketService from '../services/websocket.service';
import ReactDOM from 'react-dom';

interface User {
  id: string;
  username?: string;
  name?: string;
  email?: string;
  avatar_url?: string;
  avatar?: string;
  status?: 'online' | 'offline' | 'away' | 'busy';
  privacy?: {
    showEmail?: boolean;
    showPhone?: boolean;
    showLocation?: boolean;
    showOnlineStatus?: boolean;
  };
}

interface Message {
  id: string;
  content: string;
  sender_id: string;
  created_at: string;
  message_type?: string;
  read_by?: string[];
  edited_at?: string;
  reply_to_id?: string;
  metadata?: any;
  attachments?: Array<{ filename: string; url: string; file_type?: string; file_size?: number; mime_type?: string }>;
}

interface ChatInterfaceProps {
  onBack?: () => void;
}

const getInitials = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const shouldShowDateSeparator = (current: Message, previous: Message | undefined | null): boolean => {
  if (!previous) return true;
  const currentDate = new Date(current.created_at || '');
  const previousDate = new Date(previous.created_at || '');
  return currentDate.toDateString() !== previousDate.toDateString();
};

const getDateLabel = (dateString: string | null, dateFormat?: string): string => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const isFa = String(getCurrentLanguage() || '').toLowerCase().startsWith('fa');
  if (isToday(date)) return isFa ? 'امروز' : 'Today';
  if (isYesterday(date)) return isFa ? 'دیروز' : 'Yesterday';
  return formatDate(dateString, 'long', dateFormat);
};

const isSameSenderGroup = (current: Message, previous: Message | null | undefined, next: Message | null | undefined, _currentUserId: string | null): boolean => {
  if (!previous || !next) return false;
  const sameSender = current.sender_id === previous.sender_id && current.sender_id === next.sender_id;
  if (!sameSender) return false;
  const currentTime = new Date(current.created_at || '').getTime();
  const previousTime = new Date(previous.created_at || '').getTime();
  const nextTime = new Date(next.created_at || '').getTime();
  const timeDiff = 5 * 60 * 1000;
  return currentTime - previousTime < timeDiff && nextTime - currentTime < timeDiff;
};

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onBack }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isRTL } = useRTL();
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { settings } = useUserStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [conversation, setConversation] = useState<any>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Map<string, boolean>>(new Map());
  const [contextMenu, setContextMenu] = useState<{ anchor: HTMLElement; message: Message } | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [participantsDialogOpen, setParticipantsDialogOpen] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionAnchor, setMentionAnchor] = useState<HTMLElement | null>(null);
  const [mentionIndex, setMentionIndex] = useState<number>(-1);
  const [emojiAnchor, setEmojiAnchor] = useState<HTMLElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{ filename: string; url: string; file_type?: string; mime_type?: string } | null>(null);
  const [attachments, setAttachments] = useState<Array<{ filename: string; url: string; file_type?: string; file_size?: number; mime_type?: string }>>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasInitiallyScrolled = useRef(false);

  useEffect(() => {
    if (!conversationId) return;
    loadConversation();
    loadMessages();
    loadUsers();
    connectWebSocket();

    return () => {
      if (conversationId) {
        websocketService.leaveConversation(conversationId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loader functions defined below, conversationId is the only reactive trigger
  }, [conversationId]);

  useEffect(() => {
    hasInitiallyScrolled.current = false;
  }, [conversationId]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: hasInitiallyScrolled.current ? 'smooth' : 'auto',
    });
    hasInitiallyScrolled.current = true;
  }, [messages]);

  const connectWebSocket = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) return;

      await websocketService.connect(token);
      setWsConnected(true);

      if (conversationId) {
        websocketService.joinConversation(conversationId);
      }

      websocketService.on('new-message', (data: any) => {
        if (data.message && data.message.conversation_id === conversationId) {
          setMessages((prev) => {
            if (prev.find(m => m.id === data.message.id)) {
              return prev;
            }
            const next = [...prev, data.message];
            next.sort((a, b) => {
              const aTime = new Date(a.created_at || '').getTime();
              const bTime = new Date(b.created_at || '').getTime();
              return aTime - bTime;
            });
            return next;
          });
          if (data.senderId !== getCurrentUserId() && conversationId) {
            messagingService.markConversationAsRead(conversationId).catch((error) =>
              console.error('Failed to mark opened conversation as read:', error)
            );
          }
        }
      });

      websocketService.on('user-typing', (data: any) => {
        if (data.conversationId === conversationId) {
          setTypingUsers((prev) => {
            const newMap = new Map(prev);
            newMap.set(data.userId, true);
            return newMap;
          });

          setTimeout(() => {
            setTypingUsers((prev) => {
              const newMap = new Map(prev);
              newMap.delete(data.userId);
              return newMap;
            });
          }, 3000);
        }
      });

      websocketService.on('user-stopped-typing', (data: any) => {
        setTypingUsers((prev) => {
          const newMap = new Map(prev);
          newMap.delete(data.userId);
          return newMap;
        });
      });

      websocketService.on('message-read', (data: any) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === data.messageId
              ? { ...m, read_by: [...(m.read_by || []), data.userId] }
              : m
          )
        );
      });

      websocketService.on('disconnect', () => {
        setWsConnected(false);
      });

      websocketService.on('connect', () => {
        setWsConnected(true);
        if (conversationId) {
          websocketService.joinConversation(conversationId);
        }
      });
    } catch (error) {
      console.error('WebSocket connection failed:', error);
      setWsConnected(false);
    }
  };

  const loadUsers = async () => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const res = await apiFetch(`${base}/users/public`);
      if (res.ok) {
        const data = await res.json();
        setAllUsers(Array.isArray(data?.data) ? data.data : []);
      }
    } catch {
      setAllUsers([]);
    }
  };

  const loadConversation = async () => {
    if (!conversationId) return;
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const response = await apiFetch(`${base}/messaging/conversations/${conversationId}`);
      if (response.ok) {
        const data = await response.json();
        setConversation(data);
      }
    } catch (error) {
      console.error('Error loading conversation:', error);
    }
  };

  const loadMessages = async () => {
    if (!conversationId) return;
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const response = await apiFetch(`${base}/messaging/conversations/${conversationId}/messages?limit=50`);
      if (!response.ok) throw new Error('Failed to load messages');
      const data = await response.json();
      const msgs = Array.isArray(data) ? data : (data?.messages || []);
      const sorted = [...msgs].sort((a, b) => {
        const aTime = new Date(a.created_at || '').getTime();
        const bTime = new Date(b.created_at || '').getTime();
        return aTime - bTime;
      });
      setMessages(sorted);
      messagingService.markConversationAsRead(conversationId).catch((error) =>
        console.error('Failed to mark loaded conversation as read:', error)
      );
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const getCurrentUserId = (): string | null => {
    try {
      const raw = localStorage.getItem('user');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.id || null;
    } catch {
      return null;
    }
  };

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    allUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [allUsers]);

  const getUser = (userId: string) => userMap.get(userId);

  const sanitizeName = (user: User | undefined, fallback: string): string => {
    if (!user) return fallback;
    const name = getUserDisplayName(user, '');
    const trimmed = name.trim();
    if (!trimmed) return fallback;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
      return fallback;
    }
    if (trimmed.length < 2) return fallback;
    if (/^[0-9]+$/.test(trimmed)) return fallback;
    if (/^(hi|hello|hey|id|user|unknown|test|temp|placeholder|none|null|undefined)$/i.test(trimmed)) return fallback;
    return trimmed;
  };

  const getChatTitle = (): string => {
    if (!conversation) return t('messaging_direct_message');
    if (conversation.type === 'group') {
      return conversation.name || t('messaging_group_chat');
    }
    const currentUserId = getCurrentUserId();
    const participants = conversation.participants || [];
    const otherId = currentUserId
      ? participants.find((p: string) => p !== currentUserId)
      : participants[0];
    const other = otherId ? userMap.get(otherId) : undefined;
    const fallback = t('messaging_direct_message');
    const name = sanitizeName(other, fallback);
    if (!otherId || name === fallback) return fallback;
    if (name === otherId || name === conversation.id) return fallback;
    return name;
  };

  const getChatSubtitle = (): string => {
    if (!conversation) return '';
    if (conversation.type === 'group') {
      const count = (conversation.participants || []).length;
      return `${formatNumber(count)} participants`;
    }
    const otherUserId = (() => {
      const currentUserId = getCurrentUserId();
      return currentUserId
        ? (conversation.participants || []).find((p: string) => p !== currentUserId)
        : (conversation.participants || [])[0];
    })();
    const other = otherUserId ? userMap.get(otherUserId) : undefined;
    if (other?.privacy?.showOnlineStatus === false) return '';
    if (other?.status === 'online') return t('messaging_online');
    if (other?.status === 'offline') return t('messaging_offline');
    return '';
  };

  const getChatAvatar = (): { name: string; src?: string } => {
    if (!conversation) return { name: t('messaging_direct_message') };
    if (conversation.type === 'group') {
      return { name: conversation.name || t('messaging_group_chat') };
    }
    const currentUserId = getCurrentUserId();
    const participants = conversation.participants || [];
    const otherId = currentUserId
      ? participants.find((p: string) => p !== currentUserId)
      : participants[0];
    const other = otherId ? userMap.get(otherId) : undefined;
    const fallback = t('messaging_direct_message');
    const name = sanitizeName(other, fallback);
    if (!otherId || name === fallback) return { name: fallback };
    if (name === otherId || name === conversation.id) return { name: fallback };
    if (other?.avatar_url || other?.avatar) {
      return { name, src: normalizeAvatarUrl(other.avatar_url || other.avatar, otherId) };
    }
    return { name };
  };

  const handleSendMessage = async () => {
    if ((!newMessage.trim() && attachments.length === 0) || !conversationId || sending) return;

    setSending(true);
    const previousMessages = messages;
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const messageType = attachments.length > 0 ? (attachments[0].file_type === 'image' ? 'image' : attachments[0].file_type === 'video' ? 'video' : 'file') : 'text';
      
      const response = await apiFetch(`${base}/messaging/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          content: newMessage,
          message_type: messageType,
          attachments: attachments.map((a) => ({
            filename: a.filename,
            url: a.url,
            file_type: a.file_type,
            file_size: a.file_size,
            mime_type: a.mime_type,
          })),
          ...(replyingTo?.id ? { reply_to_id: replyingTo.id } : {}),
        }),
      });

      if (!response.ok) throw new Error(`Failed to send message: ${response.statusText}`);
      const message = await response.json();
      setMessages((prev) => {
        const next = [...prev, message];
        next.sort((a, b) => {
          const aTime = new Date(a.created_at || '').getTime();
          const bTime = new Date(b.created_at || '').getTime();
          return aTime - bTime;
        });
        return next;
      });
      setNewMessage('');
      setAttachments([]);
      setReplyingTo(null);
      inputRef.current?.focus();
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(previousMessages);
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setNewMessage(value);

    if (conversationId) {
      websocketService.startTyping(conversationId);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        websocketService.stopTyping(conversationId);
      }, 2000);
    }

    const cursorPos = (e.target as HTMLInputElement).selectionStart || 0;
    const beforeCursor = value.slice(0, cursorPos);
    const lastAtIndex = beforeCursor.lastIndexOf('@');
    
    if (lastAtIndex !== -1) {
      const textAfterAt = beforeCursor.slice(lastAtIndex + 1);
      const hasSpaceAfterAt = textAfterAt.includes(' ');
      
      if (!hasSpaceAfterAt && textAfterAt.length < 30) {
        setMentionSearch(textAfterAt);
        setMentionIndex(lastAtIndex);
        setMentionAnchor(e.target as HTMLInputElement);
      } else {
        setMentionSearch('');
        setMentionAnchor(null);
      }
    } else {
      setMentionSearch('');
      setMentionAnchor(null);
    }
  };

  const getMentionParticipants = (): User[] => {
    if (!conversation?.participants || !allUsers.length) return [];
    const currentUserId = getCurrentUserId();
    return allUsers.filter((u) => {
      const matchesSearch = !mentionSearch || 
        (u.name || u.username || u.email || '').toLowerCase().includes(mentionSearch.toLowerCase());
      const isParticipant = conversation.participants.includes(u.id);
      const isNotMe = u.id !== currentUserId;
      return matchesSearch && isParticipant && isNotMe;
    });
  };

  const handleMentionSelect = (user: User) => {
    if (!mentionAnchor || mentionIndex < 0) return;
    
    const beforeMention = newMessage.slice(0, mentionIndex);
    const afterCursor = newMessage.slice((mentionAnchor as HTMLInputElement).selectionStart || newMessage.length);
    const mentionText = `@${user.name || user.username || user.email} `;
    
    setNewMessage(beforeMention + mentionText + afterCursor);
    setMentionSearch('');
    setMentionAnchor(null);
    setMentionIndex(-1);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    const mentionParticipants = getMentionParticipants();
    
    if (mentionParticipants.length > 0 && mentionAnchor) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((prev) => (prev < mentionParticipants.length - 1 ? prev + 1 : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex((prev) => (prev > 0 ? prev - 1 : mentionParticipants.length - 1));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (mentionIndex >= 0 && mentionIndex < mentionParticipants.length) {
          handleMentionSelect(mentionParticipants[mentionIndex]);
        }
        return;
      }
      if (e.key === 'Escape') {
        setMentionSearch('');
        setMentionAnchor(null);
        setMentionIndex(-1);
        return;
      }
    }
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLElement>, message: Message) => {
    event.preventDefault();
    setContextMenu({ anchor: event.currentTarget, message });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  const handleCopyMessage = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch (err) {
      console.error('Failed to copy message:', err);
    }
    handleCloseContextMenu();
  };

  const handleDeleteMessage = async (message: Message) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      await apiFetch(`${base}/messaging/messages/${message.id}`, {
        method: 'DELETE',
      });
      setMessages((prev) => prev.filter((m) => m.id !== message.id));
    } catch (error) {
      console.error('Error deleting message:', error);
    }
    handleCloseContextMenu();
  };

  const handleReplyMessage = (message: Message) => {
    setReplyingTo(message);
    inputRef.current?.focus();
    handleCloseContextMenu();
  };

  const handleEmojiClick = (event: React.MouseEvent<HTMLElement>) => {
    setEmojiAnchor(event.currentTarget);
  };

  const handleEmojiClose = () => {
    setEmojiAnchor(null);
  };

  const insertEmoji = (emoji: string) => {
    setNewMessage((prev) => prev + emoji);
    inputRef.current?.focus();
  };

  const handleAttachClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('generate_thumbnail', 'true');

      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const isDocument = !file.type.startsWith('image/') && !file.type.startsWith('video/');
      const uploadUrl = isDocument ? `${base}/upload/document` : `${base}/upload`;

      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errData = await uploadResponse.json().catch(() => ({}));
        throw new Error(errData.message || `Upload failed with status ${uploadResponse.status}`);
      }

      const uploadResult = await uploadResponse.json();
      const fileUrl = uploadResult.file_url || uploadResult.url || uploadResult.cdn_url;
      if (!fileUrl) {
        throw new Error('No file URL returned from upload');
      }

      const fileType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'document';

      setAttachments((prev) => [
        ...prev,
        {
          filename: file.name,
          url: fileUrl,
          file_type: fileType,
          file_size: file.size,
          mime_type: file.type,
        },
      ]);
    } catch (error: any) {
      const message = error?.message || 'Failed to upload file';
      setUploadError(message);
      console.error('Error uploading file:', error);
    } finally {
      setUploading(false);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadAttachment = (attachment: { filename: string; url: string }) => {
    if (!attachment.url) return;
    const a = document.createElement('a');
    a.href = attachment.url;
    a.download = attachment.filename || 'download';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleViewAttachment = (attachment: { filename: string; url: string; file_type?: string; mime_type?: string }) => {
    if (!attachment.url) return;
    setPreviewAttachment(attachment);
  };

  const currentUserId = getCurrentUserId();
  const avatar = getChatAvatar();
  const title = getChatTitle();
  const subtitle = getChatSubtitle();
  const chatHeaderOtherId = (() => {
    if (!conversation || conversation.type !== 'direct') return undefined;
    const participants = conversation.participants || [];
    return currentUserId ? participants.find((p: string) => p !== currentUserId) : participants[0];
  })();

  const isMessageRead = (message: Message): boolean => {
    if (!message.read_by || message.sender_id !== currentUserId) return false;
    const otherParticipants = (conversation?.participants || []).filter((p: string) => p !== currentUserId);
    return otherParticipants.every((p: string) => message.read_by?.includes(p));
  };

  const isMessageMine = (message: Message): boolean => {
    return currentUserId ? message.sender_id === currentUserId : false;
  };

  const typingUserIds = useMemo(() => {
    return Array.from(typingUsers.keys()).filter(id => id !== currentUserId);
  }, [typingUsers, currentUserId]);

  const getTypingText = (): string => {
    if (typingUserIds.length === 0) return '';
    if (typingUserIds.length === 1) {
      const user = getUser(typingUserIds[0]);
      const name = getUserDisplayName(user, t('messaging_unknown_user'));
      return `${name} ${t('messaging_typing')}`;
    }
    if (typingUserIds.length === 2) {
      return `${t('messaging_typing')}`;
    }
    return `${formatNumber(typingUserIds.length)} people ${t('messaging_typing')}`;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, height: 500, overflow: 'hidden', bgcolor: 'background.default' }}>
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          zIndex: 1,
        }}
      >
        {onBack && (
          <IconButton onClick={onBack} size="small" sx={{ display: { xs: 'flex', md: 'none' } }}>
            <ArrowBackIcon />
          </IconButton>
        )}
        {chatHeaderOtherId ? (
          <Box
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/users/${chatHeaderOtherId}`);
            }}
            sx={{ display: 'inline-flex', cursor: 'pointer' }}
          >
            <Badge
              overlap="circular"
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              variant="dot"
              sx={{
                '& .MuiBadge-badge': {
                  backgroundColor: wsConnected ? '#4caf50' : '#f44336',
                  color: wsConnected ? '#4caf50' : '#f44336',
                  boxShadow: `0 0 0 2px ${alpha('#4caf50', 0.2)}`,
                },
              }}
            >
              <Avatar src={avatar.src} sx={{ bgcolor: conversation?.type === 'group' ? 'secondary.light' : 'primary.light', width: 40, height: 40 }}>
                {!avatar.src && getInitials(avatar.name)}
              </Avatar>
            </Badge>
          </Box>
        ) : (
          <Badge
            overlap="circular"
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            variant="dot"
            sx={{
              '& .MuiBadge-badge': {
                backgroundColor: wsConnected ? '#4caf50' : '#f44336',
                color: wsConnected ? '#4caf50' : '#f44336',
                boxShadow: `0 0 0 2px ${alpha('#4caf50', 0.2)}`,
              },
            }}
          >
            <Avatar src={avatar.src} sx={{ bgcolor: conversation?.type === 'group' ? 'secondary.light' : 'primary.light', width: 40, height: 40 }}>
              {!avatar.src && getInitials(avatar.name)}
            </Avatar>
          </Badge>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {chatHeaderOtherId ? (
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 600, lineHeight: 1.3, textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/users/${chatHeaderOtherId}`);
              }}
            >
              {title}
            </Typography>
          ) : (
            <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
              {title}
            </Typography>
          )}
          {subtitle && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {subtitle === t('messaging_online') || subtitle === t('messaging_offline') ? (
                <>
                  <FiberManualRecordIcon sx={{ fontSize: 10, color: subtitle === t('messaging_online') ? 'success.main' : 'text.disabled' }} />
                  {subtitle}
                </>
              ) : (
                subtitle
              )}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <IconButton size="small" onClick={() => setParticipantsDialogOpen(true)}>
            <PersonRoundedIcon />
          </IconButton>
          <IconButton size="small">
            <MoreVertIcon />
          </IconButton>
        </Box>
      </Box>

      <Box
        ref={messagesContainerRef}
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 2,
          bgcolor: theme.palette.background.default,
          backgroundImage: theme.palette.mode === 'dark'
            ? 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.04) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.04) 0%, transparent 50%)'
            : 'radial-gradient(circle at 20% 50%, rgba(25, 118, 210, 0.03) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(25, 118, 210, 0.03) 0%, transparent 50%)',
          minHeight: 0,
        }}
      >
        <List sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {messages.map((message, index) => {
            const isMine = isMessageMine(message);
            const sender = getUser(message.sender_id);
            const showDateSeparator = shouldShowDateSeparator(message, messages[index - 1] || null);
            const currentUserId = getCurrentUserId();
            const grouped = currentUserId ? isSameSenderGroup(message, messages[index - 1] || undefined, messages[index + 1] || undefined, currentUserId) : false;
            const isFirstInGroup = !grouped || !messages[index - 1] || messages[index - 1].sender_id !== message.sender_id || new Date(messages[index - 1]?.created_at || '').getTime() - new Date(message.created_at || '').getTime() > 5 * 60 * 1000;
            const isLastInGroup = !grouped || !messages[index + 1] || messages[index + 1].sender_id !== message.sender_id || new Date(messages[index + 1]?.created_at || '').getTime() - new Date(message.created_at || '').getTime() > 5 * 60 * 1000;
            void isLastInGroup;

            return (
              <React.Fragment key={message.id}>
                {showDateSeparator && (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', my: 2 }}>
                    <Divider sx={{ flex: 1 }} />
                    <Chip
                       label={getDateLabel(message.created_at, settings?.dateFormat)}
                      size="small"
                      sx={{
                        mx: 2,
                        height: 28,
                        bgcolor: 'background.paper',
                        border: '1px solid',
                        borderColor: 'divider',
                        fontSize: '0.75rem',
                        fontWeight: 500,
                        color: 'text.secondary',
                      }}
                    />
                    <Divider sx={{ flex: 1 }} />
                  </Box>
                )}
                <ListItem
                  onContextMenu={(e) => handleContextMenu(e, message)}
                  sx={{
                    justifyContent: isRTL ? (isMine ? 'flex-start' : 'flex-end') : (isMine ? 'flex-end' : 'flex-start'),
                    px: 0,
                    py: isFirstInGroup ? 1 : 0.25,
                  }}
                >
                  <Box sx={{ maxWidth: { xs: '85%', sm: '70%' }, display: 'flex', flexDirection: isRTL ? (isMine ? 'row' : 'row-reverse') : (isMine ? 'row-reverse' : 'row'), alignItems: 'flex-end', gap: 1 }}>
                    {!isMine && conversation?.type === 'group' && (
                      <Box
                        onClick={(e) => {
                          e.stopPropagation();
                          if (sender?.id) navigate(`/users/${sender.id}`);
                        }}
                        sx={{ display: 'inline-flex', cursor: 'pointer' }}
                      >
                        <Avatar
                           src={normalizeAvatarUrl(sender?.avatar_url || sender?.avatar, sender?.id)}
                          sx={{
                            width: 32,
                            height: 32,
                            bgcolor: 'primary.light',
                            color: 'primary.dark',
                            flexShrink: 0,
                            visibility: isFirstInGroup ? 'visible' : 'hidden',
                          }}
                        >
                          {getInitials(sanitizeName(sender, t('messaging_unknown_sender')))}
                        </Avatar>
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: isRTL ? (isMine ? 'flex-start' : 'flex-end') : (isMine ? 'flex-end' : 'flex-start'), maxWidth: '100%' }}>
                      {!isMine && conversation?.type === 'group' && isFirstInGroup && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ mb: 0.3, mx: 1.5, fontWeight: 600, fontSize: '0.75rem', textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (sender?.id) navigate(`/users/${sender.id}`);
                          }}
                        >
                          {sanitizeName(sender, t('messaging_unknown_sender'))}
                        </Typography>
                      )}
                      <Paper
                        elevation={0}
                        onContextMenu={(e) => handleContextMenu(e, message)}
                        sx={{
                          px: 2,
                          py: 1,
                          borderRadius: 2,
                          bgcolor: isMine ? 'primary.main' : 'background.paper',
                          color: isMine ? 'white' : 'text.primary',
                          borderTopLeftRadius: isRTL ? (isMine ? 1 : (!isMine && isFirstInGroup ? 1 : 2)) : (!isMine && isFirstInGroup ? 1 : 2),
                          borderTopRightRadius: isRTL ? (isMine ? 2 : 1) : (isMine ? 1 : 2),
                          border: isMine ? 'none' : '1px solid',
                          borderColor: 'divider',
                          boxShadow: isMine ? '0 1px 2px rgba(0,0,0,0.1)' : '0 1px 2px rgba(0,0,0,0.04)',
                          transition: 'transform 0.1s ease',
                          '&:hover': {
                            transform: 'scale(1.01)',
                          },
                          cursor: 'context-menu',
                        }}
                      >
                        {message.reply_to_id && (
                          <Typography
                            variant="caption"
                            sx={{
                              display: 'block',
                              opacity: 0.75,
                              mb: 0.5,
                              borderLeft: 2,
                              borderColor: 'rgba(255,255,255,0.4)',
                              pl: 1,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {t('messaging_replying_to') || 'Replying to message'}
                          </Typography>
                        )}
                        <Typography variant="body1" sx={{ fontSize: '0.9375rem', lineHeight: 1.5, wordBreak: 'break-word' }}>
                          {message.content}
                        </Typography>
                        {message.metadata?.shareType === 'post_share' && message.metadata?.sharedPostId && (
                          <Card
                            sx={{
                              mt: 1,
                              borderRadius: 1.5,
                              overflow: 'hidden',
                              bgcolor: isMine ? 'rgba(255,255,255,0.08)' : 'background.paper',
                              border: isMine ? 'none' : '1px solid',
                              borderColor: 'divider',
                              cursor: 'pointer',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                              '&:hover': {
                                transform: 'translateY(-1px)',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                              },
                              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                            }}
                            onClick={() => {
                              if (message.metadata?.sharedPostId) {
                                navigate(`/posts/${message.metadata.sharedPostId}`);
                              }
                            }}
                          >
                            {message.metadata?.sharedPostCoverUrl ? (
                              isVideoUrl(message.metadata.sharedPostCoverUrl) ? (
                                <Box sx={{ position: 'relative', width: '100%', height: 160, bgcolor: 'black' }}>
                                  <video
                                    src={message.metadata.sharedPostCoverUrl}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    muted
                                    playsInline
                                    preload="metadata"
                                  />
                                  <Box
                                    sx={{
                                      position: 'absolute',
                                      inset: 0,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      bgcolor: 'rgba(0,0,0,0.3)',
                                    }}
                                  >
                                    <PlayArrow sx={{ color: 'white', fontSize: 40, ml: 0.5 }} />
                                  </Box>
                                </Box>
                              ) : (
                                <Box
                                  component="img"
                                  src={message.metadata.sharedPostCoverUrl}
                                  alt="Shared post cover"
                                  sx={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }}
                                />
                              )
                            ) : null}
                            <Box sx={{ p: 1.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3, color: isMine ? 'white' : 'text.primary' }}>
                                {message.metadata?.sharedPostAuthorName || t('post_card_unknown')}
                              </Typography>
                              <Typography
                                variant="caption"
                                sx={{
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  color: isMine ? 'rgba(255,255,255,0.8)' : 'text.secondary',
                                  lineHeight: 1.35,
                                }}
                              >
                                {message.metadata?.sharedPostSnippet || ''}
                              </Typography>
                            </Box>
                          </Card>
                        )}
                        {message.attachments?.length ? (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
                            {message.attachments.map((attachment, idx) => (
                              <Card
                                key={idx}
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 1,
                                  p: 1,
                                  bgcolor: isMine ? 'rgba(255,255,255,0.1)' : 'action.hover',
                                  color: isMine ? 'inherit' : 'text.primary',
                                }}
                              >
                                {attachment.file_type === 'image' && attachment.url ? (
                                  <Box
                                    component="img"
                                    src={attachment.url}
                                    sx={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 1 }}
                                  />
                                ) : (
                                  <AttachFileIcon fontSize="small" sx={{ color: isMine ? 'inherit' : 'text.secondary' }} />
                                )}
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      display: 'block',
                                    }}
                                  >
                                    {attachment.filename}
                                  </Typography>
                                </Box>
                                {attachment.url && (
                                  <Tooltip title={t('view_attachment')}>
                                    <IconButton size="small" onClick={() => handleViewAttachment(attachment)}>
                                      <VisibilityRoundedIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                                {attachment.url && (
                                  <Tooltip title={t('download_attachment')}>
                                    <IconButton size="small" onClick={() => handleDownloadAttachment(attachment)}>
                                      <DownloadIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                )}
                              </Card>
                            ))}
                          </Box>
                        ) : null}
                      </Paper>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.3, mx: 1.5 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          {formatTime(message.created_at)}
                        </Typography>
                        {isMine && (
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            {isMessageRead(message) ? (
                              <DoneAllIcon sx={{ fontSize: 14, color: 'primary.main' }} />
                            ) : (
                              <CheckIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                            )}
                          </Box>
                        )}
                        {message.edited_at && (
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
                            {t('messaging_edited')}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  </Box>
                </ListItem>
              </React.Fragment>
            );
          })}
        </List>
        {messages.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
            <Box sx={{ fontSize: 48, mb: 1, opacity: 0.5 }}>👋</Box>
            <Typography variant="body2" color="text.secondary">
              {t('messaging_no_messages')}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t('messaging_start_typing')}
            </Typography>
          </Box>
        )}
      </Box>

      {typingUserIds.length > 0 && (
        <Fade in={typingUserIds.length > 0}>
          <Box sx={{ px: 2, py: 1, bgcolor: 'background.paper', borderTop: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', animation: 'pulse 1.5s ease-in-out infinite' }} />
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', animation: 'pulse 1.5s ease-in-out 0.2s infinite' }} />
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', animation: 'pulse 1.5s ease-in-out 0.4s infinite' }} />
              </Box>
              <Typography variant="caption" color="text.secondary">
                {getTypingText()}
              </Typography>
            </Box>
          </Box>
        </Fade>
      )}

      <Box
        sx={{
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
          p: 2,
        }}
      >
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
          <IconButton size="small" sx={{ color: 'text.secondary', mb: 0.5 }} onClick={handleAttachClick}>
            <AttachFileIcon fontSize="small" />
          </IconButton>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            onChange={handleFileChange}
            accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
          />
          {replyingTo && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 1,
                borderRadius: 1,
                bgcolor: 'action.hover',
                borderLeft: 3,
                borderColor: 'primary.main',
                mb: 1,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {t('messaging_replying_to') || 'Replying to message'}
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {replyingTo.content}
                </Typography>
              </Box>
              <IconButton size="small" onClick={() => setReplyingTo(null)}>
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
          )}
          {attachments.length > 0 && (
            <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap' }}>
              {attachments.map((attachment, index) => (
                <Card key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, bgcolor: 'action.hover' }}>
                  {attachment.file_type === 'image' && attachment.url ? (
                    <Box component="img" src={attachment.url} sx={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 1 }} />
                  ) : (
                    <AttachFileIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  )}
                  <Box sx={{ flex: 1, minWidth: 0, maxWidth: 120 }}>
                    <Typography variant="caption" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                      {attachment.filename}
                    </Typography>
                  </Box>
                  {attachment.url && (
                     <Tooltip title={t('view_attachment')}>
                      <IconButton size="small" onClick={() => handleViewAttachment(attachment)}>
                        <VisibilityRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {attachment.url && (
                     <Tooltip title={t('download_attachment')}>
                      <IconButton size="small" onClick={() => handleDownloadAttachment(attachment)}>
                        <DownloadIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <IconButton size="small" onClick={() => removeAttachment(index)}>
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                </Card>
              ))}
            </Box>
          )}
          {uploading && (
            <Box sx={{ width: '100%', mb: 1 }}>
              <LinearProgress />
              <Typography variant="caption" color="text.secondary">
                {selectedFile ? `Uploading ${selectedFile.name}...` : 'Uploading...'}
              </Typography>
            </Box>
          )}
          {uploadError && (
            <Alert severity="error" sx={{ mb: 1 }} onClose={() => setUploadError(null)}>
              {uploadError}
            </Alert>
          )}
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline
            maxRows={4}
            value={newMessage}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            placeholder={t('messaging_type_message')}
            variant="outlined"
            size="small"
            disabled={sending}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 3,
                bgcolor: 'background.default',
                '&:hover fieldset': {
                  borderColor: 'primary.main',
                },
                '&.Mui-focused fieldset': {
                  borderColor: 'primary.main',
                },
              },
            }}
          />
          <IconButton
            size="small"
            sx={{ color: 'text.secondary', mb: 0.5 }}
            onClick={handleEmojiClick}
          >
            <InsertEmoticonIcon fontSize="small" />
          </IconButton>
          {emojiAnchor && (
            <Popover
              open={Boolean(emojiAnchor)}
              anchorEl={emojiAnchor}
              onClose={handleEmojiClose}
              anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
              transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
              <Box sx={{ p: 1, maxWidth: 320, maxHeight: 300, overflow: 'auto' }}>
                <Grid container>
                  {['😀', '😂', '😍', '🤔', '👍', '👎', '🎉', '🔥', '❤️', '👏', '🙏', '💯', '✅', '❌', '⭐', '🚀', '💪', '🙌', '🤝', '😊', '😎', '🤗', '🤩', '😇', '🤓', '😋', '🤤', '😴', '😪', '😷'].map((emoji) => (
                    <Grid item key={emoji}>
                      <IconButton
                        size="small"
                        onClick={() => insertEmoji(emoji)}
                        sx={{ fontSize: 20, width: 36, height: 36 }}
                      >
                        {emoji}
                      </IconButton>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            </Popover>
          )}
          {mentionAnchor && getMentionParticipants().length > 0 && (() => {
            const rect = mentionAnchor.getBoundingClientRect();
            const participants = getMentionParticipants();
            const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
            const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
            const spaceBelow = Math.max(0, viewportHeight - rect.bottom - 8);
            const spaceAbove = Math.max(0, rect.top - 8);
            const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
            const maxH = Math.min(240, Math.max(120, openUpward ? spaceAbove : spaceBelow));
            const top = openUpward ? Math.max(8, rect.top - maxH - 4) : rect.bottom + 4;
            const width = Math.min(rect.width, Math.max(0, viewportWidth - 16));
            const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - width - 8));
            return ReactDOM.createPortal(
              <Card
                sx={{
                  position: 'fixed',
                  top,
                  left,
                  width,
                  maxHeight: maxH,
                  zIndex: 1500,
                  overflow: 'auto',
                  boxShadow: 3,
                }}
              >
                <List dense disablePadding>
                  {participants.map((user, idx) => (
                    <ListItem
                      button
                      key={user.id}
                      selected={idx === mentionIndex}
                      onMouseEnter={() => setMentionIndex(idx)}
                      onClick={() => handleMentionSelect(user)}
                      sx={{
                        bgcolor: idx === mentionIndex ? 'action.selected' : 'transparent',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light' }}>
                          {(getUserDisplayName(user, '?'))[0]?.toUpperCase()}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={getUserDisplayName(user, '')}
                        secondary={user.email}
                        primaryTypographyProps={{ noWrap: true }}
                        secondaryTypographyProps={{ noWrap: true }}
                      />
                    </ListItem>
                  ))}
                </List>
              </Card>,
              document.body
            );
          })()}
          <IconButton
            onClick={handleSendMessage}
            disabled={(!newMessage.trim() && attachments.length === 0) || sending}
            color="primary"
            sx={{
              bgcolor: 'primary.main',
              color: 'white',
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'action.disabledBackground', color: 'action.disabled' },
              width: 44,
              height: 44,
              mb: 0.5,
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              '&:hover:not(.Mui-disabled)': {
                boxShadow: '0 4px 8px rgba(0,0,0,0.15)',
                transform: 'translateY(-1px)',
              },
              transition: 'all 0.2s ease',
            }}
          >
            <SendIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Menu
        open={Boolean(contextMenu)}
        onClose={handleCloseContextMenu}
        anchorEl={contextMenu?.anchor}
        anchorOrigin={{ vertical: 'center', horizontal: 'center' }}
        transformOrigin={{ vertical: 'center', horizontal: 'center' }}
      >
        <MenuItem onClick={() => contextMenu && handleCopyMessage(contextMenu.message)}>
          <ContentCopyIcon sx={{ mr: 1, fontSize: 20 }} />
          {t('messaging_copy')}
        </MenuItem>
        <MenuItem onClick={() => contextMenu && handleReplyMessage(contextMenu.message)}>
          <ReplyIcon sx={{ mr: 1, fontSize: 20 }} />
          {t('messaging_reply')}
        </MenuItem>
        {contextMenu && isMessageMine(contextMenu.message) && (
          <MenuItem onClick={() => contextMenu && handleDeleteMessage(contextMenu.message)} sx={{ color: 'error.main' }}>
            <DeleteOutlineIcon sx={{ mr: 1, fontSize: 20 }} />
            {t('messaging_delete')}
          </MenuItem>
        )}
      </Menu>

      <Dialog open={Boolean(previewAttachment)} onClose={() => setPreviewAttachment(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>
          {previewAttachment?.filename || t('preview_title')}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, mt: 1 }}>
            {previewAttachment?.file_type === 'image' && previewAttachment.url ? (
              <Box component="img" src={previewAttachment.url} sx={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 1 }} />
            ) : previewAttachment?.file_type === 'video' && previewAttachment.url ? (
              <Box component="video" src={previewAttachment.url} controls sx={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 1 }} />
            ) : previewAttachment?.file_type === 'document' && previewAttachment.url ? (
              <Box sx={{ width: '100%', height: '70vh' }}>
                <Box
                  component="iframe"
                  src={previewAttachment.url}
                   title={previewAttachment?.filename || t('document_preview')}
                  sx={{ width: '100%', height: '100%', border: 'none', borderRadius: 1 }}
                />
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Typography variant="body2" color="text.secondary">
                  {t('preview_not_available')}
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewAttachment(null)}>{t('close_button')}</Button>
          {previewAttachment?.url && (
            <Button
              variant="contained"
              onClick={() => {
                handleDownloadAttachment(previewAttachment);
              }}
            >
              {t('download_attachment')}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={participantsDialogOpen} onClose={() => setParticipantsDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 600 }}>
          {t('messaging_participants') || 'Participants'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
            {(conversation?.participants || []).map((participantId: string) => {
              const user = userMap.get(participantId);
              const isCurrentUser = participantId === currentUserId;
              return (
                <Card
                  key={participantId}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1.5,
                    bgcolor: 'background.default',
                  }}
                >
                  <Avatar src={normalizeAvatarUrl(user?.avatar_url || user?.avatar, user?.id)} sx={{ bgcolor: 'primary.light', width: 40, height: 40 }}>
                    {getInitials(sanitizeName(user, '?'))}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {sanitizeName(user, participantId)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {isCurrentUser ? t('messaging_you') || 'You' : (user?.email || participantId)}
                    </Typography>
                  </Box>
                  {user?.status && user?.privacy?.showOnlineStatus !== false && (
                    <Chip
                      size="small"
                      label={user.status}
                      sx={{
                        bgcolor: user.status === 'online' ? 'success.light' : 'action.disabledBackground',
                        color: user.status === 'online' ? 'success.dark' : 'text.secondary',
                        fontSize: '0.7rem',
                        height: 24,
                      }}
                    />
                  )}
                </Card>
              );
            })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setParticipantsDialogOpen(false)}>
            {t('close') || 'CloseRounded'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
