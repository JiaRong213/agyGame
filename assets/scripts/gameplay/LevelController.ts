import { ExposureLevel, FailReason, IItemConfig, ILevelConfig } from '../config/Types';
import { IInspectionContext, ITeacherEvents, TeacherFSM } from './TeacherFSM';

export interface ILevelRuntimeCallbacks extends ITeacherEvents {
    onItemCompleted?: (item: IItemConfig, doneCount: number, totalCount: number) => void;
    onWin?: (elapsedSeconds: number) => void;
    onFail?: (reason: FailReason, itemId: string | null, tip: string) => void;
}

export class LevelController {
    readonly teacher: TeacherFSM;
    private completedIds = new Set<string>();
    private holdProgress = new Map<string, number>();
    private activeIllegalItemId: string | null = null;
    private elapsed = 0;
    private finished = false;
    private paused = false;

    constructor(
        public readonly config: ILevelConfig,
        private readonly callbacks: ILevelRuntimeCallbacks = {},
        rng: () => number = Math.random
    ) {
        this.teacher = new TeacherFSM(
            config,
            {
                onStateChange: callbacks.onStateChange,
                onRedAlertTick: callbacks.onRedAlertTick,
                onSuspicious: callbacks.onSuspicious,
                onCaught: (reason, itemId) => this.handleFail(reason, itemId),
            },
            rng
        );
    }

    isFinished(): boolean {
        return this.finished;
    }

    isPaused(): boolean {
        return this.paused;
    }

    setPaused(paused: boolean): void {
        this.paused = paused;
    }

    getElapsed(): number {
        return this.elapsed;
    }

    getRemainingTime(): number {
        return Math.max(0, this.config.timeLimit - this.elapsed);
    }

    getCompletedCount(): number {
        return this.completedIds.size;
    }

    getTotalCount(): number {
        return this.config.items.length;
    }

    isItemCompleted(itemId: string): boolean {
        return this.completedIds.has(itemId);
    }

    canInteractWith(itemId: string): boolean {
        if (this.finished || this.paused) return false;
        if (this.completedIds.has(itemId)) return false;
        const item = this.config.items.find((i) => i.id === itemId);
        if (!item) return false;
        return item.dependencies.every((dep) => this.completedIds.has(dep));
    }

    setActiveIllegalAction(itemId: string | null): void {
        this.activeIllegalItemId = itemId;
    }

    addHoldProgress(itemId: string, dt: number): number {
        const item = this.config.items.find((i) => i.id === itemId);
        if (!item || !item.holdDuration || !this.canInteractWith(itemId)) return 0;
        const next = Math.min(item.holdDuration, (this.holdProgress.get(itemId) ?? 0) + dt);
        this.holdProgress.set(itemId, next);
        if (next >= item.holdDuration) {
            this.completeItem(itemId);
            return 1;
        }
        return next / item.holdDuration;
    }

    completeItem(itemId: string): boolean {
        if (!this.canInteractWith(itemId)) return false;
        const item = this.config.items.find((i) => i.id === itemId);
        if (!item) return false;

        this.completedIds.add(itemId);
        if (this.activeIllegalItemId === itemId) {
            this.activeIllegalItemId = null;
        }
        this.callbacks.onItemCompleted?.(item, this.completedIds.size, this.config.items.length);

        if (this.completedIds.size >= this.config.items.length) {
            this.finished = true;
            this.callbacks.onWin?.(this.elapsed);
        }
        return true;
    }

    /** 可选激励广告回溯：退回 5 秒并重置老师至安全期 */
    rewindFiveSeconds(): void {
        this.finished = false;
        this.activeIllegalItemId = null;
        this.elapsed = Math.max(0, this.elapsed - 5);
        this.teacher.resetToSafe();
    }

    private findExposedItemByLevel(level: ExposureLevel): string | null {
        const warned = this.teacher.getWarnedHighItemIds();
        // 优先检查已被盯上过的高危物品，且仅检查当前已在桌面上显露（依赖已满足）的物品
        if (level === ExposureLevel.HIGH) {
            const repeat = this.config.items.find(
                (i) =>
                    !this.completedIds.has(i.id) &&
                    i.exposureWhenIncomplete === ExposureLevel.HIGH &&
                    this.canInteractWith(i.id) &&
                    warned.has(i.id)
            );
            if (repeat) return repeat.id;
        }
        const found = this.config.items.find(
            (i) =>
                !this.completedIds.has(i.id) &&
                i.exposureWhenIncomplete === level &&
                this.canInteractWith(i.id)
        );
        return found ? found.id : null;
    }

    update(dt: number): void {
        if (this.finished || this.paused) return;
        this.elapsed += dt;
        if (this.elapsed >= this.config.timeLimit) {
            this.handleFail(FailReason.TIME_OUT, null);
            return;
        }

        const ctx: IInspectionContext = {
            isPerformingIllegalAction: () => this.activeIllegalItemId !== null,
            getActiveItemId: () => this.activeIllegalItemId,
            findHighExposureItemId: () => this.findExposedItemByLevel(ExposureLevel.HIGH),
            findWeakExposureItemId: () => this.findExposedItemByLevel(ExposureLevel.WEAK),
        };

        this.teacher.update(dt, ctx);
    }

    private handleFail(reason: FailReason, itemId: string | null): void {
        if (this.finished) return;
        this.finished = true;
        this.activeIllegalItemId = null;
        const item = itemId ? this.config.items.find((i) => i.id === itemId) : undefined;
        let tip = item?.failTip ?? '被老师当场抓包了！红警倒计时结束前记得松手装乖哦。';
        if (reason === FailReason.CAUGHT_IN_ACTION) {
            tip = `红警结束时手还没松开（正在处理「${item?.name ?? '违禁品'}」），被老师看个正着！`;
        } else if (reason === FailReason.TIME_OUT) {
            tip = '下课铃响了，桌面还没收拾成“三好学生现场”！';
        } else if (reason === FailReason.SUSPICION_FULL) {
            tip = '桌面破绽太多，老师决定站你旁边看你写完这页！';
        }
        this.callbacks.onFail?.(reason, itemId, tip);
    }
}
