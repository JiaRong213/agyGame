import { IPlatformAdapter, IRewardAdResult, ISafeAreaInsets } from '../config/Types';

interface DouyinMiniGameGlobal {
    getStorageSync(key: string): string;
    setStorageSync(key: string, data: string): void;
    vibrateShort?(options?: { type?: 'light' | 'medium' | 'heavy' }): void;
    getSystemInfoSync?(): { safeArea?: { top: number; bottom: number }; screenHeight?: number };
    getMenuButtonBoundingClientRect?(): { bottom: number };
    onHide?(cb: () => void): void;
    onShow?(cb: () => void): void;
    getGameRecorderManager?(): {
        start(opt: { duration: number }): void;
        stop(): void;
        onStop(cb: (res: { videoPath: string }) => void): void;
    };
    shareAppMessage?(opt: { channel?: string; title: string; extra?: { videoPath?: string } }): void;
    reportAnalytics?(eventName: string, data: Record<string, string | number>): void;
    createRewardedVideoAd?(options: { adUnitId: string }): {
        load(): Promise<void>;
        show(): Promise<void>;
        onClose(cb: (res: { isEnded: boolean }) => void): void;
        offClose(cb: (res: { isEnded: boolean }) => void): void;
    };
}

/**
 * 抖音小游戏平台适配层（tt.*）
 * 注意：广告位 ID 由外部配置文件或构建参数注入，绝不在代码中硬编码 appid/secret。
 */
export class DouyinPlatformAdapter implements IPlatformAdapter {
    readonly platformName = 'douyin' as const;
    private readonly adUnitMap: Record<string, string>;

    constructor(adUnitMap: Record<string, string> = {}) {
        this.adUnitMap = adUnitMap;
    }

    private get tt(): DouyinMiniGameGlobal | undefined {
        return (globalThis as unknown as { tt?: DouyinMiniGameGlobal }).tt;
    }

    getStorage(key: string): string | null {
        try {
            const val = this.tt?.getStorageSync(key);
            return val ? String(val) : null;
        } catch {
            return null;
        }
    }

    setStorage(key: string, value: string): void {
        try {
            this.tt?.setStorageSync(key, value);
        } catch {
            // ignore
        }
    }

    getSafeAreaInsets(): ISafeAreaInsets {
        try {
            const sys = this.tt?.getSystemInfoSync?.();
            const menu = this.tt?.getMenuButtonBoundingClientRect?.();
            const top = sys?.safeArea?.top ?? 44;
            const bottom = sys?.screenHeight && sys?.safeArea
                ? Math.max(0, sys.screenHeight - sys.safeArea.bottom)
                : 34;
            return { top, bottom, capsuleBottom: (menu?.bottom ?? 84) + 12 };
        } catch {
            return { top: 44, bottom: 34, capsuleBottom: 96 };
        }
    }

    vibrateShort(): void {
        try {
            this.tt?.vibrateShort?.({ type: 'medium' });
        } catch {
            // ignore
        }
    }

    isRewardedAdAvailable(): boolean {
        return Boolean(this.tt?.createRewardedVideoAd && Object.keys(this.adUnitMap).length > 0);
    }

    async showRewardedAd(placementId: string): Promise<IRewardAdResult> {
        const adUnitId = this.adUnitMap[placementId];
        if (!this.tt?.createRewardedVideoAd || !adUnitId) {
            return { completed: false, reason: 'AD_NOT_CONFIGURED' };
        }
        try {
            const ad = this.tt.createRewardedVideoAd({ adUnitId });
            return await new Promise<IRewardAdResult>((resolve) => {
                const onClose = (res: { isEnded: boolean }) => {
                    ad.offClose(onClose);
                    resolve({ completed: Boolean(res?.isEnded) });
                };
                ad.onClose(onClose);
                ad.show().catch(async () => {
                    try {
                        await ad.load();
                        await ad.show();
                    } catch {
                        ad.offClose(onClose);
                        resolve({ completed: false, reason: 'AD_LOAD_FAILED' });
                    }
                });
            });
        } catch {
            return { completed: false, reason: 'AD_ERROR' };
        }
    }

    onLifecycleChange(onHide: () => void, onShow: () => void): void {
        this.tt?.onHide?.(onHide);
        this.tt?.onShow?.(onShow);
    }

    private lastVideoPath = '';

    startScreenRecord(maxDurationSec = 30): void {
        try {
            const rec = this.tt?.getGameRecorderManager?.();
            if (!rec) return;
            rec.onStop((res) => {
                this.lastVideoPath = res?.videoPath ?? '';
            });
            rec.start({ duration: maxDurationSec });
        } catch {
            // ignore
        }
    }

    async stopAndShareRecord(title: string): Promise<boolean> {
        try {
            const rec = this.tt?.getGameRecorderManager?.();
            rec?.stop();
            if (this.tt?.shareAppMessage && this.lastVideoPath) {
                this.tt.shareAppMessage({
                    channel: 'video',
                    title,
                    extra: { videoPath: this.lastVideoPath },
                });
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }

    shareChallenge(title: string): void {
        try {
            this.tt?.shareAppMessage?.({ title });
        } catch {
            // ignore
        }
    }

    trackEvent(eventName: string, params: Record<string, string | number> = {}): void {
        try {
            this.tt?.reportAnalytics?.(eventName, params);
        } catch {
            // ignore
        }
    }
}
