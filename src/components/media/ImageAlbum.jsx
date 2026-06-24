import React, { useRef, useState, useCallback, useEffect } from 'react';
import styles from './ImageAlbum.module.css';
import { getAPIBaseURL } from '../../utils/config';

/**
 * Reusable image album component.
 * Props:
 *  - images: array of strings OR objects {file: '/uploads/...'}
 *  - onDelete(path) => void (optional)
 *  - onUpload: handler for image uploads. For backward compatibility we invoke it with a synthetic event { target: { files } } like a normal input onChange. (If you prefer FileList directly, you can still read argument.target?.files or argument itself.)
 *  - maxVisible: number (default 5) before showing a "more" button
 *  - baseUrl: prepend if image path not absolute (default process.env.REACT_APP_API_URL)
 *  - canAdd: boolean (default true)
 *  - addTitle: string (tooltip for add tile)
 *  - showDelete: boolean (default true)
 */
export default function ImageAlbum({
  images = [],
  onDelete,
  onUpload,
  maxVisible = 5,
  baseUrl = getAPIBaseURL(),
  canAdd = true,
  addTitle = 'Add image',
  showDelete = true,
  className,
  containerStyle,
  onSetCover, // optional: function(path) => promote image to cover
  currentCover, // optional: current cover path to disable button
}) {
  const inputRef = useRef(null);
  // Popup state removed (was for "more" button)
  const [viewerOpen, setViewerOpen] = useState(false); // single image viewer
  const [viewerIndex, setViewerIndex] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [scrollState, setScrollState] = useState({ left: false, right: false });
  const scrollRef = useRef(null);

  const isImageFile = useCallback((filename) => {
    if (!filename) return false;
    if (typeof filename === 'object' && filename.file) filename = filename.file;
    if (typeof filename === 'string') {
      // Accept optimistic object URLs and inline data URIs
      if (filename.startsWith('blob:')) return true;
      if (filename.startsWith('data:image/')) return true;
    }
    return /(\.jpg|\.jpeg|\.png|\.gif|\.bmp|\.webp)$/i.test(filename.split('?')[0]);
  }, []);

  const normalized = (Array.isArray(images) ? images : [])
    .map((img) => (typeof img === 'object' && img !== null ? img.file : img))
    .filter((p) => isImageFile(p));

  // All images are rendered, but we visually constrain container to show roughly maxVisible at once via CSS.
  const visible = normalized; // all images still mapped

  const handleInputChange = (e) => {
    if (!onUpload) return;
    const files = e.target.files;
    if (files && files.length) {
      // Provide synthetic event for legacy handlers expecting e.target.files
      onUpload({ target: { files } });
      // Fallback: if consumer expected FileList only and ignored event shape, they can still do (arg.target?.files || arg)
      e.target.value = '';
    }
  };

  const buildSrc = (raw) => {
    if (!raw) return '';
    if (/^blob:/.test(raw) || /^data:image\//i.test(raw)) return raw; // optimistic / inline
    if (/^https?:\/\//i.test(raw)) return raw;

    return `${baseUrl}${raw.startsWith('/') ? '' : '/'}${raw}`;
  };

  // --- Scroll & counter handling ---
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollState({
      left: el.scrollLeft > 2,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll, visible.length]);

  const scrollByItems = (delta) => {
    const el = scrollRef.current; if (!el) return;
    const itemWidth = 110 + 12;
    el.scrollBy({ left: delta * itemWidth, behavior: 'smooth' });
  };

  // --- Drag & Drop Upload ---
  const onDragOver = (e) => { if (!canAdd || !onUpload) return; e.preventDefault(); setDragActive(true); };
  const onDragLeave = (e) => { if (!canAdd || !onUpload) return; if (!e.currentTarget.contains(e.relatedTarget)) setDragActive(false); };
  const onDrop = (e) => { if (!canAdd || !onUpload) return; e.preventDefault(); const files = e.dataTransfer.files; if (files && files.length) onUpload({ target: { files } }); setDragActive(false); };

  return (
    <div className={className || styles.albumWrapper} style={containerStyle}>
      <div
        className={styles.albumBar + (dragActive ? ' ' + styles.dragActive : '')}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <button
          type="button"
          className={styles.scrollBtn + ' ' + styles.scrollBtnLeft}
          onClick={() => scrollByItems(-1)}
          disabled={!scrollState.left}
          aria-label="Scroll left"
        >
          ‹
        </button>
        <div
          ref={scrollRef}
          className={styles.imagesRow + ' ' + styles.scrollRow}
          style={{
            width: `calc(${(110 * (maxVisible || 5)) + (12 * ((maxVisible || 5) - 1))}px)`
          }}
        >
          {visible.map((raw, i) => {
            const isCover = currentCover && (currentCover === raw || currentCover.endsWith(raw));
            return (
              <div
                key={raw + i}
                className={styles.thumb}
                onClick={() => {
                  setViewerIndex(i);
                  setViewerOpen(true);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewerIndex(i);
                    setViewerOpen(true);
                  }
                }}
              >
                <img
                  src={buildSrc(raw)}
                  alt={`${i + 1}`}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '100%',
                    display: 'block'
                  }}
                />
                {onSetCover && !isCover && (
                  <button
                    type="button"
                    className={styles.setCoverBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetCover(raw);
                    }}
                    aria-label="Set as cover"
                    title="Set as cover"
                  >
                    ★
                  </button>
                )}
                {isCover && (
                  <div className={styles.coverBadge} title="Current cover">★</div>
                )}
                {showDelete && onDelete && (
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(raw);
                    }}
                    aria-label="Delete image"
                  >
                    &times;
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.scrollBtn}
          onClick={() => scrollByItems(1)}
          disabled={!scrollState.right}
          aria-label="Scroll right"
        >
          ›
        </button>
        {canAdd && onUpload && (
          <div
            className={styles.addTileFixed}
            onClick={() => inputRef.current && inputRef.current.click()}
            title={addTitle}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current && inputRef.current.click();
              }
            }}
          >
            <span className={styles.plusIcon}>+</span>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleInputChange}
        />
      </div>
      {/* Popup grid removed; all images always visible via horizontal scroll */}
      {viewerOpen && normalized[viewerIndex] != null && (
        <ImageViewer
          src={buildSrc(normalized[viewerIndex])}
          index={viewerIndex}
          total={normalized.length}
          onPrev={() => setViewerIndex((i) => (i > 0 ? i - 1 : i))}
          onNext={() => setViewerIndex((i) => (i < normalized.length - 1 ? i + 1 : i))}
          onClose={() => setViewerOpen(false)}
          onDelete={showDelete && onDelete ? () => onDelete(normalized[viewerIndex]) : undefined}
          canPrev={viewerIndex > 0}
          canNext={viewerIndex < normalized.length - 1}
        />
      )}
    </div>
  );
}

function ImageViewer({ src, index, total, onPrev, onNext, onClose, onDelete, canPrev, canNext }) {
  const wrapRef = useRef(null);
  // Keyboard controls
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') {
        if (canPrev) onPrev();
      } else if (e.key === 'ArrowRight') {
        if (canNext) onNext();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrev, onNext, canPrev, canNext]);

  return (
    <div className={styles.viewerOverlay} role="dialog" aria-modal="true" aria-label="Image viewer">
      <div className={styles.viewerBackdrop} onClick={onClose} />
      <div className={styles.viewerContent} ref={wrapRef}>
        <button className={styles.viewerClose} onClick={onClose} aria-label="Close viewer">&times;</button>
        {onDelete && (
          <button
            className={styles.viewerDelete}
            onClick={() => onDelete()}
            aria-label="Delete image"
          >
            🗑
          </button>
        )}
        <div className={styles.viewerImgWrap}>
          <img src={src} alt={`${index + 1} of ${total}`} />
        </div>
        <div className={styles.viewerMeta}>{index + 1} / {total}</div>
        {canPrev && (
          <button
            type="button"
            className={`${styles.navBtn} ${styles.prev}`}
            onClick={onPrev}
            aria-label="Previous image"
          >
            ‹
          </button>
        )}
        {canNext && (
          <button
            type="button"
            className={`${styles.navBtn} ${styles.next}`}
            onClick={onNext}
            aria-label="Next image"
          >
            ›
          </button>
        )}
      </div>
    </div>
  );
}
