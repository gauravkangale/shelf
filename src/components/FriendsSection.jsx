import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Search, Send, ArrowLeft, BookOpen, Trash2, MessageSquare, Image, X, MoreVertical, BookUser, MessageCircle, ExternalLink, Download, UserMinus, LockKeyhole, LockKeyholeOpen, ArrowUpRight } from 'lucide-react';
import Avatar from './Avatar';
import './DirectConversations.css';
import { useIsMobile } from '../hooks/useIsMobile';
import { useAlert } from '../context/useAlert';

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatTime(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diff < 604800000) return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function useDebounce(value, delay) {
  const [dv, setDv] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDv(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return dv;
}

// Fetch with timeout
async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

// Compress image before sending to avoid payload limits and speed up transfers
function compressImage(base64Str, maxWidth = 1000, maxHeight = 1000) {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.src = base64Str;
    img.onload = () => {
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => resolve(base64Str);
  });
}

// Format text to make links clickable
function formatMessageText(text, isSelectMode) {
  if (!text) return '';
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, index) => {
    if (part.startsWith('http://') || part.startsWith('https://')) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: 'inherit',
            textDecoration: 'underline',
            wordBreak: 'break-all',
            fontWeight: '600'
          }}
          onClick={e => {
            if (isSelectMode) {
              e.preventDefault();
            } else {
              e.stopPropagation();
            }
          }}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

function hasEmbed(text) {
  if (!text) return false;
  const imageRegex = /\.(jpeg|jpg|gif|png|webp)($|\?)/i;
  const pinterestRegex = /pinterest\.com\/pin\/(\d+)/i;
  return imageRegex.test(text) || pinterestRegex.test(text);
}

function renderParsedEmbedsOnly(text, isSelectMode, setActiveImageUrl) {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  const imageRegex = /\.(jpeg|jpg|gif|png|webp)($|\?)/i;
  const pinterestRegex = /pinterest\.com\/pin\/(\d+)/i;

  let embeds = [];

  parts.forEach((part, index) => {
    if (part.startsWith('http://') || part.startsWith('https://')) {
      // Check for image embed
      if (imageRegex.test(part)) {
        embeds.push(
          <div key={`img-${index}`} style={{ marginTop: index > 0 ? '6px' : '0' }}>
            <img
              src={part}
              alt="Shared media"
              style={{
                maxWidth: '100%',
                maxHeight: '260px',
                borderRadius: '12px',
                display: 'block',
                cursor: isSelectMode ? 'pointer' : 'zoom-in'
              }}
              onClick={e => {
                if (isSelectMode) return;
                e.stopPropagation();
                if (setActiveImageUrl) {
                  setActiveImageUrl(part);
                } else {
                  window.open(part, '_blank');
                }
              }}
            />
          </div>
        );
      }

      // Check for Pinterest embed
      const pinMatch = part.match(pinterestRegex);
      if (pinMatch && pinMatch[1]) {
        const pinId = pinMatch[1];
        embeds.push(
          <div key={`pin-${index}`} style={{ marginTop: index > 0 ? '6px' : '0' }}>
            <iframe
              src={`https://assets.pinterest.com/ext/embed.html?id=${pinId}`}
              height="280"
              width="240"
              frameBorder="0"
              scrolling="no"
              style={{
                border: 'none',
                borderRadius: '12px',
                display: 'block',
                background: 'transparent',
                boxShadow: 'none'
              }}
            />
          </div>
        );
      }
    }
  });

  return embeds.length > 0 ? <div>{embeds}</div> : null;
}




// ─── Chat Conversation View ───────────────────────────────────────────────────
function ChatView({ friend, currentUser, token, onBack }) {
  const { cAlert, cConfirm } = useAlert();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  // Extract true user ID from token to perfectly identify own messages
  const tokenUserId = React.useMemo(() => {
    try {
      if (!token) return currentUser?.id;
      return JSON.parse(atob(token.split('.')[1])).sub || currentUser?.id;
    } catch {
      return currentUser?.id;
    }
  }, [token, currentUser]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [activeImageUrl, setActiveImageUrl] = useState(null);

  // Clear drafting state when switching users or friends
  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
    setImagePreview(null);
    setInput('');
    setError(null);
    setActiveImageUrl(null);
  }, [currentUser?.id, friend?.id]);

  // Message selection states
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState([]);
  const [showMenu, setShowMenu] = useState(false);

  const endRef = useRef(null);
  const chatContainerRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const pollRef = useRef(null);
  const menuRef = useRef(null);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const fetchMessages = useCallback(async (isInitial = false) => {
    if (!token || !friend?.id) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/chat/${friend.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      }, 10000);

      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
        setError(null);
      } else {
        const errData = await res.json().catch(() => ({}));
        if (isInitial) setError(errData.error || 'Could not load messages.');
      }
    } catch (e) {
      if (e.name === 'AbortError') {
        if (isInitial) setError('Request timed out. Check your connection.');
      } else if (isInitial) {
        setError('Network error. Please try again.');
      }
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [token, friend?.id]);

  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);
    setMessages([]);
    setImagePreview(null);
    setIsSelectMode(false);
    setSelectedMsgIds([]);
    fetchMessages(true);

    pollRef.current = setInterval(() => fetchMessages(false), 4000);
    return () => clearInterval(pollRef.current);
  }, [fetchMessages]);

  // Scroll to bottom on initial load of friend chat
  useEffect(() => {
    if (friend?.id) {
      const scroll = () => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
      };
      scroll();
      const t1 = setTimeout(scroll, 100);
      const t2 = setTimeout(scroll, 500);
      const t3 = setTimeout(scroll, 1200);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [friend?.id]);

  // Scroll to bottom when new messages are added, but only if user was already at bottom or sent it
  const prevMessagesLengthRef = useRef(0);
  useEffect(() => {
    if (!friend?.id || messages.length === 0) {
      prevMessagesLengthRef.current = 0;
      return;
    }

    const prevLength = prevMessagesLengthRef.current;
    prevMessagesLengthRef.current = messages.length;

    if (prevLength > 0 && messages.length > prevLength) {
      const container = chatContainerRef.current;
      if (container) {
        const lastMsg = messages[messages.length - 1];
        const isSelf = String(lastMsg.senderId) === String(tokenUserId);

        // If the user is already near the bottom (within 120px) or they sent the message, scroll to bottom
        const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 120;
        if (isSelf || isNearBottom) {
          container.scrollTo({
            top: container.scrollHeight,
            behavior: 'smooth'
          });
        }
      }
    }
  }, [messages, friend?.id, tokenUserId]);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [friend?.id]);

  // Handle clicking outside 3-dot dropdown to close it
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (showMenu && menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showMenu]);

  // Message context menu trigger hook
  const [activeMsgMenuId, setActiveMsgMenuId] = useState(null);

  useEffect(() => {
    const closeMsgMenu = () => setActiveMsgMenuId(null);
    document.addEventListener('click', closeMsgMenu);
    return () => document.removeEventListener('click', closeMsgMenu);
  }, []);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      cAlert('Invalid File', 'Please select an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        // Compress image client side down to safe dimensions and size
        const compressed = await compressImage(reader.result);
        setImagePreview(compressed);
      } catch (err) {
        console.error('Image compression failed, using original:', err);
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    const image = imagePreview;

    if ((!text && !image) || sending || !token) return;

    setInput('');
    setImagePreview(null);
    setSending(true);

    // Optimistic update
    const tempId = `opt-${Date.now()}`;
    const optimistic = {
      id: tempId,
      senderId: tokenUserId,
      text,
      imageUrl: image,
      createdAt: new Date().toISOString(),
      optimistic: true
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const res = await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ receiverId: friend.id, messageText: text, imageUrl: image })
      }, 15000);

      if (res.ok) {
        const data = await res.json();
        setMessages(prev => prev.map(m => m.id === tempId ? (data.message || { ...m, optimistic: false }) : m));
        setError(null);
      } else {
        setMessages(prev => prev.filter(m => m.id !== tempId));
        const errData = await res.json().catch(() => ({}));
        setError(errData.error || 'Failed to send.');
        setTimeout(() => setError(null), 4000);
      }
    } catch {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setError('Send failed. Check your connection.');
      setTimeout(() => setError(null), 4000);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msgId) => {
    const confirmed = await cConfirm('Delete Message', 'Delete this message?');
    if (!confirmed) return;
    setMessages(prev => prev.filter(m => m.id !== msgId));
    try {
      await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/chat/message/${msgId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
  // eslint-disable-next-line no-empty
    } catch { }
  };

  const handleDeleteSelected = async () => {
    if (selectedMsgIds.length === 0) return;
    const confirmed = await cConfirm('Delete Selected', `Delete the ${selectedMsgIds.length} selected message(s)?`);
    if (!confirmed) return;

    setMessages(prev => prev.filter(m => !selectedMsgIds.includes(m.id)));
    const ids = [...selectedMsgIds];
    setSelectedMsgIds([]);
    setIsSelectMode(false);

    try {
      await Promise.all(ids.map(id =>
        fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/chat/message/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }, 8000)
      ));
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearChat = async () => {
    const confirmed = await cConfirm('Clear Chat', 'Clear all messages in this conversation? This cannot be undone.');
    if (!confirmed) return;
    setMessages([]);
    setShowMenu(false);
    try {
      const ids = messages.map(m => m.id);
      await Promise.all(ids.map(id =>
        fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/chat/message/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }, 8000)
      ));
    } catch (e) {
      console.error(e);
    }
  };

  const friendName = friend?.name || friend?.username || 'Reader';
  const currentBook = friend?.currentBook;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'var(--option-bg, #f7f3e9)',
      position: 'relative'
    }}>
      {/* Chat Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 24px',
        borderBottom: '1px solid var(--border-color)',
        background: 'var(--surface-bg)',
        flexShrink: 0,
        boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
        zIndex: 10,
        position: 'relative'
      }}>
        {isSelectMode ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <span style={{ fontSize: '14px', fontWeight: '800', color: 'var(--ink)' }}>
              Selected {selectedMsgIds.length} {selectedMsgIds.length === 1 ? 'message' : 'messages'}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleDeleteSelected}
                disabled={selectedMsgIds.length === 0}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  padding: '8px 16px', background: selectedMsgIds.length > 0 ? 'var(--danger-color, #d94a43)' : 'rgba(0,0,0,0.06)',
                  color: selectedMsgIds.length > 0 ? '#fff' : 'var(--text-secondary)', border: 'none', borderRadius: '18px',
                  fontSize: '12px', fontWeight: '700', cursor: selectedMsgIds.length > 0 ? 'pointer' : 'not-allowed',
                  transition: 'all 0.2s'
                }}
              >
                <Trash2 size={13} /> Delete
              </button>
              <button
                onClick={() => {
                  setIsSelectMode(false);
                  setSelectedMsgIds([]);
                }}
                style={{
                  padding: '8px 16px', background: 'transparent',
                  border: '1.5px solid var(--border-color)', borderRadius: '18px',
                  fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
              {/* Back button for mobile view */}
              <button
                className="chat-back-btn"
                onClick={onBack}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
                  borderRadius: '50%', color: 'var(--ink)', display: 'none',
                  alignItems: 'center', transition: 'background 0.2s', marginRight: '4px'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.06)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
              >
                <ArrowLeft size={20} />
              </button>

              <Avatar user={friend} size={42} />

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: '800', fontSize: '15px', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {friendName}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--brass)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>@{friend.username}</span>
                  {currentBook && (
                    <>
                      <span style={{ opacity: 0.5 }}>·</span>
                      <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <BookOpen size={10} style={{ color: 'var(--brass)' }} />
                        Reading <strong>{currentBook.title}</strong>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* 3-dot dropdown menu trigger */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowMenu(v => !v)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: '8px',
                  borderRadius: '50%', color: 'var(--ink)', display: 'flex',
                  alignItems: 'center', transition: 'background 0.2s'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
                title="Options"
              >
                <MoreVertical size={20} />
              </button>

              {showMenu && (
                <div
                  ref={menuRef}
                  style={{
                    position: 'absolute', right: '0', top: '40px',
                    background: 'var(--surface-bg)', border: '1px solid var(--border-color)',
                    borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
                    padding: '6px 0', zIndex: 100, minWidth: '150px'
                  }}
                >
                  <button
                    onClick={() => {
                      setIsSelectMode(true);
                      setShowMenu(false);
                    }}
                    style={{
                      display: 'block', width: '100%', padding: '10px 16px',
                      background: 'none', border: 'none', textAlign: 'left',
                      fontSize: '13px', cursor: 'pointer', color: 'var(--ink)',
                      fontFamily: 'var(--font-sans)', transition: 'background 0.15s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    Select Messages
                  </button>
                  <button
                    onClick={handleClearChat}
                    style={{
                      display: 'block', width: '100%', padding: '10px 16px',
                      background: 'none', border: 'none', textAlign: 'left',
                      fontSize: '13px', cursor: 'pointer', color: 'var(--danger-color, #d94a43)',
                      fontFamily: 'var(--font-sans)', transition: 'background 0.15s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(217,74,67,0.05)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    Clear Chat
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Messages Area */}
      <div
        ref={chatContainerRef}
        className="shelf-chat-paper"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          scrollBehavior: 'smooth',
          position: 'relative'
        }}
      >
        {loading && (
          <div style={{ margin: 'auto', textAlign: 'center' }}>
            <div style={{
              width: '32px', height: '32px', border: '3px solid rgba(0,0,0,0.08)',
              borderTopColor: 'var(--accent-color)', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite', margin: '0 auto 10px'
            }} />
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Loading messages...</div>
          </div>
        )}

        {!loading && error && (
          <div style={{
            margin: 'auto', textAlign: 'center', padding: '24px 28px',
            background: '#fff0f0', border: '1px solid #f5c6c6',
            borderRadius: '20px', maxWidth: '340px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)'
          }}>
            <div style={{ fontSize: '28px', marginBottom: '10px' }}>⚠️</div>
            <div style={{ fontSize: '13px', color: '#c0392b', fontWeight: '600', marginBottom: '12px' }}>{error}</div>
            <button
              onClick={() => { setError(null); setLoading(true); fetchMessages(true); }}
              style={{
                padding: '9px 20px', borderRadius: '20px', border: 'none',
                background: 'var(--accent-color, #b33533)', color: '#fff',
                fontSize: '13px', fontWeight: '700', cursor: 'pointer'
              }}
            >Try again</button>
          </div>
        )}

        {!loading && !error && messages.length === 0 && (
          <div style={{
            margin: 'auto', textAlign: 'center', color: 'var(--text-secondary)',
            fontSize: '13px', fontStyle: 'italic', maxWidth: '260px', lineHeight: 1.6
          }}>
            <div style={{ fontSize: '32px', marginBottom: '10px' }}><MessageCircle /></div>
            <div style={{ fontWeight: '700', color: 'var(--ink)', fontSize: '14px', marginBottom: '4px' }}>No messages yet</div>
            Start the conversation by sending a message or sharing an image!
          </div>
        )}

        {messages.map((m, i) => {
          const isSelf = m.senderId === tokenUserId;
          const showTime = i === 0 ||
            new Date(m.createdAt) - new Date(messages[i - 1]?.createdAt) > 30 * 60 * 1000;
          const isSelected = selectedMsgIds.includes(m.id);
          const isMenuOpen = activeMsgMenuId === m.id;

          return (
            <React.Fragment key={m.id}>
              {showTime && (
                <div style={{
                  textAlign: 'center', fontSize: '11px', color: 'var(--brass)',
                  margin: '16px 0 8px', fontWeight: '700', letterSpacing: '0.05em'
                }}>
                  <span className="shelf-chat-date">{new Date(m.createdAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>
                </div>
              )}
              <div style={{
                display: 'flex',
                flexDirection: isSelf ? 'row-reverse' : 'row',
                alignItems: 'flex-start',
                gap: '12px',
                opacity: m.optimistic ? 0.65 : 1,
                transition: 'opacity 0.3s',
                position: 'relative'
              }}>
                {isSelectMode && (
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    alignSelf: 'center', [isSelf ? 'marginLeft' : 'marginRight']: '8px'
                  }}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        setSelectedMsgIds(prev =>
                          prev.includes(m.id) ? prev.filter(id => id !== m.id) : [...prev, m.id]
                        );
                      }}
                      style={{
                        width: '16px', height: '16px', cursor: 'pointer',
                        accentColor: 'var(--accent-color, #b33533)'
                      }}
                    />
                  </div>
                )}

                {!isSelf && <div style={{ marginTop: '2px' }}><Avatar user={friend} size={36} /></div>}

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: isSelf ? 'flex-end' : 'flex-start', maxWidth: '65%' }}>
                  <div style={{ maxWidth: '100%', position: 'relative', display: 'flex', flexDirection: 'column', gap: '4px', alignItems: isSelf ? 'flex-end' : 'flex-start' }} className="msg-wrap">

                    {/* Text Bubble */}
                    {m.text && (
                      <div
                        onClick={() => {
                          if (isSelectMode) {
                            setSelectedMsgIds(prev =>
                              prev.includes(m.id) ? prev.filter(id => id !== m.id) : [...prev, m.id]
                            );
                          }
                        }}
                        style={{
                          borderRadius: isSelf ? '22px 22px 6px 22px' : '22px 22px 22px 6px',
                          background: isSelf ? 'color-mix(in srgb,var(--accent-color) 16%,var(--panel-bg))' : 'var(--panel-bg)',
                          color: 'var(--text-primary)',
                          fontSize: '14.5px',
                          fontWeight: '500',
                          lineHeight: 1.5,
                          wordBreak: 'break-word',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                          border: isSelected ? '2px solid var(--accent-color, #b33533)' : '1px solid var(--border-color)',
                          cursor: isSelectMode ? 'pointer' : 'default',
                          padding: '12px 18px',
                          position: 'relative'
                        }}
                      >
                        {formatMessageText(m.text, isSelectMode)}
                      </div>
                    )}

                    {/* Image / Embed Bubble */}
                    {(m.imageUrl || hasEmbed(m.text)) && (
                      <div
                        onClick={() => {
                          if (isSelectMode) {
                            setSelectedMsgIds(prev =>
                              prev.includes(m.id) ? prev.filter(id => id !== m.id) : [...prev, m.id]
                            );
                          }
                        }}
                        style={{
                          borderRadius: '16px',
                          background: (m.text && /pinterest\.com\/pin\/(\d+)/i.test(m.text)) ? 'transparent' : '#fff',
                          border: isSelected 
                            ? '2px solid var(--accent-color, #b33533)' 
                            : ((m.text && /pinterest\.com\/pin\/(\d+)/i.test(m.text)) ? 'none' : '1px solid var(--library-card-border, #c8b99a)'),
                          boxShadow: (m.text && /pinterest\.com\/pin\/(\d+)/i.test(m.text)) ? 'none' : '0 4px 12px rgba(0,0,0,0.05)',
                          padding: (m.text && /pinterest\.com\/pin\/(\d+)/i.test(m.text)) ? '0px' : '8px',
                          maxWidth: '260px',
                          cursor: isSelectMode ? 'pointer' : 'default',
                          position: 'relative',
                          marginTop: m.text ? '4px' : '0'
                        }}
                      >
                        {m.imageUrl && (
                          <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '8px' }}>
                            <a
                              href={m.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ display: 'block', outline: 'none', cursor: isSelectMode ? 'pointer' : 'zoom-in' }}
                              onClick={e => {
                                e.preventDefault();
                                if (!isSelectMode) {
                                  setActiveImageUrl(m.imageUrl);
                                }
                              }}
                            >
                              <img
                                src={m.imageUrl}
                                alt="Shared media"
                                style={{
                                  maxWidth: '100%',
                                  maxHeight: '280px',
                                  width: '100%',
                                  objectFit: 'cover',
                                  display: 'block'
                                }}
                              />
                            </a>
                          </div>
                        )}
                        {m.text && renderParsedEmbedsOnly(m.text, isSelectMode, setActiveImageUrl)}
                      </div>
                    )}

                    {/* Inline Options Menu Trigger next to bubble */}
                    {!isSelectMode && !m.optimistic && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMsgMenuId(isMenuOpen ? null : m.id);
                        }}
                        className="msg-menu-btn"
                        style={{
                          position: 'absolute',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          [isSelf ? 'left' : 'right']: '-32px',
                          background: 'var(--surface-bg)',
                          border: '1.5px solid var(--border-color)',
                          borderRadius: '50%',
                          width: '26px',
                          height: '26px',
                          display: 'none',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: 'var(--brass)',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                          zIndex: 5
                        }}
                      >
                        <MoreVertical size={14} />
                      </button>
                    )}

                    {/* Bubble Options Dropdown Menu */}
                    {isMenuOpen && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '50%',
                          transform: 'translateY(12px)',
                          [isSelf ? 'left' : 'right']: '0px',
                          background: 'var(--surface-bg)',
                          border: '1.5px solid var(--border-color)',
                          borderRadius: '12px',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
                          padding: '6px 0',
                          zIndex: 20,
                          minWidth: '120px'
                        }}
                        onClick={e => e.stopPropagation()}
                      >
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(m.text || '');
                            setActiveMsgMenuId(null);
                          }}
                          style={{
                            display: 'block', width: '100%', padding: '8px 16px',
                            background: 'none', border: 'none', textAlign: 'left',
                            fontSize: '12.5px', cursor: 'pointer', color: 'var(--ink)',
                            fontFamily: 'var(--font-sans)', transition: 'background 0.2s'
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.04)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'none'}
                        >
                          Copy Text
                        </button>
                        <button
                          onClick={() => {
                            handleDelete(m.id);
                            setActiveMsgMenuId(null);
                          }}
                          style={{
                            display: 'block', width: '100%', padding: '8px 16px',
                            background: 'none', border: 'none', textAlign: 'left',
                            fontSize: '12.5px', cursor: 'pointer', color: 'var(--danger-color, #d94a43)',
                            fontFamily: 'var(--font-sans)', transition: 'background 0.2s'
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(217,74,67,0.05)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'none'}
                        >
                          Delete Message
                        </button>
                      </div>
                    )}
                  </div>

                  {/* INLINE TIMESTAMP */}
                  <div style={{ fontSize: '10.5px', color: 'var(--brass)', marginTop: '4px', opacity: 0.8, padding: '0 4px', fontWeight: '600' }}>
                    {formatTime(m.createdAt)}
                  </div>
                </div>

                {isSelf && <div style={{ marginTop: '2px' }}><Avatar user={currentUser} size={36} /></div>}
              </div>
            </React.Fragment>
          );
        })}
        <div ref={endRef} style={{ height: '40px', flexShrink: 0 }} />
      </div>

      {/* Image Preview bar before sending */}
      {imagePreview && (
        <div style={{
          padding: '12px 24px',
          background: 'var(--surface-bg)',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexShrink: 0
        }}>
          <div style={{ position: 'relative', width: '60px', height: '60px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
            <img src={imagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <button
              onClick={() => setImagePreview(null)}
              style={{
                position: 'absolute', top: 2, right: 2,
                background: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%',
                width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', cursor: 'pointer', padding: 0
              }}
            >
              <X size={10} />
            </button>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            Image selected. Type a message or click send.
          </div>
        </div>
      )}

      {/* Send Input Bar */}
      <form onSubmit={handleSend} style={{
        display: 'flex', gap: '8px', padding: '16px 24px 20px',
        background: 'var(--surface-bg)', flexShrink: 0,
        borderTop: '1px solid var(--border-color)',
        alignItems: 'center'
      }}>
        {/* Attachment button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            width: '40px', height: '40px', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--brass)', transition: 'background 0.2s', flexShrink: 0
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.04)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}
          title="Share an image"
        >
          <Image size={18} />
        </button>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/*"
          style={{ display: 'none' }}
        />

        <input
          ref={inputRef}
          type="text"
          placeholder={imagePreview ? "Add a caption..." : `Message ${friendName}...`}
          value={input}
          onChange={e => setInput(e.target.value)}
          style={{
            flex: 1, padding: '11px 18px', borderRadius: '24px',
            border: '1.5px solid var(--border-color)',
            background: 'var(--bg-color)', color: 'var(--ink)',
            fontFamily: 'var(--font-sans)', fontSize: '13.5px',
            outline: 'none', transition: 'border-color 0.2s'
          }}
          onFocus={e => e.target.style.borderColor = 'var(--accent-color)'}
          onBlur={e => e.target.style.borderColor = 'var(--border-color)'}
        />

        <button
          type="submit"
          disabled={(!input.trim() && !imagePreview) || sending}
          style={{
            width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0,
            background: (input.trim() || imagePreview) && !sending ? 'var(--accent-color, #b33533)' : 'rgba(0,0,0,0.08)',
            border: 'none', color: (input.trim() || imagePreview) && !sending ? '#fff' : 'rgba(0,0,0,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: (input.trim() || imagePreview) && !sending ? 'pointer' : 'not-allowed',
            transition: 'all 0.2s',
            boxShadow: (input.trim() || imagePreview) && !sending ? '0 4px 10px rgba(179,53,51,0.2)' : 'none'
          }}
        >
          <Send size={15} />
        </button>
      </form>

      {/* Lightbox Modal for Shared Images */}
      {activeImageUrl && (
        <div
          onClick={() => setActiveImageUrl(null)}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 10000,
            background: "rgba(255,255,255,0.08)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "fadeIn .18s ease",
            cursor: "zoom-out",
          }}
        >
          {/* Floating Toolbar */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              display: "flex",
              alignItems: "center",
              gap: 4,
              padding: "3px 5px",
              background: "rgba(255,255,255,.82)",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              border: "1px solid rgba(255,255,255,.55)",
              borderRadius: 999,
              boxShadow: "0 4px 12px rgba(0,0,0,.08)",
              zIndex: 1,
            }}
          >
            {/* Open */}
            <a
              href={activeImageUrl}
              target="_blank"
              rel="noreferrer"
              title="Open"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 38,
                padding: "0 16px",
                borderRadius: 999,
                textDecoration: "none",
                color: "#444",
                fontSize: 13,
                fontWeight: 500,
                fontFamily: "Outfit,sans-serif",
                transition: "all .18s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,.7)";
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.color = "#111";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.color = "#444";
              }}
            >
              <ExternalLink size={15} />
              <span>Open</span>
            </a>

            <div
              style={{
                width: 1,
                height: 18,
                background: "rgba(0,0,0,.08)",
              }}
            />

            {/* Download */}
            <a
              href={activeImageUrl}
              download="shared_image.jpg"
              title="Download"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 38,
                padding: "0 16px",
                borderRadius: 999,
                textDecoration: "none",
                color: "#444",
                fontSize: 13,
                fontWeight: 500,
                fontFamily: "Outfit,sans-serif",
                transition: "all .18s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,.7)";
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.color = "#111";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.color = "#444";
              }}
            >
              <Download size={15} />
              <span>Download</span>
            </a>

            <div
              style={{
                width: 1,
                height: 18,
                background: "rgba(0,0,0,.08)",
              }}
            />
            {/* Close */}
            <button
              onClick={() => setActiveImageUrl(null)}
              title="Close"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 38,
                padding: "0 16px",
                border: "none",
                background: "transparent",
                borderRadius: 999,
                color: "#E5484D",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
                fontFamily: "Outfit,sans-serif",
                transition: "all .18s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(229,72,77,.08)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <X size={15} />
              <span>Close</span>
            </button>
          </div>

          {/* Image */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "100%",
              maxHeight: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "scaleIn .22s cubic-bezier(.22,1,.36,1)",
              zIndex: 10001,
              border: "3px solid #000000ff",
              borderRadius: "20px",
            }}
          >
            <img
              src={activeImageUrl}
              alt="Preview"
              draggable={false}
              style={{
                maxWidth: "100%",
                maxHeight: "84vh",
                objectFit: "contain",
                borderRadius: 20,
                display: "block",
                userSelect: "none",
                boxShadow:
                  "0 18px 55px rgba(0,0,0,.18), 0 4px 12px rgba(0,0,0,.06)",
                transition: "transform .25s ease",
              }}
            />
          </div>

          <style>{`
      @keyframes fadeIn {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      @keyframes scaleIn {
        from {
          opacity: 0;
          transform: scale(.96);
        }
        to {
          opacity: 1;
          transform: scale(1);
        }
      }
    `}</style>
        </div>
      )}

      <style>{`
      `}</style>
    </div>
  );
}

// ─── Friend Card (list item) ──────────────────────────────────────────────────
function FriendCard({ friend, active, onClick, isFriend, onUnfriend }) {
  const name = friend.name || friend.username || 'Reader';
  const book = friend.currentBook;
  const isUnseen = friend.unreadCount > 0;
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '12px 16px', borderRadius: '14px',
        background: active ? 'rgba(0,0,0,0.04)' : 'var(--surface-bg)',
        border: active ? '1.5px solid var(--accent-color)' : '1.5px solid var(--border-color)',
        cursor: 'pointer', transition: 'all 0.2s',
        boxShadow: active ? '0 4px 12px rgba(0,0,0,0.05)' : '0 2px 6px rgba(0,0,0,0.02)',
        position: 'relative'
      }}
      onMouseEnter={e => {
        setHovered(true);
        if (!active) {
          e.currentTarget.style.borderColor = 'var(--accent-color)';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }
      }}
      onMouseLeave={e => {
        setHovered(false);
        if (!active) {
          e.currentTarget.style.borderColor = 'var(--border-color)';
          e.currentTarget.style.transform = '';
        }
      }}
    >
      <Avatar user={friend} size={42} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontWeight: isUnseen ? '800' : '700',
          fontSize: '13.5px',
          color: 'var(--ink)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          {name}
          {isUnseen && (
            <span style={{
              width: '6px', height: '6px', borderRadius: '50%',
              background: 'var(--accent-color, #b33533)', display: 'inline-block'
            }} />
          )}
        </div>
        <div style={{ fontSize: '11px', color: 'var(--brass)', marginBottom: '2px' }}>
          @{friend.username || 'reader'}
        </div>
        {book ? (
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden' }}>
            <BookOpen size={10} style={{ flexShrink: 0, color: 'var(--brass)' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Reading <strong>{book.title}</strong>
            </span>
          </div>
        ) : (
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
            No active reading
          </div>
        )}
      </div>

      {/* Message action/badge count container */}
      <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
        {isFriend && hovered && (
          <button
            title="Unfriend Reader"
            onClick={(e) => {
              e.stopPropagation();
              onUnfriend(friend.id);
            }}
            style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: 'rgba(211, 47, 47, 0.1)',
              border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.2s',
              zIndex: 10
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(211, 47, 47, 0.2)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(211, 47, 47, 0.1)'; }}
          >
            <UserMinus size={13} style={{ color: '#d32f2f' }} />
          </button>
        )}

        {isUnseen ? (
          <div style={{
            minWidth: '22px', height: '22px', padding: '0 6px', borderRadius: '11px',
            background: 'var(--accent-color, #b33533)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: '10.5px', fontWeight: '800',
            boxShadow: '0 3px 8px rgba(179,53,51,0.3)',
            boxSizing: 'border-box'
          }}>
            {friend.unreadCount}
          </div>
        ) : (
          (!isFriend || !hovered) && (
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: 'var(--accent-light, rgba(179,53,51,0.05))',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <MessageSquare size={13} style={{ color: 'var(--accent-color)' }} />
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ─── Main FriendsSection ─────────────────────────────────────────────────────
  // eslint-disable-next-line no-unused-vars
export default function FriendsSection({ setActiveTab }) {
  const { cAlert, cConfirm } = useAlert();
  const chatSearchRef = useRef(null);
  const chatMotionRef = useRef(null);
  const moveChatGraphic = (event) => {
    const button = chatMotionRef.current;
    if (!button || event.pointerType === "touch") return;
    const bounds = button.getBoundingClientRect();
    const x = Math.max(-11, Math.min(11, (event.clientX - bounds.left - bounds.width / 2) / 30));
    const y = Math.max(-11, Math.min(11, (event.clientY - bounds.top - bounds.height / 2) / 30));
    button.style.setProperty("--chat-x", x + "px");
    button.style.setProperty("--chat-y", y + "px");
    button.style.setProperty("--gaze-x", (x * .38) + "px");
    button.style.setProperty("--gaze-y", (y * .38) + "px");
    button.style.setProperty("--chat-tilt", (x * .57) + "deg");
  };
  const resetChatGraphic = () => {
    chatMotionRef.current?.style.setProperty("--chat-x", "0px");
    chatMotionRef.current?.style.setProperty("--chat-y", "0px");
    chatMotionRef.current?.style.setProperty("--gaze-x", "0px");
    chatMotionRef.current?.style.setProperty("--gaze-y", "0px");
    chatMotionRef.current?.style.setProperty("--chat-tilt", "0deg");
  };

  const [friends, setFriends] = useState([]);
  const [teammates, setTeammates] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  // Recover the one-shot chat handoff before the URL synchronization effects run.
  // Read only in this initializer; storage consumption occurs after mounting.
  const [selectedChat, setSelectedChat] = useState(() => {
    try {
      const pending = JSON.parse(localStorage.getItem('shelf_pending_chat_target') || 'null');
      return pending && (typeof pending.id === 'string' || typeof pending.id === 'number') ? pending : null;
    } catch {
      return null;
    }
  });

  // Independent loading states
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [teammatesLoading, setTeammatesLoading] = useState(true);

  const [token, setToken] = useState(() => localStorage.getItem('shelf_auth_token'));
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('shelf_current_user') || 'null'); } catch { return null; }
  });

  const handleUnfriend = async (friendId) => {
    const confirmed = await cConfirm("Remove Friend", "Are you sure you want to remove this friend?");
    if (!confirmed) return;
    try {
      const res = await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/friends/remove`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ friendId })
      }, 8000);
      if (res.ok) {
        setFriends(prev => prev.filter(f => f.id !== friendId));
        if (selectedChat?.id === friendId) {
          setSelectedChat(null);
        }
      } else {
        const data = await res.json();
        cAlert("Remove Friend Error", data.error || 'Failed to remove friend');
      }
    } catch (err) {
      console.error(err);
      cAlert("Connection Error", 'Failed to connect to the server');
    }
  };

  const debouncedSearch = useDebounce(searchQuery, 350);

  // Sync auth on switches
  useEffect(() => {
    const sync = () => {
      setToken(localStorage.getItem('shelf_auth_token'));
  // eslint-disable-next-line no-empty
      try { setCurrentUser(JSON.parse(localStorage.getItem('shelf_current_user') || 'null')); } catch { }
    };
    window.addEventListener('storage', sync);
    window.addEventListener('user-switched', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('user-switched', sync);
    };
  }, []);

  // URL Hash Sync for Chat View (Back & Forth navigation support)
  useEffect(() => {
    if (selectedChat) {
      window.location.hash = `library/chat/${selectedChat.id}`;
    } else {
      if (window.location.hash.startsWith('#library/chat/')) {
        window.location.hash = 'library';
      }
    }
  }, [selectedChat]);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('library/chat/')) {
        const friendId = hash.split('library/chat/')[1];
        
        // 1. Check if we have active chat user details cached in localStorage
        try {
          const storedUserRaw = localStorage.getItem('shelf_active_chat_user');
          if (storedUserRaw) {
            const storedUser = JSON.parse(storedUserRaw);
            if (String(storedUser.id) === String(friendId)) {
              setSelectedChat(storedUser);
              return;
            }
          }
        } catch (e) {
          console.error(e);
        }

        // 2. Fallback to list lookup
        const found = friends.find(f => String(f.id) === String(friendId)) ||
          teammates.find(t => String(t.id) === String(friendId));
        if (found) {
          setSelectedChat(found);
        }
      } else if (hash === 'library') {
        setSelectedChat(null);
      }
    };

    window.addEventListener('hashchange', handleHash);

    // Auto-open chat on mount or update
    handleHash();

    return () => window.removeEventListener('hashchange', handleHash);
  }, [friends, teammates]);

  // Handle open-direct-chat events from app
  useEffect(() => {
    const handleOpenChat = (e) => {
      if (e.detail?.user) {
        setSelectedChat(e.detail.user);
        localStorage.removeItem('shelf_pending_chat_target');
      }
    };
    localStorage.removeItem('shelf_pending_chat_target');
    window.addEventListener('open-direct-chat', handleOpenChat);
    return () => window.removeEventListener('open-direct-chat', handleOpenChat);
  }, []);

  // Fetch accepted friends
  const fetchFriends = useCallback(async () => {
    if (!token) { setFriends([]); setFriendsLoading(false); return; }
    try {
      const res = await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/friends`, {
        headers: { Authorization: `Bearer ${token}` }
      }, 8000);
      if (res.ok) {
        const d = await res.json();
        setFriends(d.friends || []);
      }
  // eslint-disable-next-line no-empty
    } catch {
    } finally {
      setFriendsLoading(false);
    }
  }, [token]);

  // Fetch cohort teammates
  const fetchTeammates = useCallback(async () => {
    if (!token) { setTeammates([]); setTeammatesLoading(false); return; }
    try {
      const res = await fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/teammates/mutual`, {
        headers: { Authorization: `Bearer ${token}` }
      }, 8000);
      if (res.ok) {
        const d = await res.json();
        setTeammates(d.teammates || []);
      }
  // eslint-disable-next-line no-empty
    } catch {
    } finally {
      setTeammatesLoading(false);
    }
  }, [token]);

  // Load and poll list data
  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
    setFriendsLoading(true);
    setTeammatesLoading(true);
    fetchFriends();
    fetchTeammates();

    // Poll contacts list every 8 seconds to clear read badges rapidly
    const interval = setInterval(() => {
      fetchFriends();
      fetchTeammates();
    }, 8000);
    return () => clearInterval(interval);
  }, [fetchFriends, fetchTeammates]);

  // User search
  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect
    if (debouncedSearch.length < 2) { setSearchResults([]); return; }
    let cancelled = false;
    setSearchLoading(true);
    fetchWithTimeout(`${import.meta.env.VITE_API_BASE_URL}/api/users/search?q=${encodeURIComponent(debouncedSearch)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    }, 8000)
      .then(r => r.ok ? r.json() : { users: [] })
      .then(d => {
        if (!cancelled) {
          setSearchResults((d.users || []).filter(u => u.id !== currentUser?.id));
        }
      })
      .catch(() => { if (!cancelled) setSearchResults([]); })
      .finally(() => { if (!cancelled) setSearchLoading(false); });
    return () => { cancelled = true; };
  }, [debouncedSearch, token, currentUser?.id]);

  // Merge contacts
  const allChattable = useMemo(() => {
    const selfId = currentUser?.id;
    const seen = new Set();
    const merged = [];
    for (const f of friends) {
      if (!seen.has(f.id) && f.id !== selfId) { seen.add(f.id); merged.push(f); }
    }
    for (const t of teammates) {
      if (!seen.has(t.id) && t.id !== selfId) { seen.add(t.id); merged.push(t); }
    }
    return merged;
  }, [friends, teammates, currentUser?.id]);

  const sidebarLoading = friendsLoading || teammatesLoading;
  const isSearchMode = searchQuery.length >= 2;

  const filteredList = useMemo(() => {
    if (isSearchMode) return [];
    return allChattable;
  }, [allChattable, isSearchMode]);

  // Clear unreadCount locally when active chat changes
  const handleSelectChat = (friend) => {
    setSelectedChat(friend);
    // Mark as read in local state immediately so badge clears instantly
    setFriends(prev => prev.map(f => f.id === friend.id ? { ...f, unreadCount: 0 } : f));
    setTeammates(prev => prev.map(t => t.id === friend.id ? { ...t, unreadCount: 0 } : t));
  };

  const isMobile = useIsMobile();

  return (
    <div style={{
      marginLeft: isMobile ? '0' : '80px',
      flex: 1,
      width: isMobile ? '100%' : 'calc(100% - 80px)',
      height: isMobile ? 'calc(100vh - 62px)' : '100vh',
      background: 'var(--bg-color, #f5f4ee)',
      fontFamily: 'var(--font-sans)',
      display: 'flex',
      overflow: 'hidden'
    }} className="split-chat-container">

      {/* LEFT SIDEBAR PANEL (Contacts/List) */}
      <div style={{
        width: isMobile ? '100%' : '328px',
        borderRight: isMobile ? 'none' : '1px solid var(--border-color)',
        background: 'var(--surface-bg)',
        display: selectedChat && isMobile ? 'none' : 'flex',
        flexDirection: 'column',
        height: '100%',
        flexShrink: 0
      }} className={`chat-left-pane ${selectedChat ? 'chat-pane-hidden-mobile' : ''}`}>

        <header className="dc-sidebar-header">
          <div className="dc-section-label">SHELF / MESSAGES</div>
          <h2>Direct Conversations</h2>
          <div className="dc-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={chatSearchRef}
              type="search"
              name="reader-lookup"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Search readers"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search readers..."
            />
          </div>
        </header>

        {/* Contacts List Body */}
        <div className="dc-contacts">
          <div className="dc-list-label">{isSearchMode && token ? "Readers" : "Conversations"}</div>
          {!token ? (
            <a className="dc-signin-tile" href="/login.html">
              <span className="dc-signin-mark" aria-hidden="true">
                <LockKeyhole className="dc-lock-closed" size={20} strokeWidth={1.6} />
                <LockKeyholeOpen className="dc-lock-open" size={20} strokeWidth={1.6} />
              </span>
              <span className="dc-signin-copy">
                <strong>Sign in to Shelf</strong>
                <span>Connect with readers</span>
              </span>
              <ArrowUpRight className="dc-signin-arrow" size={19} strokeWidth={1.6} aria-hidden="true" />
            </a>
          ) : isSearchMode ? (
            // Search Mode Results
            <>
              <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--brass)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 4px 4px' }}>
                Search Results
              </div>
              {searchLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '12px', padding: '0 6px' }}>
                  <div style={{ width: '14px', height: '14px', border: '2px solid rgba(0,0,0,0.1)', borderTopColor: 'var(--accent-color)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  Searching...
                </div>
              ) : searchResults.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic', padding: '0 6px' }}>
                  No readers found matching "{searchQuery}"
                </div>
              ) : (
                searchResults.map(u => (
                  <FriendCard
                    key={u.id}
                    friend={u}
                    active={selectedChat?.id === u.id}
                    onClick={() => handleSelectChat(u)}
                    isFriend={friends.some(f => f.id === u.id)}
                    onUnfriend={handleUnfriend}
                  />
                ))
              )}
            </>
          ) : sidebarLoading && filteredList.length === 0 ? (
            // Loading Mode
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '12px', padding: '0 6px' }}>
              <div style={{ width: '14px', height: '14px', border: '2px solid rgba(0,0,0,0.1)', borderTopColor: 'var(--brass)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              Loading contacts...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="dc-guest-card">
              <div className="dc-guest-icon"><BookUser size={18} strokeWidth={1.7} /></div>
              <h3>No contacts yet</h3>
              <p>Find a reader by name to start a conversation.</p>
            </div>
          ) : (
            // Render all list items
            filteredList.map(u => (
              <FriendCard
                key={u.id}
                friend={u}
                active={selectedChat?.id === u.id}
                onClick={() => handleSelectChat(u)}
                isFriend={friends.some(f => f.id === u.id)}
                onUnfriend={handleUnfriend}
              />
            ))
          )}
        </div>
      </div>

      {/* RIGHT CHAT CONTENT CONVERSATION PANEL */}
      <div style={{
        flex: 1,
        height: '100%',
        display: !selectedChat && isMobile ? 'none' : 'flex',
        flexDirection: 'column'
      }} className={`chat-right-pane ${!selectedChat ? 'chat-pane-hidden-mobile' : ''}`}>
        {selectedChat ? (
          <ChatView
            friend={selectedChat}
            currentUser={currentUser}
            token={token}
            onBack={() => setSelectedChat(null)}
          />
        ) : (
          <div className="dc-empty-pane">
            <div className="dc-empty-content" onPointerMove={moveChatGraphic} onPointerLeave={resetChatGraphic}>
              <button ref={chatMotionRef} type="button" className="dc-chat-orb"
                aria-label={token ? "Find a reader" : "Sign in to Shelf"}
                onClick={() => token ? chatSearchRef.current?.focus() : window.location.assign("/login.html")}>
                <span className="dc-orb-symbol" aria-hidden="true">
                  <svg viewBox="0 0 92 78" width="83" height="71" fill="none">
                    <g className="dc-reply-character">
                      <path d="M64 16c13 0 22 9 22 20 0 6-3 11-7 15l2 9-10-5c-2 1-5 1-7 1-13 0-22-9-22-20s9-20 22-20Z" fill="var(--option-bg)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
                      <g className="dc-reply-eyes" fill="currentColor"><circle cx="60" cy="34" r="2"/><circle cx="69" cy="34" r="2"/></g>
                      <path d="M62 41q4 4 8 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                    </g>
                    <g className="dc-chat-character">
                      <path d="M36 12C18 12 6 24 6 39c0 8 4 15 10 20l-3 11 13-6c3 1 7 2 10 2 18 0 31-12 31-27S54 12 36 12Z" fill="var(--panel-bg)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                      <g className="dc-chat-face">
                        <g className="dc-chat-eyes">
                          <ellipse cx="28" cy="35" rx="5.5" ry="6.5" fill="var(--option-bg)" stroke="currentColor" strokeWidth=".8"/>
                          <ellipse cx="44" cy="35" rx="5.5" ry="6.5" fill="var(--option-bg)" stroke="currentColor" strokeWidth=".8"/>
                          <g className="dc-chat-pupils" fill="currentColor"><circle cx="28" cy="35" r="2.5"/><circle cx="44" cy="35" r="2.5"/></g>
                        </g>
                        <path className="dc-chat-smile" d="M31 47q5 5 10 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                        <path className="dc-chat-happy" d="M30 46q6 11 12 0Z" fill="currentColor"/>
                      </g>
                    </g>
                    <g className="dc-reply-spark" fill="currentColor"><circle cx="75" cy="9" r="1.7"/><circle cx="85" cy="5" r="1.3"/><circle cx="89" cy="14" r="1.2"/></g>
                  </svg>
                </span>
              </button>
              <p className="dc-empty-hint">{token ? "Select a conversation to begin." : "Sign in to start a conversation."}</p>
            </div>
          </div>
        )}
      </div>

      {/* Styled Responsive Rules and Animations */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .chat-image:hover {
          transform: scale(1.02);
        }

        /* Mobile Responsive View overrides */
        @media (max-width: 768px) {
          .split-chat-container {
            margin-left: 0 !important;
            padding-bottom: 60px; /* Leave space for bottom nav bar if any */
          }
          .chat-left-pane {
            width: 100% !important;
          }
          .chat-right-pane {
            width: 100% !important;
          }
          .chat-pane-hidden-mobile {
            display: none !important;
          }
          .chat-back-btn {
            display: flex !important;
          }
        }
      `}</style>
    </div>
  );
}
