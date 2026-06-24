import React, { useState, useEffect } from 'react';
import styles from './PostMedia.module.css';
import { getAPIBaseURL } from '../../utils/config';

/**
 * PostMedia component for displaying images and videos in posts
 * Props:
 *  - mediaFiles: array of media objects { url, type, mimetype, originalName, size }
 *  - maxVisible: number of media items to show before "show more" (default: 4)
 *  - baseUrl: API base URL for resolving relative paths
 *  - slideshow: boolean to enable slideshow mode for multiple images (default: true)
 *  - autoPlay: boolean to enable auto-play in slideshow (default: false)
 *  - autoPlayInterval: interval in milliseconds for auto-play (default: 3000)
 */
const PostMedia = ({
    mediaFiles = [],
    maxVisible = 4,
    baseUrl = getAPIBaseURL(),
    slideshow = true,
    autoPlay = false,
    autoPlayInterval = 3000
}) => {
    const [currentSlide, setCurrentSlide] = useState(0);

    // Auto-play effect for slideshow
    useEffect(() => {
        if (autoPlay && mediaFiles.length > 1) {
            const interval = setInterval(() => {
                setCurrentSlide(prev => (prev + 1) % mediaFiles.length);
            }, autoPlayInterval);

            return () => clearInterval(interval);
        }
    }, [autoPlay, autoPlayInterval, mediaFiles.length]);

    if (!mediaFiles || mediaFiles.length === 0) return null;

    const buildMediaUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        if (url.startsWith('/')) return `${baseUrl}${url}`;
        return `${baseUrl}/${url}`;
    };

    // Navigation functions for slideshow
    const nextSlide = () => {
        setCurrentSlide(prev => (prev + 1) % mediaFiles.length);
    };

    const prevSlide = () => {
        setCurrentSlide(prev => (prev - 1 + mediaFiles.length) % mediaFiles.length);
    };

    const goToSlide = (index) => {
        setCurrentSlide(index);
    };

    const renderMediaItem = (media, index) => {
        // Handle both string URLs and media objects
        const mediaUrl = typeof media === 'string' ? buildMediaUrl(media) : buildMediaUrl(media.url);
        const mediaType = typeof media === 'string' ? 'image' : (media.type || 'image');
        const originalName = typeof media === 'string' ? '' : (media.originalName || '');

        if (mediaType === 'video') {
            return (
                <div key={index} className={styles.mediaItem}>
                    <video
                        controls
                        preload="metadata"
                        className={styles.video}
                        poster={typeof media === 'object' && media.thumbnail ? buildMediaUrl(media.thumbnail) : undefined}
                    >
                        <source src={mediaUrl} type={typeof media === 'object' ? media.mimetype : 'video/mp4'} />
                        مرورگر شما از پخش این ویدئو پشتیبانی نمی‌کند.
                    </video>
                    {typeof media === 'object' && media.duration && (
                        <div className={styles.videoDuration}>
                            {formatDuration(media.duration)}
                        </div>
                    )}
                </div>
            );
        }

        return (
            <div key={index} className={styles.mediaItem}>
                <img
                    src={mediaUrl}
                    alt={originalName || `Media ${index + 1}`}
                    className={styles.image}
                    loading="lazy"
                />
            </div>
        );
    };

    const formatDuration = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    // For single image, show normal media item
    if (mediaFiles.length === 1) {
        return (
            <div className={styles.postMedia}>
                <div className={styles.singleMedia}>
                    {renderMediaItem(mediaFiles[0], 0)}
                </div>
            </div>
        );
    }

    // For multiple images, always show slideshow (default behavior)
    if (mediaFiles.length > 1) {
        return (
            <div className={styles.postMedia}>
                <div className={styles.slideshowContainer}>
                    <div className={styles.slideshowWrapper}>
                        <div
                            className={styles.slidesTrack}
                            style={{
                                transform: `translateX(-${currentSlide * 100}%)`,
                                width: `${mediaFiles.length * 100}%`
                            }}
                        >
                            {mediaFiles.map((media, index) => (
                                <div key={index} className={styles.slide}>
                                    {renderMediaItem(media, index)}
                                </div>
                            ))}
                        </div>

                        {/* Navigation arrows */}
                        <button
                            className={`${styles.navButton} ${styles.prevButton}`}
                            onClick={prevSlide}
                        >
                            ❮
                        </button>
                        <button
                            className={`${styles.navButton} ${styles.nextButton}`}
                            onClick={nextSlide}
                        >
                            ❯
                        </button>
                    </div>

                    {/* Dots indicator */}
                    <div className={styles.dotsContainer}>
                        {mediaFiles.map((_, index) => (
                            <button
                                key={index}
                                className={`${styles.dot} ${index === currentSlide ? styles.activeDot : ''}`}
                                onClick={() => goToSlide(index)}
                            />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return null;
};

export default PostMedia;