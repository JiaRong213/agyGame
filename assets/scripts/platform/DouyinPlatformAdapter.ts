import { IPlatformAdapter, IRewardAdResult, ISafeAreaInsets } from '../config/Types';

interface DouyinMiniGameGlobal {
    getStorageSync(key: string): string;
    setStorageSync(key: string, data: string): void;
    vibrateShort?(options?: { type?: 'light' | 'medium' | 'heavy' }): void;
    getSystemInfoSync?(): { safeArea?: { top: number; bottom: number }; windowWidth?: number; windowHeight?: number; screenHeight?: number };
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
            const winW = Math.max(320, sys?.windowWidth ?? 375);
            const scale = 750 / winW; // 换算为 750 宽设计坐标
            const topCss = sys?.safeArea?.top ?? 44;
            const winH = sys?.windowHeight ?? sys?.screenHeight ?? 812;
            const bottomCss = sys?.safeArea ? Math.max(0, winH - sys.safeArea.bottom) : 34;
            const capsuleBottomCss = (menu?.bottom ?? 84) + 10;
            return {
                top: Math.round(topCss * scale),
                bottom: Math.round(bottomCss * scale),
                capsuleBottom: Math.round(capsuleBottomCss * scale),
            };
        } catch {
            return { top: 88, bottom: 68, capsuleBottom: 188 };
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
    private recorderBound = false;
    private pendingStopResolver: ((videoPath: string) => void) | null = null;

    startScreenRecord(maxDurationSec = 30): void {
        try {
            const rec = this.tt?.getGameRecorderManager?.();
            if (!rec) return;
            this.lastVideoPath = '';
            if (!this.recorderBound) {
                this.recorderBound = true;
                rec.onStop((res) => {
                    this.lastVideoPath = res?.videoPath ?? '';
                    const resolver = this.pendingStopResolver;
                    this.pendingStopResolver = null;
                    resolver?.(this.lastVideoPath);
                });
            }
            rec.start({ duration: maxDurationSec });
        } catch {
            // ignore
        }
    }

    async stopAndShareRecord(title: string): Promise<boolean> {
        try {
            const rec = this.tt?.getGameRecorderManager?.();
            let videoPath = this.lastVideoPath;
            if (rec && !videoPath) {
                videoPath = await new Promise<string>((resolve) => {
                    const timer = setTimeout(() => {
                        this.pendingStopResolver = null;
                        resolve(this.lastVideoPath);
                    }, 2200);
                    this.pendingStopResolver = (path) => {
                        clearTimeout(timer);
                        resolve(path);
                    };
                    try {
                        rec.stop();
                    } catch {
                        clearTimeout(timer);
                        this.pendingStopResolver = null;
                        resolve('');
                    }
                });
            }
            if (this.tt?.shareAppMessage && videoPath) {
                this.tt.shareAppMessage({
                    channel: 'video',
                    title,
                    extra: { videoPath },
                });
                return true;
            }
            this.shareChallenge(title);
            return false;
        } catch {
            this.shareChallenge(title);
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
