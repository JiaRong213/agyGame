import { IPlatformAdapter, IRewardAdResult, ISafeAreaInsets } from '../config/Types';

interface WechatMiniGameGlobal {
    getStorageSync(key: string): string;
    setStorageSync(key: string, data: string): void;
    vibrateShort?(options?: { type?: 'light' | 'medium' | 'heavy' }): void;
    getWindowInfo?(): { safeArea?: { top: number; bottom: number }; screenHeight?: number };
    getMenuButtonBoundingClientRect?(): { bottom: number };
    onHide?(cb: () => void): void;
    onShow?(cb: () => void): void;
    shareAppMessage?(opt: { title: string; query?: string }): void;
    reportEvent?(eventName: string, data: Record<string, string | number>): void;
    createRewardedVideoAd?(options: { adUnitId: string }): {
        load(): Promise<void>;
        show(): Promise<void>;
        onClose(cb: (res?: { isEnded?: boolean }) => void): void;
        offClose(cb: (res?: { isEnded?: boolean }) => void): void;
    };
}

/**
 * 微信小游戏平台适配层（wx.*）
 * 与抖音适配层实现相同的 IPlatformAdapter，实现“一套代码双平台上线”。
 * 广告位 ID 由外部配置注入，绝不在代码中硬编码 appid/secret。
 */
export class WechatPlatformAdapter implements IPlatformAdapter {
    readonly platformName = 'wechat' as const;
    private readonly adUnitMap: Record<string, string>;

    constructor(adUnitMap: Record<string, string> = {}) {
        this.adUnitMap = adUnitMap;
    }

    private get wx(): WechatMiniGameGlobal | undefined {
        return (globalThis as unknown as { wx?: WechatMiniGameGlobal }).wx;
    }

    getStorage(key: string): string | null {
        try {
            const val = this.wx?.getStorageSync(key);
            return val ? String(val) : null;
        } catch {
            return null;
        }
    }

    setStorage(key: string, value: string): void {
        try {
            this.wx?.setStorageSync(key, value);
        } catch {
            // ignore
        }
    }

    getSafeAreaInsets(): ISafeAreaInsets {
        try {
            const win = this.wx?.getWindowInfo?.();
            const menu = this.wx?.getMenuButtonBoundingClientRect?.();
            const top = win?.safeArea?.top ?? 44;
            const bottom = win?.screenHeight && win?.safeArea
                ? Math.max(0, win.screenHeight - win.safeArea.bottom)
                : 34;
            return { top, bottom, capsuleBottom: (menu?.bottom ?? 84) + 12 };
        } catch {
            return { top: 44, bottom: 34, capsuleBottom: 96 };
        }
    }

    vibrateShort(): void {
        try {
            this.wx?.vibrateShort?.({ type: 'medium' });
        } catch {
            // ignore
        }
    }

    isRewardedAdAvailable(): boolean {
        return Boolean(this.wx?.createRewardedVideoAd && Object.keys(this.adUnitMap).length > 0);
    }

    async showRewardedAd(placementId: string): Promise<IRewardAdResult> {
        const adUnitId = this.adUnitMap[placementId];
        if (!this.wx?.createRewardedVideoAd || !adUnitId) {
            return { completed: false, reason: 'AD_NOT_CONFIGURED' };
        }
        try {
            const ad = this.wx.createRewardedVideoAd({ adUnitId });
            return await new Promise<IRewardAdResult>((resolve) => {
                const onClose = (res?: { isEnded?: boolean }) => {
                    ad.offClose(onClose);
                    const completed = !res || Boolean(res.isEnded);
                    resolve({ completed });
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
        this.wx?.onHide?.(onHide);
        this.wx?.onShow?.(onShow);
    }

    shareChallenge(title: string, query = ''): void {
        try {
            this.wx?.shareAppMessage?.({ title, query });
        } catch {
            // ignore
        }
    }

    trackEvent(eventName: string, params: Record<string, string | number> = {}): void {
        try {
            this.wx?.reportEvent?.(eventName, params);
        } catch {
            // ignore
        }
    }
}
