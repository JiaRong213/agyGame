import { IPlatformAdapter, ISaveData } from '../config/Types';

const SAVE_KEY = 'teacher_behind_me_save_v1';
const CURRENT_VERSION = 1;

export function createDefaultSaveData(): ISaveData {
    return {
        version: CURRENT_VERSION,
        unlockedLevel: 1,
        bestTimeByLevel: {},
        muted: false,
        colorBlindAssist: true,
        tutorialDone: false,
    };
}

export class SaveManager {
    private data: ISaveData;

    constructor(private readonly platform: IPlatformAdapter) {
        this.data = this.load();
    }

    getData(): ISaveData {
        return { ...this.data, bestTimeByLevel: { ...this.data.bestTimeByLevel } };
    }

    recordLevelWin(levelId: number, elapsedSeconds: number): void {
        const rounded = Math.round(elapsedSeconds * 10) / 10;
        const prev = this.data.bestTimeByLevel[levelId];
        if (prev === undefined || rounded < prev) {
            this.data.bestTimeByLevel[levelId] = rounded;
        }
        if (levelId >= this.data.unlockedLevel && levelId < 6) {
            this.data.unlockedLevel = levelId + 1;
        }
        this.data.tutorialDone = true;
        this.persist();
    }

    setMuted(muted: boolean): void {
        this.data.muted = muted;
        this.persist();
    }

    private load(): ISaveData {
        const raw = this.platform.getStorage(SAVE_KEY);
        if (!raw) return createDefaultSaveData();
        try {
            const parsed = JSON.parse(raw) as Partial<ISaveData>;
            return {
                ...createDefaultSaveData(),
                ...parsed,
                version: CURRENT_VERSION,
            };
        } catch {
            return createDefaultSaveData();
        }
    }

    private persist(): void {
        this.platform.setStorage(SAVE_KEY, JSON.stringify(this.data));
    }
}
