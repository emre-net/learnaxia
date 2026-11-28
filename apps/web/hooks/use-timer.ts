import { useState, useEffect, useCallback, useRef } from 'react';
import { useSettingsStore } from '@/stores/settings-store';

export type TimerMode = 'COUNTDOWN' | 'STOPWATCH';

function playCompletionChime() {
    if (typeof window === 'undefined') return;
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const freqs = [523.25, 659.25];
        freqs.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gain.gain.setValueAtTime(0.001, now + idx * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.65);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.7);
        });
        setTimeout(() => {
            ctx.close().catch(() => {});
        }, 1200);
    } catch {
        // Ignore browser audio autoplay restrictions cleanly
    }
}

interface UseTimerProps {
    initialMode?: TimerMode;
    initialSeconds?: number;
    onExpire?: () => void;
}

export function useTimer({
    initialMode = 'COUNTDOWN',
    initialSeconds = 25 * 60, // Default Pomodoro 25 min
    onExpire
}: UseTimerProps = {}) {
    const [mode, setMode] = useState<TimerMode>(initialMode);
    const [seconds, setSeconds] = useState(initialSeconds);
    const [isRunning, setIsRunning] = useState(false);

    // We use refs to avoid dependency staleness inside setInterval closures
    const modeRef = useRef(mode);
    const setSecondsRef = useRef(setSeconds);
    const isRunningRef = useRef(isRunning);
    const secondsRef = useRef(seconds);

    // Sync refs
    useEffect(() => { modeRef.current = mode; }, [mode]);
    useEffect(() => { isRunningRef.current = isRunning; }, [isRunning]);
    useEffect(() => { secondsRef.current = seconds; }, [seconds]);

    const playSound = useSettingsStore(state => state.soundEnabled);

    useEffect(() => {
        let interval: NodeJS.Timeout | null = null;
        let expectedNextTick = Date.now() + 1000;

        if (isRunning) {
            interval = setInterval(() => {
                const now = Date.now();
                // If device went to sleep and woke up, or heavy throttle:
                if (now - expectedNextTick > 2000) {
                    // It lagged a lot, we must compensate
                    const missedSeconds = Math.floor((now - expectedNextTick) / 1000) + 1;
                    if (modeRef.current === 'COUNTDOWN') {
                        setSeconds(s => Math.max(0, s - missedSeconds));
                    } else {
                        setSeconds(s => s + missedSeconds);
                    }
                    expectedNextTick = now + 1000;
                    return;
                }

                if (modeRef.current === 'COUNTDOWN') {
                    if (secondsRef.current > 0) {
                        setSeconds(s => s - 1);
                    } else {
                        setIsRunning(false);
                        if (interval) clearInterval(interval);

                        if (playSound) {
                            playCompletionChime();
                        }

                        if (onExpire) setTimeout(onExpire, 0);
                    }
                } else if (modeRef.current === 'STOPWATCH') {
                    setSeconds(s => s + 1);
                }

                expectedNextTick += 1000;
            }, 1000);
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [isRunning, onExpire, playSound]);

    const start = useCallback(() => setIsRunning(true), []);
    const pause = useCallback(() => setIsRunning(false), []);

    const reset = useCallback((newSeconds?: number, newMode?: TimerMode) => {
        setIsRunning(false);
        if (newMode) setMode(newMode);

        if (newSeconds !== undefined) {
            setSeconds(newSeconds);
        } else {
            // Revert back to defaults if no override
            setSeconds(newMode === 'STOPWATCH' ? 0 : 25 * 60);
        }
    }, []);

    const toggle = useCallback(() => setIsRunning(prev => !prev), []);

    // Formatting helpers
    const formattedMinutes = Math.floor(seconds / 60).toString().padStart(2, '0');
    const formattedSeconds = (seconds % 60).toString().padStart(2, '0');
    const displayTime = `${formattedMinutes}:${formattedSeconds}`;

    return {
        mode,
        seconds,
        displayTime,
        isRunning,
        start,
        pause,
        reset,
        toggle,
        setMode
    };
}
