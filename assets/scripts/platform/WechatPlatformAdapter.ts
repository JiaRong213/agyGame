import { IPlatformAdapter, IRewardAdResult, ISafeAreaInsets } from '../config/Types';

interface WechatMiniGameGlobal {
    getStorageSync(key: string): string;
    setStorageSync(key: string, data: string): void;
    vibrateShort?(options?: { type?: 'light' | 'medium' | 'heavy' }): void;
    getWindowInfo?(): { safeArea?: { top: number; bottom: number }; windowWidth?: number; windowHeight?: number; screenHeight?: number };
    getMenuButtonBoundingClientRect?(): { bottom: number };
    onHide?(cb: () => void): void;
    onShow?(cb: () => void): void;
    onAudioInterruptionBegin?(cb: () => void): void;
    onAudioInterruptionEnd?(cb: () => void): void;
    showShareMenu?(opt: { withShareTicket?: boolean; menus?: string[] }): void;
    onShareAppMessage?(cb: () => { title: string; query?: string }): void;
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
        this.enableShareMenu();
    }

    private enableShareMenu(): void {
        try {
            this.wx?.showShareMenu?.({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
            this.wx?.onShareAppMessage?.(() => ({
                title: '班主任就在后门玻璃窗！你能 3 秒停手装乖不露馅吗？',
                query: 'from=menu',
            }));
        } catch {
            // ignore
        }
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
            const winW = Math.max(320, win?.windowWidth ?? 375);
            const scale = 750 / winW; // 换算为 750 宽设计坐标，彻底避免真机胶囊遮挡
            const topCss = win?.safeArea?.top ?? 44;
            const winH = win?.windowHeight ?? win?.screenHeight ?? 812;
            const bottomCss = win?.safeArea ? Math.max(0, winH - win.safeArea.bottom) : 34;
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
        this.wx?.onAudioInterruptionBegin?.(onHide);
        this.wx?.onAudioInterruptionEnd?.(onShow);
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
