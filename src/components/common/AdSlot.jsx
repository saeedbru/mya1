import React, { useEffect, useState, useRef } from "react";
import { getAPIBaseURL } from "../../utils/config";

const API_BASE = getAPIBaseURL();

/**
 * AdSlot: lightweight sponsored content/ads rotation with analytics.
 * Props:
 * - images: array of ad objects or image URLs (strings). If absent, fetches from backend.
 * - height: number (px) desired height; default 180
 * - intervalMs: rotation interval; default 8000
 * - onClick: optional handler when ad clicked
 */
export default function AdSlot({ images, height = 180, intervalMs = 8000, onClick, fit = "cover" }) {
    const [list, setList] = useState([]);
    const [idx, setIdx] = useState(0);
    const [loading, setLoading] = useState(true);
    const viewTracked = useRef(new Set());

    useEffect(() => {
        // Always fetch from backend unless specific images are provided
        if (Array.isArray(images) && images.length > 0) {
            setList(images);
            setLoading(false);
            return;
        }

        // Fetch ads from backend
        const fetchAds = async () => {
            try {
                const response = await fetch(`${API_BASE}/ads?t=${Date.now()}`);
                const data = await response.json();
                const now = new Date();

                // Filter active ads (within date range or no date restrictions)
                const activeAds = Array.isArray(data) ? data.filter(ad => {
                    // Check start date
                    if (ad.startDate) {
                        const startDate = new Date(ad.startDate);
                        if (startDate > now) return false; // Not started yet
                    }

                    // Check end date
                    if (ad.endDate) {
                        const endDate = new Date(ad.endDate);
                        if (endDate <= now) return false; // Already expired
                    }

                    return true; // Active ad
                }) : [];
                setList(activeAds);
            } catch (err) {
                console.error('Error fetching ads:', err);
                setList([]);
            } finally {
                setLoading(false);
            }
        };

        fetchAds();
    }, [images]);

    // Auto-rotate ads
    useEffect(() => {
        if (!list.length) return;
        const id = setInterval(() => setIdx((i) => (i + 1) % list.length), intervalMs);
        return () => clearInterval(id);
    }, [list, intervalMs]);

    // Track view when ad is shown
    useEffect(() => {
        if (!list.length || loading) return;

        const currentAd = list[idx];
        if (currentAd && currentAd.id && !viewTracked.current.has(currentAd.id)) {
            viewTracked.current.add(currentAd.id);

            fetch(`${API_BASE}/ads/${currentAd.id}/view`, {
                method: 'POST',
            }).catch(err => console.error('Error tracking view:', err));
        }
    }, [idx, list, loading]);

    const handleClick = async (ad) => {
        // Track click
        if (ad && ad.id) {
            try {
                await fetch(`${API_BASE}/ads/${ad.id}/click`, {
                    method: 'POST',
                });
            } catch (err) {
                console.error('Error tracking click:', err);
            }
        }

        // Open link if exists
        if (ad && ad.link) {
            window.open(ad.link, '_blank', 'noopener,noreferrer');
        }

        // Call custom onClick handler
        if (onClick) {
            onClick(ad);
        }
    };

    if (loading) {
        return (
            <div style={{
                width: '100%', height,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#9fb3c6', fontSize: 12,
            }}>
                Loading ads...
            </div>
        );
    }

    if (!list || !list.length) {
        return (
            <div style={{
                width: '100%', height,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                color: '#9fb3c6', fontSize: 14, textAlign: 'center', padding: '20px',
                background: 'linear-gradient(135deg, #2a3442 0%, #1f2830 100%)',
                borderRadius: '8px',
                border: '2px dashed #38434c',
            }}>
                <div style={{ marginBottom: '12px', fontSize: '32px', opacity: 0.6 }}>📢</div>
                <div style={{ fontWeight: 'bold', marginBottom: '8px', fontSize: '16px' }}>محتوای اسپانسرشده</div>
                <div style={{ fontSize: '13px', opacity: 0.8, lineHeight: '1.4' }}>
                    تبلیغات منقضی شده یا موجود نیست
                    <br />
                    برای مدیریت از دکمه تنظیمات استفاده کنید
                </div>
            </div>
        );
    }

    const currentAd = list[idx];
    const src = currentAd?.filename
        ? `${API_BASE}/uploads/${currentAd.filename}`
        : (currentAd?.src || currentAd);

    return (
        <div style={{ position: 'relative', width: '100%', height, cursor: currentAd?.link ? 'pointer' : 'default' }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <img
                src={src}
                className={"ad-slot-image"}
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: fit === 'contain' ? 'contain' : 'cover',
                    objectPosition: 'center',
                    backgroundColor: '#1a2328',
                    borderRadius: 8,
                    border: '1px solid #38434c'
                }}
                onClick={() => handleClick(currentAd)}
                onError={(e) => {
                    e.currentTarget.style.display = 'none';
                }}
            />
        </div>
    );
}
