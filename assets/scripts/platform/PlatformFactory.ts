import { IPlatformAdapter } from '../config/Types';
import { DouyinPlatformAdapter } from './DouyinPlatformAdapter';
import { WebPlatformAdapter } from './WebPlatformAdapter';
import { WechatPlatformAdapter } from './WechatPlatformAdapter';

export interface IPlatformAdConfig {
    douyin?: Record<string, string>;
    wechat?: Record<string, string>;
}

/**
 * 运行环境自动探测工厂：
 * - 抖音小游戏环境（存在 globalThis.tt）→ DouyinPlatformAdapter
 * - 微信小游戏环境（存在 globalThis.wx）→ WechatPlatformAdapter
 * - 浏览器原型环境 → WebPlatformAdapter
 */
export function createPlatformAdapter(adConfig: IPlatformAdConfig = {}): IPlatformAdapter {
    const g = globalThis as unknown as { tt?: unknown; wx?: unknown };
    if (typeof g.tt !== 'undefined') {
        return new DouyinPlatformAdapter(adConfig.douyin ?? {});
    }
    if (typeof g.wx !== 'undefined') {
        return new WechatPlatformAdapter(adConfig.wechat ?? {});
    }
    return new WebPlatformAdapter();
}
