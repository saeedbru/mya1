import React, { useRef, useState, useCallback } from 'react';
import { t } from '../../i18n';
import styles from './CoverImage.module.css';
import { getAPIBaseURL } from '../../utils/config';

/**
 * Generic CoverImage component
 * Props:
 *  - src: current cover image url (relative or absolute)
 *  - alt: alt text (default: 'Cover image')
 *  - baseUrl: prepend if src is relative (default process.env.REACT_APP_API_URL)
 *  - editable: boolean, show controls if true
 *  - loading: boolean, show spinner / dim state
 *  - ratio: aspect ratio string (e.g. '16/9', '3/1', '4/3') or number (width/height)
 *  - placeholder: React node or string if no image
 *  - onUpload: function({ target: { files } }) invoked when user selects or drops files
 *  - onRemove: optional removal handler
 *  - cacheBust: boolean (append ?t=Date.now())
 *  - className / style: external styling
 *  - overlayActions: optional extra React nodes inside overlay (right side)
 */
export default function CoverImage({
  src,
  alt = 'Cover image',
  baseUrl = getAPIBaseURL(),
  editable = false,
  loading = false,
  ratio = '16/9',
  fit = 'contain', // new: 'contain' | 'cover'
  placeholder = 'No cover image',
  onUpload,
  // onRemove removed (no longer used)
  cacheBust = true,
  className,
  style,
  overlayActions,
  previewSrc, // if provided, use directly (object URL for draft)
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const isAbsolute = (u) => /^(https?:\/\/|blob:|data:)/i.test(u || '');
  const buildSrc = useCallback(() => {
    if (previewSrc) return previewSrc; // previewSrc is authoritative (object URL / temp)
    if (!src) return null;
    // If src already a blob: or data: URL we return as-is (no cache bust)
    if (/^(blob:|data:)/i.test(src)) return src;
    const url = isAbsolute(src)
      ? src
      : `${baseUrl}${src.startsWith('/') ? '' : '/'}${src}`;
    // Avoid aggressive cache bust when src already contains ?t= (prevent flicker)
    const finalUrl = (!cacheBust || /[?&]t=\d+/.test(url)) ? url : `${url}?t=${Date.now()}`;

    return finalUrl;
  }, [src, baseUrl, cacheBust, previewSrc]);

  const handleChange = (e) => {
    if (!onUpload) return;
    const files = e.target.files;
    if (files && files.length) onUpload({ target: { files } });
    e.target.value = '';
  };

  const openDialog = () => {
    if (inputRef.current) inputRef.current.click();
  };

  const onDragOver = (e) => {
    if (!editable || !onUpload) return;
    e.preventDefault();
    setDragActive(true);
  };
  const onDragLeave = (e) => {
    if (!editable || !onUpload) return;
    if (!e.currentTarget.contains(e.relatedTarget)) setDragActive(false);
  };
  const onDrop = (e) => {
    if (!editable || !onUpload) return;
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files && files.length) onUpload({ target: { files } });
    setDragActive(false);
  };

  // Aspect ratio style (CSS supports aspect-ratio). If number provided, convert to string.
  const ratioStyle = { aspectRatio: typeof ratio === 'number' ? String(ratio) : ratio };
  const currentSrc = buildSrc();

  return (
    <div
      className={[styles.coverWrapper, dragActive ? styles.dragActive : '', className || ''].join(' ').trim()}
      style={style}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className={styles.ratioBox} style={ratioStyle}>
        {currentSrc ? (
          <img
            src={currentSrc}
            alt={alt}
            className={[
              styles.coverImg,
              fit === 'contain' ? styles.fitContain : styles.fitCover,
            ].join(' ')}
          />
        ) : (
          <div className={styles.placeholder}>{placeholder}</div>
        )}
        {loading && <div className={styles.loadingOverlay}>Uploading...</div>}
        {editable && (
          <div className={styles.overlay}>
            <div className={styles.leftGroup}>
              <button
                type="button"
                className={styles.actionBtn}
                onClick={openDialog}
                aria-label={
                  currentSrc
                    ? `${t('change') || 'Change'} ${t('coverImage') || 'Cover Image'}`
                    : `${t('upload') || 'Upload'} ${t('coverImage') || 'Cover Image'}`
                }
              >
                {currentSrc ? (t('change') || 'Change') : (t('upload') || 'Upload')}
              </button>
            </div>
            <div className={styles.rightGroup}>{overlayActions}</div>
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleChange}
      />
    </div>
  );
}
