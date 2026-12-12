import { AudioClip, AudioSource, Node, resources } from 'cc';

export type SfxKey =
    | 'sfx_footstep'
    | 'sfx_door_creak'
    | 'sfx_heartbeat'
    | 'sfx_tap_lock'
    | 'sfx_paper_fold'
    | 'sfx_plastic_bag'
    | 'sfx_drawer_thud'
    | 'sfx_zipper'
    | 'sfx_wipe_fan'
    | 'sfx_hotpot_boil'
    | 'sfx_cat_meow'
    | 'sfx_shredder'
    | 'sfx_caught_boom'
    | 'sfx_win_bell'
    | 'sfx_tick'
    | 'sfx_combo'
    | 'sfx_wrong'
    | 'bgm_sneak';

export type VoiceKey =
    | 'vo_caught_teacher'
    | 'vo_hotpot'
    | 'vo_dorm'
    | 'vo_boss'
    | 'vo_mom'
    | 'vo_pass';

export type AudioKey = SfxKey | VoiceKey;

const CORE_PRELOAD_KEYS: AudioKey[] = [
    'sfx_tap_lock',
    'sfx_paper_fold',
    'sfx_drawer_thud',
    'sfx_zipper',
    'sfx_plastic_bag',
    'sfx_footstep',
    'sfx_door_creak',
    'sfx_heartbeat',
    'sfx_caught_boom',
    'sfx_win_bell',
    'sfx_tick',
    'sfx_combo',
    'sfx_wrong',
    'bgm_sneak',
];

/**
 * 跨平台音频管理器（Web / 微信小游戏 / 抖音小游戏一套代码）
 * - 支持按需加载与缓存 `assets/resources/audio/<key>` 下的 AudioClip
 * - 支持一次性音效（playSfx）、互斥配音（playVoice）与循环环境/状态音效（startLoopSfx / stopLoopSfx）
 * - 支持静音持久化同步与切后台自动暂停/恢复，符合微信与抖音小游戏审核规范
 */
export class AudioManager {
    private hostNode: Node;
    private sfxSource: AudioSource;
    private voiceSource: AudioSource;
    private loopSources = new Map<SfxKey, AudioSource>();
    private activeLoops = new Map<SfxKey, number>();
    private clipCache = new Map<AudioKey, AudioClip>();
    private loadingSet = new Set<AudioKey>();
    private muted = false;
    private appPaused = false;

    constructor(parentNode: Node, initialMuted = false) {
        this.muted = initialMuted;
        this.hostNode = new Node('AudioManagerHost');
        parentNode.addChild(this.hostNode);

        this.sfxSource = this.hostNode.addComponent(AudioSource);
        this.sfxSource.playOnAwake = false;
        this.sfxSource.loop = false;

        const voiceNode = new Node('VoiceSource');
        this.hostNode.addChild(voiceNode);
        this.voiceSource = voiceNode.addComponent(AudioSource);
        this.voiceSource.playOnAwake = false;
        this.voiceSource.loop = false;
    }

    public preloadCoreAudio(): void {
        for (const key of CORE_PRELOAD_KEYS) {
            this.loadClip(key);
        }
    }

    public isMuted(): boolean {
        return this.muted;
    }

    public setMuted(muted: boolean): void {
        this.muted = muted;
        if (muted) {
            this.stopVoice();
            this.pauseAllLoops();
        } else if (!this.appPaused) {
            this.resumeActiveLoops();
        }
    }

    public setAppPaused(paused: boolean): void {
        this.appPaused = paused;
        if (paused) {
            this.stopVoice();
            this.pauseAllLoops();
        } else if (!this.muted) {
            this.resumeActiveLoops();
        }
    }

    public playSfx(key: SfxKey, volume = 0.85): void {
        if (this.muted || this.appPaused || !this.hostNode.isValid) return;
        this.loadClip(key, (clip) => {
            if (this.muted || this.appPaused || !this.sfxSource.isValid) return;
            try {
                this.sfxSource.playOneShot(clip, Math.max(0, Math.min(1, volume)));
            } catch {
                // 忽略部分浏览器首帧自动播放限制
            }
        });
    }

    public playVoice(key: VoiceKey, volume = 0.95): void {
        if (this.muted || this.appPaused || !this.hostNode.isValid) return;
        this.loadClip(key, (clip) => {
            if (this.muted || this.appPaused || !this.voiceSource.isValid) return;
            try {
                this.voiceSource.stop();
                this.voiceSource.clip = clip;
                this.voiceSource.volume = Math.max(0, Math.min(1, volume));
                this.voiceSource.loop = false;
                this.voiceSource.play();
            } catch {
                // 忽略自动播放限制
            }
        });
    }

    public stopVoice(): void {
        if (!this.voiceSource?.isValid) return;
        try {
            this.voiceSource.stop();
        } catch {
            // ignore
        }
    }

    public startLoopSfx(key: SfxKey, volume = 0.55): void {
        this.activeLoops.set(key, volume);
        if (this.muted || this.appPaused || !this.hostNode.isValid) return;
        this.ensureLoopPlaying(key, volume);
    }

    public stopLoopSfx(key: SfxKey): void {
        this.activeLoops.delete(key);
        const src = this.loopSources.get(key);
        if (src?.isValid) {
            try {
                src.stop();
            } catch {
                // ignore
            }
        }
    }

    public stopAllLoops(): void {
        this.activeLoops.clear();
        this.pauseAllLoops();
    }

    public destroy(): void {
        this.stopVoice();
        this.stopAllLoops();
        this.loopSources.clear();
        if (this.hostNode?.isValid) {
            this.hostNode.destroy();
        }
    }

    private ensureLoopPlaying(key: SfxKey, volume: number): void {
        this.loadClip(key, (clip) => {
            if (!this.activeLoops.has(key) || this.muted || this.appPaused || !this.hostNode.isValid) {
                return;
            }
            let src = this.loopSources.get(key);
            if (!src || !src.isValid) {
                const n = new Node(`Loop_${key}`);
                this.hostNode.addChild(n);
                src = n.addComponent(AudioSource);
                src.playOnAwake = false;
                src.loop = true;
                this.loopSources.set(key, src);
            }
            try {
                src.clip = clip;
                src.volume = Math.max(0, Math.min(1, volume));
                if (!src.playing) {
                    src.play();
                }
            } catch {
                // ignore
            }
        });
    }

    private pauseAllLoops(): void {
        this.loopSources.forEach((src) => {
            if (src?.isValid) {
                try {
                    src.stop();
                } catch {
                    // ignore
                }
            }
        });
    }

    private resumeActiveLoops(): void {
        this.activeLoops.forEach((vol, key) => {
            this.ensureLoopPlaying(key, vol);
        });
    }

    private loadClip(key: AudioKey, onReady?: (clip: AudioClip) => void): void {
        const cached = this.clipCache.get(key);
        if (cached) {
            onReady?.(cached);
            return;
        }
        if (this.loadingSet.has(key) && !onReady) return;
        this.loadingSet.add(key);

        resources.load(`audio/${key}`, AudioClip, (err, clip) => {
            this.loadingSet.delete(key);
            if (!err && clip) {
                this.clipCache.set(key, clip);
                onReady?.(clip);
            }
        });
    }
}
