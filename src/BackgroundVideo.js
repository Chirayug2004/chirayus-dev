import { useEffect, useRef, useState } from 'react';


const VIDEO_SRC =
    'https://screenapp.io/app/api/public/files/al8JWHSJ_YnOi0ETahAm-oqi';
const SENSITIVITY = 0.8;
const SEEK_THRESHOLD = 0.015;

export default function BackgroundVideo({ onScrubProgress }) {
    const videoRef = useRef(null);
    const prevXRef = useRef(null);
    const targetTimeRef = useRef(0);
    const isSeekingRef = useRef(false);
    const durationRef = useRef(0);
    const isInteractiveRef = useRef(false);
    const progressCallbackRef = useRef(onScrubProgress);

    const [isReady, setIsReady] = useState(false);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        progressCallbackRef.current = onScrubProgress;
    }, [onScrubProgress]);

    useEffect(() => {
        const pointerQuery = window.matchMedia('(pointer: fine) and (min-width: 768px)');
        const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

        const updateInteractivity = () => {
            isInteractiveRef.current = pointerQuery.matches && !motionQuery.matches;
        };

        updateInteractivity();
        pointerQuery.addEventListener('change', updateInteractivity);
        motionQuery.addEventListener('change', updateInteractivity);

        const handleMouseMove = (event) => {
            const video = videoRef.current;
            if (
                !isInteractiveRef.current ||
                !video ||
                hasError ||
                !Number.isFinite(durationRef.current) ||
                durationRef.current <= 0
            ) {
                return;
            }

            if (prevXRef.current === null) {
                prevXRef.current = event.clientX;
                return;
            }

            const deltaX = event.clientX - prevXRef.current;
            prevXRef.current = event.clientX;

            if (Math.abs(deltaX) < 0.5) {
                return;
            }

            const viewportWidth = Math.max(window.innerWidth, 1);
            const deltaTime = (deltaX / viewportWidth) * durationRef.current * SENSITIVITY;
            const clampedTime = Math.max(
                0,
                Math.min(durationRef.current, targetTimeRef.current + deltaTime)
            );

            targetTimeRef.current = clampedTime;

            if (typeof progressCallbackRef.current === 'function') {
                progressCallbackRef.current(clampedTime / durationRef.current);
            }

            if (!isSeekingRef.current && Math.abs(video.currentTime - clampedTime) > SEEK_THRESHOLD) {
                isSeekingRef.current = true;
                try {
                    video.currentTime = clampedTime;
                } catch {
                    isSeekingRef.current = false;
                }
            }
        };

        const resetPreviousPointer = () => {
            prevXRef.current = null;
        };

        window.addEventListener('mousemove', handleMouseMove, { passive: true });
        window.addEventListener('blur', resetPreviousPointer);
        document.addEventListener('mouseleave', resetPreviousPointer);

        return () => {
            pointerQuery.removeEventListener('change', updateInteractivity);
            motionQuery.removeEventListener('change', updateInteractivity);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('blur', resetPreviousPointer);
            document.removeEventListener('mouseleave', resetPreviousPointer);
        };
    }, [hasError]);

    const handleLoadedMetadata = () => {
        const video = videoRef.current;
        if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
            return;
        }

        durationRef.current = video.duration;
        video.pause();

        // Start on an expressive static frame for both mobile fallback and initial desktop view.
        const initialTime = Math.min(video.duration * 0.22, Math.max(0, video.duration - 0.1));
        targetTimeRef.current = initialTime;

        if (typeof progressCallbackRef.current === 'function') {
            progressCallbackRef.current(initialTime / video.duration);
        }

        try {
            isSeekingRef.current = true;
            video.currentTime = initialTime;
        } catch {
            isSeekingRef.current = false;
        }
        setIsReady(true);
    };

    const handleSeeked = () => {
        isSeekingRef.current = false;
        const video = videoRef.current;

        if (!video || !Number.isFinite(durationRef.current) || durationRef.current <= 0) {
            return;
        }

        const nextTarget = targetTimeRef.current;
        if (Math.abs(video.currentTime - nextTarget) > SEEK_THRESHOLD) {
            isSeekingRef.current = true;
            try {
                video.currentTime = nextTarget;
            } catch {
                isSeekingRef.current = false;
            }
        }
    };

    const handleError = () => {
        setHasError(true);
        setIsReady(false);
        isSeekingRef.current = false;
    };

    return (
        <div className="bg-stage" aria-hidden="true">
            {!hasError && (
                <video
                    ref={videoRef}
                    className={`bg-video ${isReady ? 'bg-video--ready' : ''}`}
                    src={VIDEO_SRC}
                    muted
                    playsInline
                    preload="auto"
                    onLoadedMetadata={handleLoadedMetadata}
                    onSeeked={handleSeeked}
                    onError={handleError}
                />
            )}
            <div className="bg-ambient-glow" />
            <div className="bg-video-overlay" />
        </div>
    );
}
