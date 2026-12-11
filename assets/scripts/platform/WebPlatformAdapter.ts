import { IPlatformAdapter, IRewardAdResult, ISafeAreaInsets } from '../config/Types';

export class WebPlatformAdapter implements IPlatformAdapter {
    readonly platformName = 'web' as const;

    getStorage(key: string): string | null {
        try {
            return typeof window !== 'undefined' && window.localStorage
                ? window.localStorage.getItem(key)
                : null;
        } catch {
            return null;
        }
    }

    setStorage(key: string, value: string): void {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem(key, value);
            }
        } catch {
            // 隐私模式下忽略写入异常，不阻塞游戏
        }
    }

    getSafeAreaInsets(): ISafeAreaInsets {
        return { top: 44, bottom: 34, capsuleBottom: 88 };
    }

    vibrateShort(): void {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
                navigator.vibrate(25);
            } catch {
                // ignore
            }
        }
    }

    isRewardedAdAvailable(): boolean {
        return true; // 浏览器原型中允许模拟激励回调
    }

    async showRewardedAd(_placementId: string): Promise<IRewardAdResult> {
        // 浏览器端模拟观看激励广告（实际正式发布时由抖音/微信 SDK 接管）
        return { completed: true };
    }

    onLifecycleChange(onHide: () => void, onShow: () => void): void {
        if (typeof document === 'undefined') return;
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                onHide();
            } else {
                onShow();
            }
        });
    }

    startScreenRecord(_maxDurationSec = 30): void {
        // 浏览器端无录屏 API，静默降级
    }

    async stopAndShareRecord(_title: string): Promise<boolean> {
        return false;
    }

    shareChallenge(_title: string, _query?: string): void {
        // 浏览器端降级
    }

    trackEvent(_eventName: string, _params?: Record<string, string | number>): void {
        // 浏览器原型阶段不发外部网络请求
    }
}
