export enum GestureType {
    TAP = 'TAP',
    DRAG = 'DRAG',
    HOLD = 'HOLD',
    SWIPE = 'SWIPE',
}

export enum ExposureLevel {
    NONE = 'NONE',
    WEAK = 'WEAK',
    HIGH = 'HIGH',
}

export enum TeacherState {
    SAFE_IDLE = 'SAFE_IDLE',
    YELLOW_WARN = 'YELLOW_WARN',
    RED_ALERT = 'RED_ALERT',
    INSPECTING = 'INSPECTING',
    FAKE_LEAVE = 'FAKE_LEAVE',
    CAUGHT = 'CAUGHT',
}

export enum FailReason {
    CAUGHT_IN_ACTION = 'CAUGHT_IN_ACTION',
    HIGH_EXPOSURE_ITEM = 'HIGH_EXPOSURE_ITEM',
    SUSPICION_FULL = 'SUSPICION_FULL',
    TIME_OUT = 'TIME_OUT',
}

export type PatrolPath = 'BACK_DOOR' | 'FRONT_AISLE';

export interface IItemConfig {
    id: string;
    name: string;
    gesture: GestureType;
    dependencies: string[];
    exposureWhenIncomplete: ExposureLevel;
    holdDuration?: number;
    targetZoneId?: string;
    estimatedSeconds: number;
    failTip: string;
}

export interface ILevelConfig {
    levelId: number;
    title: string;
    subtitle: string;
    timeLimit: number;
    maxSuspicion: number;
    safeRange: [number, number];
    yellowDuration: number;
    redDuration: number;
    inspectDuration: number;
    patrolPaths: PatrolPath[];
    fakeOutChance: number;
    items: IItemConfig[];
}

export interface ISaveData {
    version: number;
    unlockedLevel: number;
    bestTimeByLevel: Record<number, number>;
    muted: boolean;
    colorBlindAssist: boolean;
    tutorialDone: boolean;
}

export interface ISafeAreaInsets {
    top: number;
    bottom: number;
    capsuleBottom: number;
}

export interface IRewardAdResult {
    completed: boolean;
    reason?: string;
}

export interface IPlatformAdapter {
    readonly platformName: 'web' | 'douyin' | 'wechat';
    getStorage(key: string): string | null;
    setStorage(key: string, value: string): void;
    getSafeAreaInsets(): ISafeAreaInsets;
    vibrateShort(): void;
    isRewardedAdAvailable(): boolean;
    showRewardedAd(placementId: string): Promise<IRewardAdResult>;
    onLifecycleChange(onHide: () => void, onShow: () => void): void;
    startScreenRecord?(maxDurationSec?: number): void;
    stopAndShareRecord?(title: string): Promise<boolean>;
    shareChallenge?(title: string, query?: string): void;
    trackEvent?(eventName: string, params?: Record<string, string | number>): void;
}
