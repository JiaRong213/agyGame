import { FailReason, ILevelConfig, PatrolPath, TeacherState } from '../config/Types';

export interface IInspectionContext {
    isPerformingIllegalAction(): boolean;
    getActiveItemId(): string | null;
    findHighExposureItemId(): string | null;
    findWeakExposureItemId(): string | null;
}

export interface ITeacherEvents {
    onStateChange?: (state: TeacherState, path: PatrolPath, duration: number) => void;
    onRedAlertTick?: (remaining: number, total: number) => void;
    onSuspicious?: (itemId: string, suspicionCount: number, maxSuspicion: number, isHighExposure?: boolean) => void;
    onCaught?: (reason: FailReason, itemId: string | null) => void;
}

export class TeacherFSM {
    private state: TeacherState = TeacherState.SAFE_IDLE;
    private stateTimer = 0;
    private stateDuration = 0;
    private currentPath: PatrolPath = 'BACK_DOOR';
    private suspicionCount = 0;
    private hasEvaluatedInspection = false;
    private warnedHighItemIds = new Set<string>();
    private fakeOutUsedThisCycle = false;

    constructor(
        private readonly config: ILevelConfig,
        private readonly events: ITeacherEvents = {},
        private readonly rng: () => number = Math.random
    ) {
        this.enterState(TeacherState.SAFE_IDLE);
    }

    getState(): TeacherState {
        return this.state;
    }

    getCurrentPath(): PatrolPath {
        return this.currentPath;
    }

    getStateTimer(): number {
        return Math.max(0, this.stateTimer);
    }

    getStateDuration(): number {
        return this.stateDuration;
    }

    getSuspicionCount(): number {
        return this.suspicionCount;
    }

    getWarnedHighItemIds(): ReadonlySet<string> {
        return this.warnedHighItemIds;
    }

    resetToSafe(): void {
        this.fakeOutUsedThisCycle = false;
        this.suspicionCount = Math.max(0, this.suspicionCount - 1);
        this.warnedHighItemIds.clear();
        this.enterState(TeacherState.SAFE_IDLE);
    }

    update(dt: number, ctx: IInspectionContext): void {
        if (this.state === TeacherState.CAUGHT) return;

        switch (this.state) {
            case TeacherState.SAFE_IDLE:
                this.stateTimer -= dt;
                if (this.stateTimer <= 0) {
                    this.pickPatrolPath();
                    this.enterState(TeacherState.YELLOW_WARN);
                }
                break;

            case TeacherState.YELLOW_WARN:
                this.stateTimer -= dt;
                if (this.stateTimer <= 0) {
                    this.enterState(TeacherState.RED_ALERT, this.config.redDuration);
                }
                break;

            case TeacherState.RED_ALERT:
                this.stateTimer -= dt;
                this.events.onRedAlertTick?.(Math.max(0, this.stateTimer), this.stateDuration);
                if (this.stateTimer <= 0) {
                    this.enterState(TeacherState.INSPECTING);
                }
                break;

            case TeacherState.INSPECTING:
                // 1. 红警结束后仍在操作违禁动作 -> 立刻判负（核心「红灯停」铁律）
                if (ctx.isPerformingIllegalAction()) {
                    this.triggerCaught(FailReason.CAUGHT_IN_ACTION, ctx.getActiveItemId());
                    return;
                }
                // 2. 首次进入本轮巡视时，进行强/弱暴露博弈评估（避免第一波停手装乖却莫名暴毙）
                if (!this.hasEvaluatedInspection) {
                    this.hasEvaluatedInspection = true;
                    const highId = ctx.findHighExposureItemId();
                    if (highId) {
                        // 同一高危物品连续两轮巡视仍未处理 -> 确认抓包！
                        if (this.warnedHighItemIds.has(highId)) {
                            this.triggerCaught(FailReason.HIGH_EXPOSURE_ITEM, highId);
                            return;
                        }
                        // 首次发现高危物品：标红警告 + 怀疑值激增 +2，若怀疑值爆表则直接抓包
                        this.warnedHighItemIds.add(highId);
                        this.suspicionCount = Math.min(this.config.maxSuspicion, this.suspicionCount + 2);
                        this.events.onSuspicious?.(highId, this.suspicionCount, this.config.maxSuspicion, true);
                        if (this.suspicionCount >= this.config.maxSuspicion) {
                            this.triggerCaught(FailReason.HIGH_EXPOSURE_ITEM, highId);
                            return;
                        }
                    } else {
                        const weakId = ctx.findWeakExposureItemId();
                        if (weakId) {
                            this.suspicionCount = Math.min(this.config.maxSuspicion, this.suspicionCount + 1);
                            this.events.onSuspicious?.(weakId, this.suspicionCount, this.config.maxSuspicion, false);
                            if (this.suspicionCount >= this.config.maxSuspicion) {
                                this.triggerCaught(FailReason.SUSPICION_FULL, weakId);
                                return;
                            }
                        }
                    }
                }
                this.stateTimer -= dt;
                if (this.stateTimer <= 0) {
                    if (!this.fakeOutUsedThisCycle && this.config.fakeOutChance > 0 && this.rng() < this.config.fakeOutChance) {
                        this.fakeOutUsedThisCycle = true;
                        this.enterState(TeacherState.FAKE_LEAVE, 1.35);
                    } else {
                        this.fakeOutUsedThisCycle = false;
                        this.enterState(TeacherState.SAFE_IDLE);
                    }
                }
                break;

            case TeacherState.FAKE_LEAVE:
                this.stateTimer -= dt;
                if (this.stateTimer <= 0) {
                    // 回马枪：短红警 1.8s
                    this.enterState(TeacherState.RED_ALERT, 1.8);
                }
                break;
        }
    }

    private pickPatrolPath(): void {
        const paths = this.config.patrolPaths;
        this.currentPath = paths[Math.floor(this.rng() * paths.length)] ?? 'BACK_DOOR';
    }

    private enterState(next: TeacherState, overrideDuration?: number): void {
        this.state = next;
        this.hasEvaluatedInspection = false;
        switch (next) {
            case TeacherState.SAFE_IDLE: {
                const [min, max] = this.config.safeRange;
                this.stateDuration = overrideDuration ?? (min + this.rng() * (max - min));
                break;
            }
            case TeacherState.YELLOW_WARN:
                this.stateDuration = overrideDuration ?? this.config.yellowDuration;
                break;
            case TeacherState.RED_ALERT:
                this.stateDuration = overrideDuration ?? this.config.redDuration;
                break;
            case TeacherState.INSPECTING:
                this.stateDuration = overrideDuration ?? this.config.inspectDuration;
                break;
            case TeacherState.FAKE_LEAVE:
                this.stateDuration = overrideDuration ?? 1.2;
                break;
            case TeacherState.CAUGHT:
                this.stateDuration = 0;
                break;
        }
        this.stateTimer = this.stateDuration;
        this.events.onStateChange?.(next, this.currentPath, this.stateDuration);
    }

    private triggerCaught(reason: FailReason, itemId: string | null): void {
        this.enterState(TeacherState.CAUGHT);
        this.events.onCaught?.(reason, itemId);
    }
}
