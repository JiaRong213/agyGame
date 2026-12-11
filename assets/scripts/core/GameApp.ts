import { getLevelConfig } from '../config/LevelConfigs';
import { IPlatformAdapter } from '../config/Types';
import { SaveManager } from './SaveManager';
import { LevelController } from '../gameplay/LevelController';
import { createPlatformAdapter, IPlatformAdConfig } from '../platform/PlatformFactory';

/**
 * Cocos Creator 3.8 场景挂载入口（纯逻辑桥接层）
 * 在 Cocos 编辑器中新建 Component 挂载到 Canvas 节点后，直接委托给此类驱动核心循环与双平台适配。
 */
export class GameApp {
    readonly platform: IPlatformAdapter;
    readonly save: SaveManager;
    private currentLevel: LevelController | null = null;
    private onPauseChange?: (paused: boolean) => void;

    constructor(adConfig: IPlatformAdConfig = {}) {
        this.platform = createPlatformAdapter(adConfig);
        this.save = new SaveManager(this.platform);
        this.platform.onLifecycleChange(
            () => {
                this.currentLevel?.setPaused(true);
                this.onPauseChange?.(true);
            },
            () => {
                this.currentLevel?.setPaused(false);
                this.onPauseChange?.(false);
            }
        );
    }

    setLifecyclePauseListener(cb: (paused: boolean) => void): void {
        this.onPauseChange = cb;
    }

    startLevel(levelId: number): LevelController {
        const cfg = getLevelConfig(levelId);
        this.currentLevel = new LevelController(cfg, {
            onWin: (elapsed) => {
                this.save.recordLevelWin(levelId, elapsed);
            },
        });
        return this.currentLevel;
    }

    getCurrentLevel(): LevelController | null {
        return this.currentLevel;
    }
}
