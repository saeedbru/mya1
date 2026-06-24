import React, { useState, useEffect } from 'react';

export default function useInputType() {
    const [inputType, setInputType] = useState('unknown');

    useEffect(() => {
        // Guard window access for environments like SSR and check matchMedia support
        if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
            setInputType('touch');
        } else {
            setInputType('mouse');
        }

        const handleTouch = () => setInputType('touch');
        const handleMouse = () => setInputType('mouse');

        if (typeof window !== 'undefined') {
            window.addEventListener('touchstart', handleTouch, { once: true });
            window.addEventListener('mousemove', handleMouse, { once: true });
        }

        return () => {
            if (typeof window !== 'undefined') {
                window.removeEventListener('touchstart', handleTouch);
                window.removeEventListener('mousemove', handleMouse);
            }
        };
    }, []);

    return inputType;
}
