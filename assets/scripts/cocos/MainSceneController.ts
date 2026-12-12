import {
    _decorator,
    Color,
    Component,
    EventTouch,
    Graphics,
    ImageAsset,
    Input,
    input,
    Label,
    Layers,
    Node,
    resources,
    Sprite,
    SpriteFrame,
    Texture2D,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
    view,
} from 'cc';
import { GameApp } from '../core/GameApp';
import { AudioManager, SfxKey, VoiceKey } from '../core/AudioManager';
import { ExposureLevel, FailReason, GestureType, IItemConfig, TeacherState } from '../config/Types';
import { LEVEL_CONFIGS } from '../config/LevelConfigs';
import { LevelController } from '../gameplay/LevelController';

const { ccclass } = _decorator;
const UI_LAYER = Layers.Enum.UI_2D;
const DRAG_LIFT_Y = 42;

interface IUniverseTheme {
    universeTag: string;
    shortTitle: string;
    accentColor: Color;
    bgPath: string;
    bossPath: string;
    handsPath: string;
    bagLabel: string;
    drawerLabel: string;
    trashLabel: string;
    bagShort: string;
    drawerShort: string;
    trashShort: string;
    handsCalmText: string;
    warnBubble: string;
    inspectBubble: string;
    safeBubble: string;
    suspiciousHighPrefix: string;
    failTitle: string;
    failStamp: string;
    failVoice: VoiceKey;
    bossWindowOffsetX?: number;
    bossWindowOffsetY?: number;
    boardOffsetY?: number;
    deskOffsetY?: number;
    swipeShowsOpenBook?: boolean;
    hasHotpotAmbience?: boolean;
}

const UNIVERSE_THEMES: Record<number, IUniverseTheme> = {
    1: {
        universeTag: '🏫 校园 · 1-1',
        shortTitle: '早自习补救战',
        accentColor: new Color(34, 197, 94, 255),
        bgPath: 'textures/bg/bg_campus_wide',
        bossPath: 'textures/boss/boss_teacher_peek',
        handsPath: 'textures/hands/hands_write',
        bagLabel: '🎒 书包',
        drawerLabel: '🗄️ 课桌桌洞（拖入隐藏）',
        trashLabel: '🗑️ 垃圾袋',
        bagShort: '书包',
        drawerShort: '桌洞',
        trashShort: '垃圾袋',
        handsCalmText: '✍️ 装乖态：双手认真写作业',
        warnBubble: '⚠️ 后门玻璃窗有人影靠近！',
        inspectBubble: '👁 班主任正在扫视！双手别动！',
        safeBubble: '✅ 安全期：把桌上违禁品塞进书包 / 桌洞 / 垃圾袋！',
        suspiciousHighPrefix: '🤨 班主任皱眉盯上了',
        failTitle: '交出来！叫家长！',
        failStamp: '叫家长！',
        failVoice: 'vo_caught_teacher',
        swipeShowsOpenBook: true,
    },
    2: {
        universeTag: '🏫 校园 · 1-2',
        shortTitle: '物理课极限摸鱼',
        accentColor: new Color(59, 130, 246, 255),
        bgPath: 'textures/bg/bg_campus_wide',
        bossPath: 'textures/boss/boss_teacher_peek',
        handsPath: 'textures/hands/hands_write',
        bagLabel: '🎒 书包',
        drawerLabel: '🗄️ 课桌桌洞（拖入隐藏）',
        trashLabel: '🗑️ 垃圾袋',
        bagShort: '书包',
        drawerShort: '桌洞',
        trashShort: '垃圾袋',
        handsCalmText: '✍️ 装乖态：双手认真记笔记',
        warnBubble: '⚠️ 讲台与后门脚步声逼近！',
        inspectBubble: '👁 物理老师巡视全班！别动！',
        safeBubble: '✅ 安全期：优先关掉震动手机和小风扇！',
        suspiciousHighPrefix: '🤨 老师听见动静盯上了',
        failTitle: '交出来！叫家长！',
        failStamp: '当场没收！',
        failVoice: 'vo_caught_teacher',
        swipeShowsOpenBook: true,
    },
    3: {
        universeTag: '🔥 晚自习 · 1-3',
        shortTitle: '火锅终极局',
        accentColor: new Color(239, 68, 68, 255),
        bgPath: 'textures/bg/bg_campus_night',
        bossPath: 'textures/boss/boss_teacher_peek',
        handsPath: 'textures/hands/hands_write',
        bagLabel: '🎒 书包',
        drawerLabel: '🗄️ 课桌桌洞（藏火锅）',
        trashLabel: '🗑️ 垃圾袋',
        bagShort: '书包',
        drawerShort: '桌洞',
        trashShort: '垃圾袋',
        handsCalmText: '✍️ 装乖态：双手狂刷晚自习卷',
        warnBubble: '⚠️ 晚自习后门窗外有反光！',
        inspectBubble: '👁 教导主任盯住你了！别动！',
        safeBubble: '✅ 安全期：先扣火锅盖，再长按扇散牛油白烟！',
        suspiciousHighPrefix: '😤 教导主任闻到味盯上了',
        failTitle: '你在桌底下炼丹呢？！',
        failStamp: '全校通报！',
        failVoice: 'vo_hotpot',
        swipeShowsOpenBook: true,
        hasHotpotAmbience: true,
    },
    4: {
        universeTag: '🐱 寝室 · 2-1',
        shortTitle: '宿管突击查违禁',
        accentColor: new Color(245, 158, 11, 255),
        bgPath: 'textures/bg/bg_dorm',
        bossPath: 'textures/boss/boss_dorm_peek',
        handsPath: 'textures/hands/hands_write',
        bagLabel: '🧳 书包/柜子',
        drawerLabel: '🗄️ 书桌暗格（藏电锅/猫）',
        trashLabel: '🗑️ 垃圾袋',
        bagShort: '书包',
        drawerShort: '桌底',
        trashShort: '垃圾袋',
        handsCalmText: '📖 装乖态：端正背四级单词',
        warnBubble: '⚠️ 走廊响起宿管阿姨的脚步声！',
        inspectBubble: '👁 宿管阿姨举手电查寝中！别动！',
        safeBubble: '✅ 安全期：快藏小电锅、吹风机和偷养橘猫！',
        suspiciousHighPrefix: '🔦 宿管手电筒照向了',
        failTitle: '谁屋里煮螺蛳粉呢？！',
        failStamp: '没收通报！',
        failVoice: 'vo_dorm',
        bossWindowOffsetX: -2,
        bossWindowOffsetY: -66,
        boardOffsetY: -8,
        deskOffsetY: -28,
        swipeShowsOpenBook: true,
        hasHotpotAmbience: true,
    },
    5: {
        universeTag: '💼 职场 · 3-1',
        shortTitle: '老板就在我后面',
        accentColor: new Color(99, 102, 241, 255),
        bgPath: 'textures/bg/bg_office',
        bossPath: 'textures/boss/boss_manager_peek',
        handsPath: 'textures/hands/hands_type',
        bagLabel: '💼 通勤包',
        drawerLabel: '🗄️ 办公桌底（藏奶茶）',
        trashLabel: '🗑️ 碎纸机',
        bagShort: '背包',
        drawerShort: '桌底',
        trashShort: '碎纸机',
        handsCalmText: '⌨️ 装乖态：双手疯狂敲报表',
        warnBubble: '⚠️ 玻璃门外出现老板皮鞋声！',
        inspectBubble: '👁 老板正站在背后看你屏幕！别动！',
        safeBubble: '✅ 安全期：秒切 Excel、藏奶茶、便签进碎纸机！',
        suspiciousHighPrefix: '🧐 老板眯眼盯上了',
        failTitle: '小王，今晚留下加班！',
        failStamp: '绩效扣分！',
        failVoice: 'vo_boss',
        bossWindowOffsetX: -6,
        bossWindowOffsetY: -92,
        boardOffsetY: -44,
        deskOffsetY: -30,
        swipeShowsOpenBook: true,
    },
    6: {
        universeTag: '🌙 居家 · 4-1',
        shortTitle: '凌晨两点妈妈查房',
        accentColor: new Color(168, 85, 247, 255),
        bgPath: 'textures/bg/bg_home_night',
        bossPath: 'textures/boss/boss_mom_peek',
        handsPath: 'textures/hands/hands_sleep',
        bagLabel: '🛏️ 枕头底下',
        drawerLabel: '🗄️ 床底暗格（藏掌机）',
        trashLabel: '🗑️ 垃圾袋',
        bagShort: '枕下',
        drawerShort: '床底',
        trashShort: '垃圾袋',
        handsCalmText: '😴 装乖态：拉好被子秒睡打呼',
        warnBubble: '⚠️ 客厅门把手咔哒一声轻响！',
        inspectBubble: '👁 老妈推开门缝查房呢！装睡别动！',
        safeBubble: '✅ 安全期：息屏吹凉发烫手机、塞枕下盖好被子！',
        suspiciousHighPrefix: '👀 老妈借着月光盯上了',
        failTitle: '手机烫不烫手，拿过来！',
        failStamp: '没收手机！',
        failVoice: 'vo_mom',
        bossWindowOffsetX: -2,
        bossWindowOffsetY: -66,
        boardOffsetY: -8,
        deskOffsetY: -28,
        swipeShowsOpenBook: false,
    },
};

interface IRuntimeProp {
    cfg: IItemConfig;
    node: Node;
    spriteNode: Node;
    opacityComp: UIOpacity;
    warnRingNode: Node;
    originPos: Vec3;
    baseTiltDeg: number;
    targetZoneId?: string;
    holdFill?: Graphics;
    holdWidth: number;
    animatingOut: boolean;
    popInTimer: number;
}

interface IFlyOutAnim {
    node: Node;
    startPos: Vec3;
    endPos: Vec3;
    startScale: number;
    endScale: number;
    elapsed: number;
    duration: number;
}

interface IFloatingText {
    node: Node;
    opacity: UIOpacity;
    startY: number;
    elapsed: number;
    duration: number;
}

interface IConfettiPiece {
    node: Node;
    opacity: UIOpacity;
    vx: number;
    vy: number;
    rotSpeed: number;
    elapsed: number;
    duration: number;
}

type ButtonGroup = 'hud' | 'result' | 'levels' | 'splash' | 'age';

interface IClickableBtn {
    node: Node;
    group: ButtonGroup;
    onClick: () => void;
}

/**
 * Cocos Creator 3.8 准上架 1.0 成品主控
 * - 合规开屏（健康游戏忠告 + CADPA 12+ 适龄提示与弹窗）
 * - 全机型安全区/胶囊自适应 + 4 大宇宙像素级对齐（门窗/黑板/桌面/双手）
 * - 8 槽位防重叠 + 依赖链原地变身 + 多态道具实体替换（Excel 大屏 / 封盖火锅 / 伪装词典）
 * - 拖拽防拇指遮挡 + 入区实时绿框吸附 + 连招奖励 + 居中 3-2-1 脉冲倒计时 + 通关彩带
 */
@ccclass('MainSceneController')
export class MainSceneController extends Component {
    private app!: GameApp;
    private audio!: AudioManager;
    private level!: LevelController;
    private currentLevelId = 1;
    private currentTheme: IUniverseTheme = UNIVERSE_THEMES[1];
    private started = false;
    private rewindUsed = false;
    private actingScore = 0;
    private clutchStops = 0;
    private comboCount = 0;
    private comboTimer = 0;
    private lastCountdownSec = -1;
    private animClock = 0;
    private splashAutoTimer = 2.1;

    // 动效与演出状态
    private worldRoot: Node | null = null;
    private bgNode: Node | null = null;
    private boardTextHost: Node | null = null;
    private shakeTimer = 0;
    private shakeDuration = 0.25;
    private shakePower = 0;
    private bossCurrentX = 218;
    private bossCurrentY = 344;
    private bossTargetY = 344;
    private bossVisibleTarget = false;
    private warnedItemIds = new Set<string>();
    private flyAnims: IFlyOutAnim[] = [];
    private floatingTexts: IFloatingText[] = [];
    private confettiPieces: IConfettiPiece[] = [];
    private zoneBounces = new Map<Node, number>();
    private stampAnimTimer = -1;
    private countdownPulseTimer = 0;

    // UI 引用
    private bgSprite: Sprite | null = null;
    private boardTitleLbl: Label | null = null;
    private bossImgNode: Node | null = null;
    private bossSprite: Sprite | null = null;
    private bossOpacity: UIOpacity | null = null;
    private bossBubbleLbl: Label | null = null;
    private bagZoneLbl: Label | null = null;
    private drawerZoneLbl: Label | null = null;
    private trashZoneLbl: Label | null = null;
    private levelBtnLbl: Label | null = null;
    private muteBtnLbl: Label | null = null;
    private progressLbl: Label | null = null;
    private timerLbl: Label | null = null;
    private scoreLbl: Label | null = null;
    private radarNode: Node | null = null;
    private radarStatusLbl: Label | null = null;
    private radarTimerLbl: Label | null = null;
    private radarBgGfx: Graphics | null = null;
    private suspNode: Node | null = null;
    private suspicionGfx: Graphics | null = null;
    private suspicionLbl: Label | null = null;
    private vignetteOp: UIOpacity | null = null;
    private toastNode: Node | null = null;
    private toastLbl: Label | null = null;
    private toastTimer = 0;
    private countdownNode: Node | null = null;
    private countdownLbl: Label | null = null;
    private firstTapHintNode: Node | null = null;

    // 底部第一人称卡通双手
    private handsRoot: Node | null = null;
    private handsBaseY = -588;
    private handsArtNode: Node | null = null;
    private handsArtSprite: Sprite | null = null;
    private handsFallbackNode: Node | null = null;
    private handsRightFallback: Node | null = null;
    private handsCaptionLbl: Label | null = null;
    private handsOp: UIOpacity | null = null;
    private isIllegalPose = false;

    // 课桌与实物交互层
    private deskRoot: Node | null = null;
    private fxRoot: Node | null = null;
    private openBookNode: Node | null = null;
    private disguisePropNodes: Node[] = [];
    private dropZones = new Map<string, Node>();
    private highlightedZone: Node | null = null;
    private highlightBorderGfx: Graphics | null = null;
    private highlightInRange = false;
    private runtimeProps: IRuntimeProp[] = [];
    private clickableButtons: IClickableBtn[] = [];
    private activeProp: IRuntimeProp | null = null;
    private dragStartUI = new Vec2();
    private propStartPos = new Vec3();
    private isHolding = false;

    // 结算弹窗
    private modalRoot: Node | null = null;
    private modalBossNode: Node | null = null;
    private modalBossSprite: Sprite | null = null;
    private modalStampNode: Node | null = null;
    private modalStampGfx: Graphics | null = null;
    private modalStampLbl: Label | null = null;
    private modalGradeLbl: Label | null = null;
    private modalTitleLbl: Label | null = null;
    private modalDescLbl: Label | null = null;
    private modalNextBtn: Node | null = null;
    private modalRewindBtn: Node | null = null;

    // 4 大宇宙选关面板 + 合规开屏 + 12+ 适龄弹窗
    private levelSelectRoot: Node | null = null;
    private levelPanelSubLbl: Label | null = null;
    private levelCardSubLabels = new Map<number, Label>();
    private levelCardBgGfx = new Map<number, Graphics>();
    private splashRoot: Node | null = null;
    private ageModalRoot: Node | null = null;

    protected onLoad(): void {
        this.app = new GameApp({});
        this.audio = new AudioManager(this.node, this.app.save.getData().muted);
        this.audio.preloadCoreAudio();
        this.app.setLifecyclePauseListener((paused) => this.audio.setAppPaused(paused));
        this.buildSceneUI();
        this.applySafeArea();
        this.bindGlobalInput();
        this.loadLevel(1);
    }

    protected onDestroy(): void {
        this.audio?.destroy();
        input.off(Input.EventType.TOUCH_START, this.onGlobalTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onGlobalTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onGlobalTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onGlobalTouchEnd, this);
    }

    private bindGlobalInput(): void {
        input.on(Input.EventType.TOUCH_START, this.onGlobalTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onGlobalTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onGlobalTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onGlobalTouchEnd, this);
    }

    private touchToCanvasLocal(event: EventTouch): Vec3 {
        const uiLoc = event.getUILocation();
        const vis = view.getVisibleSize();
        return new Vec3(uiLoc.x - vis.width * 0.5, uiLoc.y - vis.height * 0.5, 0);
    }

    private hitTestNode(node: Node, canvasLocal: Vec3, pad = 14): boolean {
        if (!node.activeInHierarchy) return false;
        const ut = node.getComponent(UITransform);
        if (!ut) return false;
        let wx = node.position.x;
        let wy = node.position.y;
        let p = node.parent;
        while (p && p !== this.node) {
            wx += p.position.x;
            wy += p.position.y;
            p = p.parent;
        }
        const hw = ut.width * 0.5 + pad;
        const hh = ut.height * 0.5 + pad;
        return (
            canvasLocal.x >= wx - hw &&
            canvasLocal.x <= wx + hw &&
            canvasLocal.y >= wy - hh &&
            canvasLocal.y <= wy + hh
        );
    }

    private getTopInteractiveGroup(): ButtonGroup {
        if (this.ageModalRoot?.active) return 'age';
        if (this.splashRoot?.active) return 'splash';
        if (this.levelSelectRoot?.active) return 'levels';
        if (this.modalRoot?.active) return 'result';
        return 'hud';
    }

    private onGlobalTouchStart(event: EventTouch): void {
        const pt = this.touchToCanvasLocal(event);
        const activeGroup = this.getTopInteractiveGroup();

        for (let i = this.clickableButtons.length - 1; i >= 0; i--) {
            const btn = this.clickableButtons[i];
            if (btn.group !== activeGroup) continue;
            if (btn.node.activeInHierarchy && this.hitTestNode(btn.node, pt, 8)) {
                btn.onClick();
                return;
            }
        }
        // 点击开屏任意空白处也可快速进入游戏
        if (activeGroup === 'splash') {
            this.dismissSplash();
            return;
        }
        if (activeGroup !== 'hud') return;

        // 检测桌面实物道具
        for (let i = this.runtimeProps.length - 1; i >= 0; i--) {
            const rp = this.runtimeProps[i];
            if (!rp.node.active || rp.animatingOut) continue;
            if (!this.hitTestNode(rp.node, pt, 18)) continue;

            if (!this.started) {
                this.started = true;
                if (this.firstTapHintNode) this.firstTapHintNode.active = false;
                this.showToast('⏱ 开演！红警 3 秒内必须松手装乖！');
                this.audio.startLoopSfx('bgm_sneak', 0.24);
                if (this.currentTheme.hasHotpotAmbience) {
                    this.audio.startLoopSfx('sfx_hotpot_boil', 0.38);
                }
            }
            if (!this.level.canInteractWith(rp.cfg.id)) {
                this.showToast('请先收走前面的前置物品！');
                return;
            }

            this.activeProp = rp;
            this.dragStartUI.set(pt.x, pt.y);
            this.propStartPos.set(rp.node.position);
            this.level.setActiveIllegalAction(rp.cfg.id);
            this.setHandsIllegal(true, rp.cfg.name);

            if (rp.cfg.gesture === GestureType.TAP) {
                this.finishProp(rp);
                return;
            }
            if (rp.cfg.gesture === GestureType.HOLD) {
                this.isHolding = true;
                this.audio.startLoopSfx('sfx_wipe_fan', 0.65);
                return;
            }
            if (rp.cfg.name.includes('猫')) {
                this.audio.playSfx('sfx_cat_meow', 0.9);
            }
            rp.node.setScale(1.18, 1.18, 1);
            rp.node.setSiblingIndex(rp.node.parent!.children.length - 1);
            if (rp.cfg.gesture === GestureType.DRAG) {
                // 拖拽防拇指遮挡：拿起时顺滑上移 42px
                rp.node.setPosition(this.propStartPos.x, this.propStartPos.y + DRAG_LIFT_Y, 0);
                this.highlightTargetZone(rp.targetZoneId, false);
            }
            return;
        }
    }

    private onGlobalTouchMove(event: EventTouch): void {
        if (!this.activeProp || this.isHolding) return;
        const pt = this.touchToCanvasLocal(event);
        const dx = pt.x - this.dragStartUI.x;
        const dy = pt.y - this.dragStartUI.y;

        if (this.activeProp.cfg.gesture === GestureType.SWIPE) {
            const clampedX = Math.max(-20, Math.min(84, dx));
            this.activeProp.node.setPosition(this.propStartPos.x + clampedX, this.propStartPos.y, 0);
            if (dx > 46) {
                this.finishProp(this.activeProp);
            }
            return;
        }
        if (this.activeProp.cfg.gesture === GestureType.DRAG) {
            this.activeProp.node.setPosition(this.propStartPos.x + dx, this.propStartPos.y + dy + DRAG_LIFT_Y, 0);
            // 实时检测是否已进入目标收纳区，进入后边框变亮绿色给磁吸反馈
            const targetKey = this.activeProp.targetZoneId ?? 'ZONE_DRAWER';
            const zone = this.dropZones.get(targetKey) ?? this.dropZones.get('ZONE_DRAWER');
            const liftedPt = new Vec3(pt.x, pt.y + DRAG_LIFT_Y * 0.5, 0);
            const inRange = Boolean(zone && (this.hitTestNode(zone, pt, 52) || this.hitTestNode(zone, liftedPt, 46)));
            if (inRange !== this.highlightInRange) {
                this.updateTargetZoneHighlightState(inRange);
            }
        }
    }

    private onGlobalTouchEnd(event: EventTouch): void {
        if (!this.activeProp) return;
        const rp = this.activeProp;
        const wasHolding = this.isHolding;
        this.activeProp = null;
        this.isHolding = false;

        if (this.level.teacher.getState() === TeacherState.RED_ALERT && this.level.teacher.getStateTimer() <= 0.78) {
            this.clutchStops += 1;
            this.actingScore += 25;
            this.audio.playSfx('sfx_combo', 0.85);
            this.spawnFloatingText('⚡ 刀尖舔血 +25!', rp.node.position.x, rp.node.position.y + 42, new Color(253, 224, 71, 255));
            this.showToast('⚡ 刀尖舔血！极限停手 +25');
        }

        this.level.setActiveIllegalAction(null);
        this.setHandsIllegal(false);
        this.clearTargetZoneHighlight();
        this.audio.stopLoopSfx('sfx_wipe_fan');

        if (wasHolding) {
            rp.spriteNode.setPosition(0, 6, 0);
            return;
        }

        rp.node.setScale(1, 1, 1);
        if (rp.cfg.gesture === GestureType.DRAG) {
            const pt = this.touchToCanvasLocal(event);
            const liftedPt = new Vec3(pt.x, pt.y + DRAG_LIFT_Y * 0.5, 0);
            const targetKey = rp.targetZoneId ?? 'ZONE_DRAWER';
            const zone = this.dropZones.get(targetKey) ?? this.dropZones.get('ZONE_DRAWER');
            if (zone && (this.hitTestNode(zone, pt, 54) || this.hitTestNode(zone, liftedPt, 48))) {
                this.finishProp(rp, zone);
                return;
            }
            const uniqueZones = new Set(this.dropZones.values());
            for (const z of uniqueZones) {
                if (z !== zone && (this.hitTestNode(z, pt, 26) || this.hitTestNode(z, liftedPt, 26))) {
                    this.audio.playSfx('sfx_wrong', 0.8);
                    this.zoneBounces.set(z, 0.2);
                    this.showToast(`放错啦！请拖到【${this.getZoneDisplayName(targetKey)}】`);
                    break;
                }
            }
        }
        rp.node.setPosition(rp.originPos);
    }

    private finishProp(rp: IRuntimeProp, droppedZone?: Node): void {
        this.activeProp = null;
        this.isHolding = false;
        this.clearTargetZoneHighlight();
        this.audio.stopLoopSfx('sfx_wipe_fan');
        rp.animatingOut = true;
        this.warnedItemIds.delete(rp.cfg.id);
        this.actingScore += 10;

        // 连招系统：2.8 秒内连续完成多个道具触发连招加分！
        if (this.comboTimer > 0) {
            this.comboCount += 1;
        } else {
            this.comboCount = 1;
        }
        this.comboTimer = 2.8;

        if (rp.cfg.id === 'L3_01' || rp.cfg.id === 'L4_01') {
            this.audio.stopLoopSfx('sfx_hotpot_boil');
        }
        this.playPropCompleteSfx(rp.cfg);

        const deskY = this.currentTheme.deskOffsetY ?? 0;
        if (this.comboCount >= 2) {
            const bonus = Math.min(25, this.comboCount * 5);
            this.actingScore += bonus;
            this.audio.playSfx('sfx_combo', 0.72);
            this.spawnFloatingText(
                `🔥 连招 x${this.comboCount} +${10 + bonus}!`,
                rp.node.position.x,
                rp.node.position.y + deskY + 38,
                new Color(253, 224, 71, 255)
            );
        } else {
            this.spawnFloatingText(`+10 ✨`, rp.node.position.x, rp.node.position.y + deskY + 34, new Color(134, 239, 172, 255));
        }

        // 多态伪装实体：切 Excel 显示器 / 切错题词典手机在桌面原地留下伪装好物！
        if (rp.cfg.id === 'L5_01') {
            this.spawnDisguiseProp('textures/props/prop_monitor_excel', rp.originPos.x, rp.originPos.y + 6, 82);
        } else if (rp.cfg.id === 'L3_05') {
            this.spawnDisguiseProp('textures/props/prop_phone_dict', rp.originPos.x, rp.originPos.y + 6, 76);
        }

        // 飞入收纳区 / 弹出消失动效
        const endPos = droppedZone
            ? new Vec3(droppedZone.position.x, droppedZone.position.y, 0)
            : new Vec3(rp.node.position.x, rp.node.position.y + 18, 0);
        this.flyAnims.push({
            node: rp.node,
            startPos: new Vec3(rp.node.position),
            endPos,
            startScale: droppedZone ? 1.12 : 1.22,
            endScale: 0.12,
            elapsed: 0,
            duration: droppedZone ? 0.18 : 0.14,
        });
        if (droppedZone) {
            this.zoneBounces.set(droppedZone, 0.24);
        }

        // 右滑完成：校园/寝室/职场显示摊开课本，居家第 6 关拉好被子给底部双手回弹（绝不在床上冒课本！）
        if (rp.cfg.gesture === GestureType.SWIPE) {
            if (this.currentTheme.swipeShowsOpenBook && this.openBookNode) {
                this.openBookNode.active = true;
                this.zoneBounces.set(this.openBookNode, 0.24);
            } else if (this.handsArtNode) {
                this.zoneBounces.set(this.handsArtNode, 0.26);
                this.showToast('😴 被子拉好啦！完美装睡姿态！');
            }
        }

        const prevVisible = new Set(
            this.runtimeProps.filter((p) => p.node.active && !p.animatingOut).map((p) => p.cfg.id)
        );
        this.level.completeItem(rp.cfg.id);
        this.setHandsIllegal(false);
        this.refreshPropVisibility(prevVisible);
        this.refreshHud();
    }

    private spawnDisguiseProp(texPath: string, x: number, y: number, size: number): void {
        if (!this.deskRoot) return;
        const n = new Node('DisguiseProp');
        n.layer = UI_LAYER;
        n.addComponent(UITransform).setContentSize(size, size);
        n.setPosition(x, y, 0);
        const sp = n.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadSpriteFrame(texPath, sp);
        this.deskRoot.addChild(n);
        this.disguisePropNodes.push(n);
        this.zoneBounces.set(n, 0.24);
    }

    private playPropCompleteSfx(item: IItemConfig): void {
        let key: SfxKey = 'sfx_tap_lock';
        if (item.gesture === GestureType.TAP) {
            if (item.name.includes('纸条')) key = 'sfx_paper_fold';
            else if (item.name.includes('火锅') || item.name.includes('电锅')) key = 'sfx_drawer_thud';
            else key = 'sfx_tap_lock';
        } else if (item.gesture === GestureType.SWIPE) {
            key = item.name.includes('拉链') ? 'sfx_zipper' : 'sfx_paper_fold';
        } else if (item.gesture === GestureType.DRAG) {
            if (item.targetZoneId === 'ZONE_BAG' || item.targetZoneId === 'ZONE_POUCH') {
                key = 'sfx_zipper';
            } else if (item.targetZoneId === 'ZONE_TRASH') {
                key = this.currentLevelId === 5 ? 'sfx_shredder' : 'sfx_plastic_bag';
            } else {
                key = 'sfx_drawer_thud';
            }
        } else if (item.gesture === GestureType.HOLD) {
            key = 'sfx_tap_lock';
        }
        this.audio.playSfx(key, 0.85);
    }

    private buildSceneUI(): void {
        const root = this.node;
        const rootUt = root.getComponent(UITransform) || root.addComponent(UITransform);
        rootUt.setContentSize(750, 1334);

        this.worldRoot = new Node('WorldRoot');
        this.worldRoot.layer = UI_LAYER;
        this.worldRoot.addComponent(UITransform).setContentSize(750, 1334);
        root.addChild(this.worldRoot);

        // 1. 拉远全桌视角主背景（全面屏自动等比覆盖，零黑边）
        const bgFallback = this.makeRectNode('BgFallback', 900, 1800, new Color(243, 234, 214, 255), false);
        this.worldRoot.addChild(bgFallback);

        this.bgNode = new Node('BgWideSprite');
        this.bgNode.layer = UI_LAYER;
        this.bgNode.addComponent(UITransform).setContentSize(750, 1334);
        this.bgSprite = this.bgNode.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.worldRoot.addChild(this.bgNode);

        // 2. 左上角黑板/看板关卡标题
        this.boardTextHost = new Node('BoardTextHost');
        this.boardTextHost.layer = UI_LAYER;
        this.boardTextHost.addComponent(UITransform).setContentSize(310, 200);
        this.boardTextHost.setPosition(-205, 412, 0);
        this.worldRoot.addChild(this.boardTextHost);
        this.boardTitleLbl = this.addLabel(
            this.boardTextHost,
            'BoardLbl',
            '1-1 早自习补救战\n红警3秒内松手装乖！',
            22,
            new Color(245, 255, 245, 245),
            295,
            180
        );

        // 3. 巡视者探头透明 PNG
        this.bossImgNode = new Node('BossWindowSprite');
        this.bossImgNode.layer = UI_LAYER;
        this.bossImgNode.addComponent(UITransform).setContentSize(142, 156);
        this.bossImgNode.setPosition(218, 344, 0);
        this.bossImgNode.active = false;
        this.bossOpacity = this.bossImgNode.addComponent(UIOpacity);
        this.bossOpacity.opacity = 0;
        this.bossSprite = this.bossImgNode.addComponent(Sprite);
        this.bossSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.worldRoot.addChild(this.bossImgNode);

        // 巡视者台词气泡
        const bubble = this.makeRectNode('BossBubble', 584, 48, new Color(255, 253, 247, 240));
        bubble.setPosition(0, 118, 0);
        this.worldRoot.addChild(bubble);
        this.bossBubbleLbl = this.addLabel(
            bubble,
            'BubbleLbl',
            '👆 点桌上红标高危物品开演，或点左上角切换4大宇宙！',
            20,
            new Color(43, 33, 24, 255),
            556,
            42
        );

        // 4. 课桌与左右悬挂物交互层
        this.deskRoot = new Node('DeskRoot');
        this.deskRoot.layer = UI_LAYER;
        this.deskRoot.addComponent(UITransform).setContentSize(750, 760);
        this.worldRoot.addChild(this.deskRoot);

        const bagRes = this.makeSpriteDropZone('ZONE_BAG', 'textures/props/zone_bag', '🎒 书包', -242, -276, 138, 156, new Color(29, 78, 216, 235));
        const bagZone = bagRes.node;
        this.bagZoneLbl = bagRes.label;

        const trashRes = this.makeSpriteDropZone('ZONE_TRASH', 'textures/props/zone_trash', '🗑️ 垃圾袋', 242, -280, 132, 154, new Color(71, 85, 105, 235));
        const trashZone = trashRes.node;
        this.trashZoneLbl = trashRes.label;

        const drawerZone = new Node('ZONE_DRAWER');
        drawerZone.layer = UI_LAYER;
        drawerZone.addComponent(UITransform).setContentSize(354, 78);
        drawerZone.setPosition(0, -234, 0);
        const dg = drawerZone.addComponent(Graphics);
        dg.fillColor = new Color(35, 20, 10, 78);
        dg.roundRect(-177, -39, 354, 78, 10);
        dg.fill();
        this.drawerZoneLbl = this.addLabel(drawerZone, 'DrawerLbl', '🗄️ 课桌桌洞（拖入隐藏）', 19, new Color(254, 243, 199, 240), 332, 42);

        this.deskRoot.addChild(bagZone);
        this.deskRoot.addChild(drawerZone);
        this.deskRoot.addChild(trashZone);
        this.dropZones.set('ZONE_BAG', bagZone);
        this.dropZones.set('ZONE_POUCH', bagZone);
        this.dropZones.set('ZONE_DRAWER', drawerZone);
        this.dropZones.set('ZONE_BOOK_COVER', drawerZone);
        this.dropZones.set('ZONE_CENTER', drawerZone);
        this.dropZones.set('ZONE_TRASH', trashZone);

        // 摊开的课本实物占位
        this.openBookNode = new Node('OpenBookSprite');
        this.openBookNode.layer = UI_LAYER;
        this.openBookNode.addComponent(UITransform).setContentSize(118, 118);
        this.openBookNode.setPosition(0, -98, 0);
        this.openBookNode.active = false;
        const bookSp = this.openBookNode.addComponent(Sprite);
        bookSp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadSpriteFrame('textures/props/prop_book_open', bookSp);
        this.deskRoot.addChild(this.openBookNode);

        // 第一关首点引导跳动气泡
        this.firstTapHintNode = this.makeRectNode('FirstTapHint', 158, 36, new Color(253, 224, 71, 250));
        this.firstTapHintNode.setPosition(-124, 26, 0);
        this.addLabel(this.firstTapHintNode, 'HintLbl', '👇 点我息屏！', 18, new Color(43, 33, 24, 255), 148, 30);
        this.deskRoot.addChild(this.firstTapHintNode);

        // 漂浮得分与彩带特效层
        this.fxRoot = new Node('FxRoot');
        this.fxRoot.layer = UI_LAYER;
        this.fxRoot.addComponent(UITransform).setContentSize(750, 1334);
        this.worldRoot.addChild(this.fxRoot);

        // 5. 底部第一人称卡通双手
        this.buildCartoonHands(this.worldRoot);

        // 6. 红警四周脉冲红框 + 居中 3-2-1 紧急倒计时大字
        const vig = new Node('DangerVignette');
        vig.layer = UI_LAYER;
        vig.addComponent(UITransform).setContentSize(750, 1334);
        const vg = vig.addComponent(Graphics);
        vg.strokeColor = new Color(239, 68, 68, 255);
        vg.lineWidth = 26;
        vg.rect(-362, -654, 724, 1308);
        vg.stroke();
        this.vignetteOp = vig.addComponent(UIOpacity);
        this.vignetteOp.opacity = 0;
        root.addChild(vig);

        this.countdownNode = this.makeRectNode('RedCountdown', 176, 86, new Color(220, 38, 38, 232));
        this.countdownNode.setPosition(0, 34, 0);
        this.countdownNode.active = false;
        this.countdownLbl = this.addLabel(this.countdownNode, 'CdLbl', '3', 52, Color.WHITE, 160, 74);
        root.addChild(this.countdownNode);

        // 7. 顶部安全区 HUD
        const hudBg = this.makeRectNode('HudLeft', 400, 56, new Color(255, 253, 247, 244));
        hudBg.setPosition(-155, 610, 0);
        root.addChild(hudBg);
        this.progressLbl = this.addLabel(hudBg, 'ProgLbl', '📚 0/8', 21, new Color(43, 33, 24, 255), 125, 42, -130, 0);
        this.timerLbl = this.addLabel(hudBg, 'TimeLbl', '⏱ 55s', 21, new Color(185, 28, 28, 255), 115, 42, -5, 0);
        this.scoreLbl = this.addLabel(hudBg, 'ScoreLbl', '🎭 0', 21, new Color(21, 128, 61, 255), 105, 42, 120, 0);

        const levelBtn = this.makeButton(
            'LevelSelectBtn',
            '🗺️ 4大宇宙(1/6)',
            -242,
            548,
            222,
            44,
            new Color(253, 224, 71, 255),
            new Color(43, 33, 24, 255),
            'hud',
            () => {
                this.audio.playSfx('sfx_tap_lock', 0.75);
                this.openLevelSelect();
            }
        );
        this.levelBtnLbl = levelBtn.getChildByName('BtnLbl')?.getComponent(Label) ?? null;
        root.addChild(levelBtn);

        const muteText = this.audio.isMuted() ? '🔇 静音' : '🔊 音效';
        const muteBtn = this.makeButton(
            'MuteBtn',
            muteText,
            -60,
            548,
            124,
            44,
            new Color(255, 253, 247, 245),
            new Color(43, 33, 24, 255),
            'hud',
            () => {
                const nextMuted = !this.audio.isMuted();
                this.audio.setMuted(nextMuted);
                this.app.save.setMuted(nextMuted);
                if (this.muteBtnLbl) {
                    this.muteBtnLbl.string = nextMuted ? '🔇 静音' : '🔊 音效';
                }
                if (!nextMuted) {
                    this.audio.playSfx('sfx_tap_lock', 0.75);
                }
                this.showToast(nextMuted ? '🔇 已开启静音模式' : '🔊 音效与配音已开启');
            }
        );
        this.muteBtnLbl = muteBtn.getChildByName('BtnLbl')?.getComponent(Label) ?? null;
        root.addChild(muteBtn);

        // 8. 右上角双模预警仪 + 怀疑值条
        this.radarNode = new Node('RadarHud');
        this.radarNode.layer = UI_LAYER;
        this.radarNode.addComponent(UITransform).setContentSize(220, 86);
        this.radarNode.setPosition(232, 594, 0);
        this.radarBgGfx = this.radarNode.addComponent(Graphics);
        this.drawRadarCard(new Color(220, 252, 231, 248));
        root.addChild(this.radarNode);
        this.radarStatusLbl = this.addLabel(this.radarNode, 'RadarSt', '● 安全', 22, new Color(21, 128, 61, 255), 204, 36, 0, 18);
        this.radarTimerLbl = this.addLabel(this.radarNode, 'RadarTm', '点高危开局', 19, new Color(43, 33, 24, 255), 204, 32, 0, -19);

        this.suspNode = new Node('SuspicionBar');
        this.suspNode.layer = UI_LAYER;
        this.suspNode.addComponent(UITransform).setContentSize(220, 30);
        this.suspNode.setPosition(232, 530, 0);
        this.suspicionGfx = this.suspNode.addComponent(Graphics);
        this.suspicionLbl = this.addLabel(this.suspNode, 'SuspLbl', '👁 怀疑 0/5', 15, new Color(43, 33, 24, 255), 208, 24, 0, 0);
        root.addChild(this.suspNode);

        // 9. 高对比度深色胶囊 Toast
        this.toastNode = this.makeRectNode('Toast', 560, 48, new Color(43, 33, 24, 238));
        this.toastNode.setPosition(0, 62, 0);
        this.toastNode.active = false;
        root.addChild(this.toastNode);
        this.toastLbl = this.addLabel(this.toastNode, 'ToastLbl', '', 21, new Color(254, 240, 138, 255), 530, 40);

        // 10. 弹窗层（结算弹窗 -> 4大宇宙选关 -> 合规开屏 -> CADPA 12+ 适龄说明）
        this.buildResultModal(root);
        this.buildLevelSelectModal(root);
        this.buildComplianceSplash(root);
        this.buildAgeRatingModal(root);
    }

    private buildComplianceSplash(root: Node): void {
        this.splashRoot = this.makeRectNode('ComplianceSplash', 900, 1800, new Color(24, 20, 16, 242), false);
        this.splashRoot.active = true;
        root.addChild(this.splashRoot);

        const card = this.makeRectNode('SplashCard', 640, 740, new Color(255, 253, 247, 255));
        this.splashRoot.addChild(card);

        // 顶部 CADPA 12+ 适龄徽章按钮
        const ageBadge = this.makeButton(
            'SplashAgeBadge',
            'CADPA 12+',
            224,
            312,
            136,
            46,
            new Color(34, 197, 94, 255),
            Color.WHITE,
            'splash',
            () => {
                this.audio.playSfx('sfx_tap_lock', 0.7);
                this.openAgeModal();
            }
        );
        card.addChild(ageBadge);

        this.addLabel(card, 'SplashTag', '🎭 校园 · 寝室 · 职场 · 居家 4大宇宙', 20, new Color(180, 83, 9, 255), 540, 36, 0, 232);
        this.addLabel(card, 'SplashTitle', '《老师就在我后面》', 44, new Color(43, 33, 24, 255), 580, 64, 0, 168);
        this.addLabel(card, 'SplashSub', '红警 3 秒极限松手装乖 · 零强制弹窗广告', 22, new Color(21, 128, 61, 255), 560, 38, 0, 108);

        // 健康游戏忠告规范区
        const adviceBox = this.makeRectNode('HealthAdviceBox', 560, 230, new Color(248, 250, 252, 255));
        adviceBox.setPosition(0, -48, 0);
        card.addChild(adviceBox);
        this.addLabel(adviceBox, 'AdviceHdr', '健康游戏忠告', 24, new Color(30, 41, 59, 255), 520, 36, 0, 78);
        this.addLabel(
            adviceBox,
            'AdviceBody',
            '抵制不良游戏，拒绝盗版游戏。\n注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。\n合理安排时间，享受健康生活。',
            22,
            new Color(71, 85, 105, 255),
            520,
            148,
            0,
            -18
        );

        const startBtn = this.makeButton(
            'SplashStartBtn',
            '▶ 进入早自习现场',
            0,
            -232,
            460,
            72,
            new Color(249, 115, 22, 255),
            Color.WHITE,
            'splash',
            () => this.dismissSplash()
        );
        card.addChild(startBtn);

        this.addLabel(card, 'SplashFoot', '本游戏适用年满 12 周岁及以上用户 · 点击任意处快速开始', 17, new Color(148, 163, 184, 255), 560, 30, 0, -310);
    }

    private dismissSplash(): void {
        if (!this.splashRoot?.active) return;
        this.splashRoot.active = false;
        this.splashAutoTimer = -1;
        this.audio.playSfx('sfx_tap_lock', 0.75);
    }

    private buildAgeRatingModal(root: Node): void {
        this.ageModalRoot = this.makeRectNode('AgeRatingModal', 900, 1800, new Color(15, 23, 42, 228), false);
        this.ageModalRoot.active = false;
        root.addChild(this.ageModalRoot);

        const panel = this.makeRectNode('AgePanel', 630, 680, new Color(255, 253, 247, 255));
        this.ageModalRoot.addChild(panel);

        this.addLabel(panel, 'AgeTitle', 'CADPA 适龄提示（12+）', 30, new Color(21, 128, 61, 255), 560, 48, 0, 278);
        this.addLabel(
            panel,
            'AgeBody',
            '1. 本游戏为 2D 卡通喜剧休闲益智小游戏，画面明快幽默，不含血腥暴力、恐怖惊悚或不良诱导内容，适用于年满 12 周岁及以上的用户。\n\n2. 本游戏无任何内购付费系统，所有 4 大宇宙 6 个关卡均可免费完整体验；坚持零强制弹窗广告原则，仅在失败页提供玩家主动选择的激励回溯。\n\n3. 存档仅保存在本地设备，不收集个人敏感隐私信息。请合理安排时间，适度游戏益脑。',
            20,
            new Color(51, 65, 85, 255),
            550,
            410,
            0,
            26
        );

        const okBtn = this.makeButton('AgeCloseBtn', '我知道了', 0, -252, 360, 64, new Color(34, 197, 94, 255), Color.WHITE, 'age', () => {
            this.audio.playSfx('sfx_tap_lock', 0.7);
            if (this.ageModalRoot) this.ageModalRoot.active = false;
        });
        panel.addChild(okBtn);
    }

    private openAgeModal(): void {
        if (this.ageModalRoot) this.ageModalRoot.active = true;
    }

    private makeSpriteDropZone(
        name: string,
        texPath: string,
        labelText: string,
        x: number,
        y: number,
        w: number,
        h: number,
        badgeColor: Color
    ): { node: Node; label: Label } {
        const container = new Node(name);
        container.layer = UI_LAYER;
        container.addComponent(UITransform).setContentSize(w, h);
        container.setPosition(x, y, 0);

        const spNode = new Node('ZoneSprite');
        spNode.layer = UI_LAYER;
        spNode.addComponent(UITransform).setContentSize(w, h);
        const sp = spNode.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        container.addChild(spNode);
        this.loadSpriteFrame(texPath, sp);

        const badge = this.makeRectNode('ZoneBadge', 132, 30, badgeColor);
        badge.setPosition(0, -h * 0.5 - 12, 0);
        const label = this.addLabel(badge, 'ZoneLbl', labelText, 17, Color.WHITE, 126, 26);
        container.addChild(badge);
        return { node: container, label };
    }

    private buildCartoonHands(parent: Node): void {
        this.handsRoot = new Node('HandsRoot');
        this.handsRoot.layer = UI_LAYER;
        this.handsRoot.addComponent(UITransform).setContentSize(750, 180);
        this.handsRoot.setPosition(0, this.handsBaseY, 0);
        this.handsOp = this.handsRoot.addComponent(UIOpacity);
        parent.addChild(this.handsRoot);

        this.handsArtNode = new Node('HandsArtSprite');
        this.handsArtNode.layer = UI_LAYER;
        this.handsArtNode.addComponent(UITransform).setContentSize(420, 210);
        this.handsArtNode.setPosition(0, 12, 0);
        this.handsArtSprite = this.handsArtNode.addComponent(Sprite);
        this.handsArtSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.handsRoot.addChild(this.handsArtNode);

        this.handsFallbackNode = new Node('HandsFallback');
        this.handsFallbackNode.layer = UI_LAYER;
        this.handsRoot.addChild(this.handsFallbackNode);

        const left = new Node('LeftHand');
        left.layer = UI_LAYER;
        left.setPosition(-215, -24, 0);
        const lg = left.addComponent(Graphics);
        lg.fillColor = new Color(251, 213, 181, 255);
        lg.strokeColor = new Color(43, 33, 24, 255);
        lg.lineWidth = 5;
        lg.roundRect(-50, -18, 100, 74, 30); lg.fill(); lg.stroke();
        lg.fillColor = new Color(29, 78, 216, 255);
        lg.roundRect(-58, -64, 116, 56, 14); lg.fill(); lg.stroke();
        this.handsFallbackNode.addChild(left);

        this.handsRightFallback = new Node('RightHand');
        this.handsRightFallback.layer = UI_LAYER;
        this.handsRightFallback.setPosition(210, -24, 0);
        const rg = this.handsRightFallback.addComponent(Graphics);
        rg.strokeColor = new Color(30, 41, 59, 255);
        rg.lineWidth = 9;
        rg.moveTo(-68, 70); rg.lineTo(14, 10); rg.stroke();
        rg.fillColor = new Color(251, 213, 181, 255);
        rg.strokeColor = new Color(43, 33, 24, 255);
        rg.lineWidth = 5;
        rg.roundRect(-50, -18, 100, 74, 30); rg.fill(); rg.stroke();
        rg.fillColor = new Color(29, 78, 216, 255);
        rg.roundRect(-58, -64, 116, 56, 14); rg.fill(); rg.stroke();
        this.handsFallbackNode.addChild(this.handsRightFallback);

        const cap = this.makeRectNode('HandsCap', 468, 40, new Color(21, 128, 61, 238));
        cap.setPosition(0, -48, 0);
        this.handsRoot.addChild(cap);
        this.handsCaptionLbl = this.addLabel(cap, 'CapLbl', '✍️ 装乖态：双手认真写作业', 20, Color.WHITE, 448, 34);
    }

    private setHandsIllegal(illegal: boolean, itemName = ''): void {
        this.isIllegalPose = illegal;
        if (this.handsOp) this.handsOp.opacity = illegal ? 96 : 255;
        if (this.handsCaptionLbl) {
            this.handsCaptionLbl.string = illegal
                ? `🖐️ 违禁动作中：${itemName}（红警快松手！）`
                : this.currentTheme.handsCalmText;
        }
    }

    private drawRadarCard(bg: Color): void {
        if (!this.radarBgGfx) return;
        this.radarBgGfx.clear();
        this.radarBgGfx.fillColor = bg;
        this.radarBgGfx.roundRect(-110, -43, 220, 86, 15);
        this.radarBgGfx.fill();
        this.radarBgGfx.strokeColor = new Color(43, 33, 24, 255);
        this.radarBgGfx.lineWidth = 4;
        this.radarBgGfx.stroke();
    }

    private drawSuspicionBar(count: number, max: number): void {
        if (!this.suspicionGfx || !this.suspicionLbl) return;
        const safeMax = Math.max(1, max);
        const ratio = Math.min(1, count / safeMax);
        const g = this.suspicionGfx;
        g.clear();
        g.fillColor = new Color(255, 253, 247, 236);
        g.roundRect(-110, -15, 220, 30, 9);
        g.fill();
        if (ratio > 0) {
            g.fillColor = ratio >= 0.75 ? new Color(239, 68, 68, 225) : new Color(251, 191, 36, 225);
            g.roundRect(-106, -11, Math.max(12, 212 * ratio), 22, 7);
            g.fill();
        }
        g.strokeColor = new Color(43, 33, 24, 255);
        g.lineWidth = 3;
        g.roundRect(-110, -15, 220, 30, 9);
        g.stroke();

        this.suspicionLbl.string = count === 0 ? `👁 怀疑 0/${safeMax}` : `⚠️ 怀疑 ${count}/${safeMax}`;
        this.suspicionLbl.color = ratio >= 0.75 ? Color.WHITE : new Color(43, 33, 24, 255);
    }

    private buildResultModal(root: Node): void {
        this.modalRoot = this.makeRectNode('ResultModal', 900, 1800, new Color(18, 14, 10, 212), false);
        this.modalRoot.active = false;
        root.addChild(this.modalRoot);

        const card = this.makeRectNode('ModalCard', 640, 740, new Color(255, 253, 247, 255));
        this.modalRoot.addChild(card);

        this.modalBossNode = new Node('ModalBossPortrait');
        this.modalBossNode.layer = UI_LAYER;
        this.modalBossNode.addComponent(UITransform).setContentSize(156, 156);
        this.modalBossNode.setPosition(0, 260, 0);
        this.modalBossSprite = this.modalBossNode.addComponent(Sprite);
        this.modalBossSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        card.addChild(this.modalBossNode);

        this.modalStampNode = new Node('ComicStamp');
        this.modalStampNode.layer = UI_LAYER;
        this.modalStampNode.addComponent(UITransform).setContentSize(220, 76);
        this.modalStampNode.setPosition(168, 274, 0);
        this.modalStampNode.setRotationFromEuler(0, 0, -14);
        this.modalStampGfx = this.modalStampNode.addComponent(Graphics);
        this.modalStampLbl = this.addLabel(this.modalStampNode, 'StampLbl', '叫家长！', 30, new Color(220, 38, 38, 255), 206, 60);
        card.addChild(this.modalStampNode);

        this.modalGradeLbl = this.addLabel(card, 'GradeLbl', '🏆 S 级', 42, new Color(180, 83, 9, 255), 520, 62, 0, 198);
        this.modalTitleLbl = this.addLabel(card, 'TitleLbl', '🎉 通关！', 32, new Color(43, 33, 24, 255), 580, 52, 0, 142);
        this.modalDescLbl = this.addLabel(card, 'DescLbl', '', 23, new Color(75, 61, 48, 255), 550, 118, 0, 54);

        const retryBtn = this.makeButton('RetryBtn', '立刻重来（0秒冷却）', 0, -56, 496, 68, new Color(34, 197, 94, 255), Color.WHITE, 'result', () => {
            this.audio.playSfx('sfx_tap_lock', 0.75);
            this.loadLevel(this.currentLevelId);
        });
        card.addChild(retryBtn);

        this.modalNextBtn = this.makeButton('NextBtn', '挑战下一关 →', 0, -138, 496, 66, new Color(59, 130, 246, 255), Color.WHITE, 'result', () => {
            this.audio.playSfx('sfx_tap_lock', 0.75);
            this.loadLevel(Math.min(6, this.currentLevelId + 1));
        });
        card.addChild(this.modalNextBtn);

        this.modalRewindBtn = this.makeButton('RewindBtn', '📺 看视频回到5秒前（可选）', 0, -138, 496, 66, new Color(253, 224, 71, 255), new Color(43, 33, 24, 255), 'result', () => {
            this.onClickOptionalRewind();
        });
        card.addChild(this.modalRewindBtn);

        const universeBtn = this.makeButton('ResultUniverseBtn', '🗺️ 切换4大宇宙选关', 0, -218, 496, 60, new Color(241, 245, 249, 255), new Color(43, 33, 24, 255), 'result', () => {
            this.audio.playSfx('sfx_tap_lock', 0.75);
            if (this.modalRoot) this.modalRoot.active = false;
            this.openLevelSelect();
        });
        card.addChild(universeBtn);

        const shareBtn = this.makeButton('ShareBtn', '📤 晒战绩 / 录屏分享', 0, -294, 496, 58, new Color(249, 115, 22, 255), Color.WHITE, 'result', () => {
            this.onClickShare();
        });
        card.addChild(shareBtn);
    }

    private buildLevelSelectModal(root: Node): void {
        this.levelSelectRoot = this.makeRectNode('LevelSelectModal', 900, 1800, new Color(15, 23, 42, 220), false);
        this.levelSelectRoot.active = false;
        root.addChild(this.levelSelectRoot);

        const panel = this.makeRectNode('LevelPanel', 666, 1004, new Color(255, 253, 247, 255));
        this.levelSelectRoot.addChild(panel);

        this.addLabel(panel, 'PanelTitle', '🗺️ 四大社死宇宙 · 选择现场', 31, new Color(43, 33, 24, 255), 590, 52, 0, 442);
        this.levelPanelSubLbl = this.addLabel(panel, 'PanelSub', '全部 6 关已开放试玩，点任意现场立刻开演！', 19, new Color(100, 116, 139, 255), 590, 34, 0, 396);

        LEVEL_CONFIGS.forEach((cfg, idx) => {
            const theme = UNIVERSE_THEMES[cfg.levelId] ?? UNIVERSE_THEMES[1];
            const y = 308 - idx * 120;

            const card = new Node(`LvCard_${cfg.levelId}`);
            card.layer = UI_LAYER;
            card.addComponent(UITransform).setContentSize(596, 104);
            card.setPosition(0, y, 0);
            const gfx = card.addComponent(Graphics);
            this.levelCardBgGfx.set(cfg.levelId, gfx);
            panel.addChild(card);

            const badge = this.makeRectNode(`LvBadge_${cfg.levelId}`, 152, 40, theme.accentColor, false);
            badge.setPosition(-208, 16, 0);
            this.addLabel(badge, 'BadgeLbl', theme.universeTag, 18, Color.WHITE, 146, 34);
            card.addChild(badge);

            this.addLabel(card, 'LvTitle', theme.shortTitle, 24, new Color(30, 41, 59, 255), 340, 36, 48, 20);
            const subLbl = this.addLabel(
                card,
                'LvSub',
                `${cfg.items.length} 件物品 · 限时 ${cfg.timeLimit}s`,
                18,
                new Color(100, 116, 139, 255),
                440,
                32,
                34,
                -22
            );
            this.levelCardSubLabels.set(cfg.levelId, subLbl);

            this.clickableButtons.push({
                node: card,
                group: 'levels',
                onClick: () => {
                    this.audio.playSfx('sfx_tap_lock', 0.8);
                    if (this.levelSelectRoot) this.levelSelectRoot.active = false;
                    this.loadLevel(cfg.levelId);
                },
            });
        });

        const closeBtn = this.makeButton('CloseLvBtn', '继续当前关卡', -82, -432, 340, 60, new Color(43, 33, 24, 255), Color.WHITE, 'levels', () => {
            this.audio.playSfx('sfx_tap_lock', 0.7);
            if (this.levelSelectRoot) this.levelSelectRoot.active = false;
            this.level?.setPaused(false);
        });
        panel.addChild(closeBtn);

        const ageBtn = this.makeButton('LevelAgeBtn', '12+ 适龄', 202, -432, 168, 60, new Color(34, 197, 94, 255), Color.WHITE, 'levels', () => {
            this.audio.playSfx('sfx_tap_lock', 0.7);
            this.openAgeModal();
        });
        panel.addChild(ageBtn);
    }

    private openLevelSelect(): void {
        if (!this.levelSelectRoot) return;
        this.level?.setPaused(true);
        this.audio.stopLoopSfx('sfx_wipe_fan');
        const save = this.app.save.getData();
        const clearedCount = Object.keys(save.bestTimeByLevel).length;
        if (this.levelPanelSubLbl) {
            this.levelPanelSubLbl.string =
                clearedCount >= 6
                    ? '👑 全宇宙影帝通关 (6/6)！点任意现场继续刷极速纪录！'
                    : `已通关 ${clearedCount}/6 关 · 全部 4 大宇宙均可直接试玩！`;
        }

        LEVEL_CONFIGS.forEach((cfg) => {
            const theme = UNIVERSE_THEMES[cfg.levelId] ?? UNIVERSE_THEMES[1];
            const isCurrent = cfg.levelId === this.currentLevelId;
            const best = save.bestTimeByLevel[cfg.levelId];
            const gfx = this.levelCardBgGfx.get(cfg.levelId);
            if (gfx) {
                gfx.clear();
                gfx.fillColor = isCurrent ? new Color(254, 249, 195, 255) : new Color(248, 250, 252, 255);
                gfx.roundRect(-298, -52, 596, 104, 16);
                gfx.fill();
                gfx.strokeColor = isCurrent ? theme.accentColor : new Color(203, 213, 225, 255);
                gfx.lineWidth = isCurrent ? 5 : 3;
                gfx.stroke();
            }
            const sub = this.levelCardSubLabels.get(cfg.levelId);
            if (sub) {
                const status = best !== undefined ? `🏆 最快 ${best.toFixed(1)}s` : isCurrent ? '▶ 当前进行中' : '✨ 点击开演';
                sub.string = `${cfg.items.length} 件物品 · ${cfg.timeLimit}s · ${status}`;
            }
        });

        this.levelSelectRoot.active = true;
    }

    private applySafeArea(): void {
        const vis = view.getVisibleSize();
        const insets = this.app.platform.getSafeAreaInsets();

        // 1. 背景全面屏等比 Cover 覆盖，彻底杜绝 20:9 长屏黑边
        if (this.bgNode) {
            const coverScale = Math.max(vis.width / 750, vis.height / 1334, 1);
            this.bgNode.getComponent(UITransform)?.setContentSize(750 * coverScale, 1334 * coverScale);
        }

        // 2. 微信/抖音真机右上角胶囊精确避让（按换算后的设计像素）
        if (this.app.platform.platformName !== 'web' && this.radarNode && this.suspNode) {
            const topEdge = vis.height * 0.5;
            const safeMaxTop = topEdge - insets.capsuleBottom;
            const defaultRadarTop = 594 + 43;
            const drop = Math.max(0, Math.min(48, defaultRadarTop - safeMaxTop));
            this.radarNode.setPosition(232, 594 - drop, 0);
            this.suspNode.setPosition(232, 530 - drop, 0);
        }

        // 3. 长屏底部双手顺滑贴近下安全区
        if (this.handsRoot && vis.height > 1334) {
            const extraDown = Math.min(115, Math.max(0, (vis.height - 1334) * 0.42 - insets.bottom * 0.35));
            this.handsBaseY = -588 - extraDown;
            this.handsRoot.setPosition(0, this.handsBaseY, 0);
        }
    }

    public loadLevel(levelId: number): void {
        this.currentLevelId = levelId;
        this.currentTheme = UNIVERSE_THEMES[levelId] ?? UNIVERSE_THEMES[1];
        this.started = false;
        this.rewindUsed = false;
        this.actingScore = 0;
        this.clutchStops = 0;
        this.comboCount = 0;
        this.comboTimer = 0;
        this.lastCountdownSec = -1;
        this.activeProp = null;
        this.isHolding = false;
        this.warnedItemIds.clear();
        this.flyAnims = [];
        this.zoneBounces.clear();
        this.clearConfetti();
        this.disguisePropNodes.forEach((n) => { if (n?.isValid) n.destroy(); });
        this.disguisePropNodes = [];

        const xOff = this.currentTheme.bossWindowOffsetX ?? 0;
        const yOff = this.currentTheme.bossWindowOffsetY ?? 0;
        this.bossCurrentX = 218 + xOff;
        this.bossCurrentY = 344 + yOff;
        this.bossTargetY = 344 + yOff;
        this.bossVisibleTarget = false;

        this.audio.stopAllLoops();
        this.audio.stopVoice();
        this.clearTargetZoneHighlight();
        if (this.modalRoot) this.modalRoot.active = false;
        if (this.levelSelectRoot) this.levelSelectRoot.active = false;
        if (this.countdownNode) this.countdownNode.active = false;
        if (this.bossImgNode) {
            this.bossImgNode.active = false;
            this.bossImgNode.setPosition(this.bossCurrentX, this.bossCurrentY, 0);
        }
        if (this.openBookNode) this.openBookNode.active = false;

        // 按宇宙校准黑板与桌面层纵坐标
        if (this.boardTextHost) {
            this.boardTextHost.setPosition(-205, 412 + (this.currentTheme.boardOffsetY ?? 0), 0);
        }
        if (this.deskRoot) {
            this.deskRoot.setPosition(0, this.currentTheme.deskOffsetY ?? 0, 0);
        }
        if (this.firstTapHintNode) {
            this.firstTapHintNode.active = levelId === 1;
        }

        // 动态换装：背景、巡视者、双手与收纳区文案
        if (this.bgSprite) this.loadSpriteFrame(this.currentTheme.bgPath, this.bgSprite);
        if (this.bossSprite) this.loadSpriteFrame(this.currentTheme.bossPath, this.bossSprite);
        if (this.modalBossSprite) this.loadSpriteFrame(this.currentTheme.bossPath, this.modalBossSprite);
        if (this.handsArtSprite) {
            if (this.handsFallbackNode) this.handsFallbackNode.active = true;
            this.loadSpriteFrame(this.currentTheme.handsPath, this.handsArtSprite, () => {
                if (this.handsFallbackNode?.isValid) this.handsFallbackNode.active = false;
            });
        }
        if (this.bagZoneLbl) this.bagZoneLbl.string = this.currentTheme.bagLabel;
        if (this.drawerZoneLbl) this.drawerZoneLbl.string = this.currentTheme.drawerLabel;
        if (this.trashZoneLbl) this.trashZoneLbl.string = this.currentTheme.trashLabel;
        if (this.levelBtnLbl) this.levelBtnLbl.string = `🗺️ 4大宇宙(${levelId}/6)`;

        const base = this.app.startLevel(levelId);
        this.level = new LevelController(base.config, {
            onStateChange: (st) => this.onTeacherStateChanged(st),
            onSuspicious: (itemId, count, max, isHigh) => this.onSuspiciousSpotted(itemId, count, max, Boolean(isHigh)),
            onItemCompleted: (item) => {
                this.showToast(`✅ 已处理：${item.name} (+10)`);
            },
            onWin: (elapsed) => {
                this.audio.stopAllLoops();
                this.audio.playSfx('sfx_win_bell', 0.9);
                this.audio.playVoice('vo_pass', 0.95);
                if (this.countdownNode) this.countdownNode.active = false;
                this.app.save.recordLevelWin(levelId, elapsed);
                const total = this.actingScore + Math.round(this.level.getRemainingTime() * 2);
                const grade = total >= 155 ? 'S' : total >= 115 ? 'A' : 'B';
                const titles: Record<string, string> = {
                    S: '🏆 奥斯卡三好影帝！',
                    A: '😎 极限伪装大师！',
                    B: '😅 惊险糊弄过关！',
                };
                this.spawnVictoryConfetti();
                this.showResultModal(
                    true,
                    `${grade} 级`,
                    titles[grade],
                    `【${this.level.config.title}】过关！\n用时 ${elapsed.toFixed(1)}s · 演技 ${this.actingScore} · 极限停手 ${this.clutchStops}次`,
                    `${grade} 级影帝!`
                );
            },
            onFail: (_reason: FailReason, _itemId, tip) => {
                this.audio.stopAllLoops();
                this.audio.playSfx('sfx_caught_boom', 0.95);
                this.audio.playVoice(this.currentTheme.failVoice, 0.98);
                if (this.countdownNode) this.countdownNode.active = false;
                this.triggerShake(0.36, 16);
                this.app.platform.vibrateShort();
                this.showResultModal(false, '😱 当场社死', this.currentTheme.failTitle, tip, this.currentTheme.failStamp);
            },
        });

        if (this.boardTitleLbl) {
            this.boardTitleLbl.string = `${this.level.config.title}\n${this.level.config.subtitle}`;
        }
        if (this.bossBubbleLbl) {
            this.bossBubbleLbl.string = '👆 点桌上红标高危物品开演，或点左上角切换4大宇宙！';
        }

        this.app.platform.startScreenRecord?.(30);
        this.app.platform.trackEvent?.('level_start', { levelId });
        this.spawnDeskProps();
        this.setHandsIllegal(false);
        this.drawSuspicionBar(0, this.level.config.maxSuspicion);
        this.refreshHud();
    }

    private onSuspiciousSpotted(itemId: string, count: number, max: number, isHigh: boolean): void {
        const item = this.level.config.items.find((i) => i.id === itemId);
        const itemName = item?.name ?? '违禁品';
        if (isHigh) {
            this.warnedItemIds.add(itemId);
        }
        this.triggerShake(0.28, isHigh ? 12 : 6);
        this.audio.playSfx('sfx_footstep', 0.85);
        this.app.platform.vibrateShort();
        this.drawSuspicionBar(count, max);

        const rp = this.runtimeProps.find((p) => p.cfg.id === itemId);
        if (rp) {
            const deskY = this.currentTheme.deskOffsetY ?? 0;
            this.spawnFloatingText(
                isHigh ? '⚠️ 被盯上了！' : '👁 怀疑 +1',
                rp.node.position.x,
                rp.node.position.y + deskY + 42,
                new Color(248, 113, 113, 255)
            );
        }
        if (this.bossBubbleLbl) {
            this.bossBubbleLbl.string = isHigh
                ? `${this.currentTheme.suspiciousHighPrefix}【${itemName}】！下轮必抓！`
                : `🧐 桌面有破绽【${itemName}】（怀疑 ${count}/${max}）`;
        }
        this.showToast(isHigh ? `⚠️ 【${itemName}】已被盯上！下轮巡视前务必收掉！` : `👁 怀疑度上升至 ${count}/${max}`);
    }

    private getPropTexturePath(item: IItemConfig): string {
        if (item.id === 'L3_03') return 'textures/props/prop_hotpot_lid';
        const n = item.name;
        if (n.includes('火锅') || n.includes('电锅')) return 'textures/props/prop_hotpot_open';
        if (n.includes('烫')) return 'textures/props/prop_phone_hot';
        if (n.includes('亮') || n.includes('震') || n.includes('开黑')) return 'textures/props/prop_phone_on';
        if (n.includes('手机')) return 'textures/props/prop_phone_off';
        if (n.includes('漫画')) return 'textures/props/prop_manga';
        if (n.includes('耳机')) return 'textures/props/prop_earphone';
        if (n.includes('辣条') || n.includes('零食')) return 'textures/props/prop_snack';
        if (n.includes('纸条') || n.includes('草稿')) return 'textures/props/prop_note';
        if (n.includes('课本') || n.includes('书') || n.includes('错题本') || n.includes('笔记本')) return 'textures/props/prop_book_closed';
        if (n.includes('水杯') || n.includes('水桶')) return 'textures/props/prop_cup_2l';
        if (n.includes('烟')) return 'textures/props/prop_smoke';
        if (n.includes('油') || n.includes('味') || n.includes('咖啡')) return 'textures/props/prop_oil';
        if (n.includes('风扇')) return 'textures/props/prop_fan';
        if (n.includes('猫')) return 'textures/props/prop_cat';
        if (n.includes('掌机')) return 'textures/props/prop_console';
        if (n.includes('吹风机')) return 'textures/props/prop_dryer';
        if (n.includes('奶茶')) return 'textures/props/prop_coffee';
        if (n.includes('大屏') || n.includes('Excel')) return 'textures/props/prop_monitor_shop';
        if (n.includes('外套')) return 'textures/props/prop_jacket';
        if (n.includes('被子')) return 'textures/props/prop_quilt';
        return 'textures/props/prop_note';
    }

    /** 8 槽位防重叠分配 + 依赖链原地变身映射 */
    private computePropSlots(items: IItemConfig[]): Map<string, [number, number]> {
        const slots: [number, number][] = [
            [-124, -46], [0, -46], [124, -46],
            [-148, -100], [0, -100], [148, -100],
            [-82, -142], [82, -142],
        ];
        const assignedIdx = new Map<string, number>();
        const inheritedParents = new Set<string>();
        let nextFree = 0;

        for (const item of items) {
            if (item.dependencies.length === 0) {
                assignedIdx.set(item.id, nextFree % slots.length);
                nextFree += 1;
            }
        }
        for (const item of items) {
            if (item.dependencies.length === 0) continue;
            const parentId = item.dependencies[0];
            const parentSlot = assignedIdx.get(parentId);
            if (parentSlot !== undefined && !inheritedParents.has(parentId)) {
                inheritedParents.add(parentId);
                assignedIdx.set(item.id, parentSlot);
            } else {
                assignedIdx.set(item.id, nextFree % slots.length);
                nextFree += 1;
            }
        }

        const out = new Map<string, [number, number]>();
        for (const item of items) {
            const idx = assignedIdx.get(item.id) ?? 0;
            out.set(item.id, slots[idx]);
        }
        return out;
    }

    private spawnDeskProps(): void {
        if (!this.deskRoot) return;
        this.runtimeProps.forEach((rp) => {
            if (rp.node?.isValid) rp.node.destroy();
        });
        this.runtimeProps = [];

        const slotMap = this.computePropSlots(this.level.config.items);
        const tilts = [-4, 3, -3, 4, -2, 3, -4, 2];

        this.level.config.items.forEach((item, idx) => {
            const [sx, sy] = slotMap.get(item.id) ?? [0, -90];
            const isHigh = item.exposureWhenIncomplete === ExposureLevel.HIGH;
            const baseTiltDeg = tilts[idx % tilts.length];

            const node = new Node(`Prop_${item.id}`);
            node.layer = UI_LAYER;
            node.addComponent(UITransform).setContentSize(96, 96);
            node.setPosition(sx, sy, 0);
            const opacityComp = node.addComponent(UIOpacity);

            const warnRingNode = new Node('WarnRing');
            warnRingNode.layer = UI_LAYER;
            const wg = warnRingNode.addComponent(Graphics);
            wg.strokeColor = new Color(239, 68, 68, 245);
            wg.lineWidth = 6;
            wg.circle(0, 6, 46);
            wg.stroke();
            warnRingNode.active = false;
            node.addChild(warnRingNode);

            const spNode = new Node('PropSprite');
            spNode.layer = UI_LAYER;
            spNode.addComponent(UITransform).setContentSize(76, 76);
            spNode.setPosition(0, 6, 0);
            spNode.setRotationFromEuler(0, 0, baseTiltDeg);
            const sp = spNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            node.addChild(spNode);
            this.loadSpriteFrame(this.getPropTexturePath(item), sp);

            const shortHint =
                item.gesture === GestureType.TAP ? `${isHigh ? '🔥' : ''}点${item.name.slice(0, 3)}` :
                item.gesture === GestureType.DRAG ? `${isHigh ? '🔥' : ''}→${this.getZoneShortName(item.targetZoneId)}` :
                item.gesture === GestureType.HOLD ? `按${item.holdDuration ?? 1.8}s` : '右滑→';

            const pillBg = isHigh
                ? new Color(220, 38, 38, 224)
                : item.gesture === GestureType.DRAG
                    ? this.getZonePillBg(item.targetZoneId)
                    : new Color(30, 41, 59, 198);

            const pill = this.makeRectNode('MicroTag', 86, 20, pillBg, false);
            pill.setPosition(0, -32, 0);
            this.addLabel(pill, 'TagLbl', shortHint, 13, Color.WHITE, 82, 18);
            node.addChild(pill);

            let holdFill: Graphics | undefined;
            if (item.gesture === GestureType.HOLD) {
                const bar = this.makeRectNode('HoldBg', 86, 8, new Color(255, 255, 255, 232), false);
                bar.setPosition(0, -47, 0);
                node.addChild(bar);
                const fillNode = new Node('HoldFill');
                fillNode.layer = UI_LAYER;
                fillNode.setPosition(-43, 0, 0);
                bar.addChild(fillNode);
                holdFill = fillNode.addComponent(Graphics);
            }

            this.deskRoot!.addChild(node);
            this.runtimeProps.push({
                cfg: item,
                node,
                spriteNode: spNode,
                opacityComp,
                warnRingNode,
                originPos: new Vec3(sx, sy, 0),
                baseTiltDeg,
                targetZoneId: item.targetZoneId,
                holdFill,
                holdWidth: 86,
                animatingOut: false,
                popInTimer: 0,
            });
        });

        this.refreshPropVisibility();
    }

    private refreshPropVisibility(prevVisible?: Set<string>): void {
        this.runtimeProps.forEach((rp) => {
            if (rp.animatingOut) return;
            const done = this.level.isItemCompleted(rp.cfg.id);
            const can = this.level.canInteractWith(rp.cfg.id);
            const shouldShow = !done && can;
            const newlyUnlocked = Boolean(prevVisible && shouldShow && !prevVisible.has(rp.cfg.id));
            rp.node.active = shouldShow;
            if (newlyUnlocked) {
                rp.popInTimer = 0.24;
                rp.node.setScale(0.42, 0.42, 1);
            }
        });
    }

    private onTeacherStateChanged(st: TeacherState): void {
        const yOff = this.currentTheme.bossWindowOffsetY ?? 0;
        if (st === TeacherState.YELLOW_WARN) {
            this.bossVisibleTarget = true;
            this.bossTargetY = 392 + yOff;
            this.lastCountdownSec = -1;
            this.audio.stopLoopSfx('sfx_heartbeat');
            this.audio.playSfx('sfx_door_creak', 0.72);
            this.audio.playSfx('sfx_footstep', 0.75);
        } else if (st === TeacherState.RED_ALERT) {
            this.bossVisibleTarget = true;
            this.bossTargetY = 414 + yOff;
            this.lastCountdownSec = -1;
            this.triggerShake(0.2, 7);
            this.audio.stopLoopSfx('bgm_sneak');
            this.audio.playSfx('sfx_footstep', 0.88);
            this.audio.startLoopSfx('sfx_heartbeat', 0.78);
            this.app.platform.vibrateShort();
        } else if (st === TeacherState.INSPECTING) {
            this.bossVisibleTarget = true;
            this.bossTargetY = 426 + yOff;
            this.lastCountdownSec = -1;
            this.audio.stopLoopSfx('bgm_sneak');
            this.audio.stopLoopSfx('sfx_heartbeat');
            this.audio.playSfx('sfx_door_creak', 0.52);
        } else if (st === TeacherState.FAKE_LEAVE) {
            this.bossVisibleTarget = true;
            this.bossTargetY = 358 + yOff;
            this.lastCountdownSec = -1;
            this.audio.stopLoopSfx('sfx_heartbeat');
            this.audio.playSfx('sfx_footstep', 0.75);
        } else {
            this.bossVisibleTarget = false;
            this.bossTargetY = 344 + yOff;
            this.lastCountdownSec = -1;
            this.audio.stopLoopSfx('sfx_heartbeat');
            if (this.started && !this.level.isFinished()) {
                this.audio.startLoopSfx('bgm_sneak', 0.24);
            }
        }

        if (this.bossImgNode && this.bossVisibleTarget) {
            this.bossImgNode.active = true;
        }
        if (this.countdownNode) {
            this.countdownNode.active = st === TeacherState.RED_ALERT;
        }

        if (this.bossBubbleLbl) {
            if (st === TeacherState.YELLOW_WARN) this.bossBubbleLbl.string = this.currentTheme.warnBubble;
            else if (st === TeacherState.RED_ALERT) this.bossBubbleLbl.string = '🚨 红警！3 秒内立刻松手装乖！';
            else if (st === TeacherState.INSPECTING) this.bossBubbleLbl.string = this.currentTheme.inspectBubble;
            else if (st === TeacherState.FAKE_LEAVE) this.bossBubbleLbl.string = '⚡ 呼…刚转身？小心杀个回马枪！';
            else this.bossBubbleLbl.string = this.currentTheme.safeBubble;
        }
    }

    private triggerShake(duration: number, power: number): void {
        this.shakeDuration = Math.max(0.05, duration);
        this.shakeTimer = Math.max(this.shakeTimer, duration);
        this.shakePower = Math.max(this.shakePower, power);
    }

    private spawnFloatingText(text: string, x: number, y: number, color: Color): void {
        if (!this.fxRoot) return;
        const n = new Node('FloatTxt');
        n.layer = UI_LAYER;
        n.addComponent(UITransform).setContentSize(300, 42);
        n.setPosition(x, y, 0);
        const op = n.addComponent(UIOpacity);
        op.opacity = 255;
        this.addLabel(n, 'Lbl', text, 24, color, 290, 38);
        this.fxRoot.addChild(n);
        this.floatingTexts.push({ node: n, opacity: op, startY: y, elapsed: 0, duration: 0.88 });
    }

    private spawnVictoryConfetti(): void {
        this.clearConfetti();
        if (!this.modalRoot) return;
        const palette = [
            new Color(250, 204, 21, 255),
            new Color(244, 63, 94, 255),
            new Color(59, 130, 246, 255),
            new Color(34, 197, 94, 255),
            new Color(168, 85, 247, 255),
        ];
        for (let i = 0; i < 18; i++) {
            const n = new Node(`Confetti_${i}`);
            n.layer = UI_LAYER;
            const sz = 12 + (i % 3) * 4;
            n.addComponent(UITransform).setContentSize(sz, sz);
            n.setPosition((Math.random() - 0.5) * 140, 220, 0);
            const g = n.addComponent(Graphics);
            g.fillColor = palette[i % palette.length];
            g.rect(-sz * 0.5, -sz * 0.5, sz, sz * 0.7);
            g.fill();
            const op = n.addComponent(UIOpacity);
            this.modalRoot.addChild(n);
            this.confettiPieces.push({
                node: n,
                opacity: op,
                vx: (Math.random() - 0.5) * 480,
                vy: 140 + Math.random() * 260,
                rotSpeed: (Math.random() - 0.5) * 420,
                elapsed: 0,
                duration: 1.5 + Math.random() * 0.6,
            });
        }
    }

    private clearConfetti(): void {
        for (const p of this.confettiPieces) {
            if (p.node?.isValid) p.node.destroy();
        }
        this.confettiPieces = [];
    }

    private drawComicStamp(win: boolean, labelText: string): void {
        if (!this.modalStampGfx || !this.modalStampLbl) return;
        const color = win ? new Color(217, 119, 6, 255) : new Color(220, 38, 38, 255);
        const g = this.modalStampGfx;
        g.clear();
        g.fillColor = win ? new Color(254, 243, 199, 235) : new Color(254, 226, 226, 235);
        g.roundRect(-110, -38, 220, 76, 14);
        g.fill();
        g.strokeColor = color;
        g.lineWidth = 6;
        g.roundRect(-110, -38, 220, 76, 14);
        g.stroke();
        g.lineWidth = 2;
        g.roundRect(-102, -30, 204, 60, 10);
        g.stroke();
        this.modalStampLbl.string = labelText;
        this.modalStampLbl.color = color;
    }

    private showResultModal(win: boolean, grade: string, title: string, desc: string, stampText: string): void {
        if (!this.modalRoot) return;
        this.modalRoot.active = true;
        if (this.modalBossNode) this.modalBossNode.active = !win;
        if (this.modalGradeLbl) {
            this.modalGradeLbl.string = grade;
            this.modalGradeLbl.node.setPosition(0, win ? 245 : 176, 0);
        }
        if (this.modalTitleLbl) {
            this.modalTitleLbl.string = title;
            this.modalTitleLbl.node.setPosition(0, win ? 182 : 132, 0);
        }
        if (this.modalDescLbl) this.modalDescLbl.string = desc;
        if (this.modalNextBtn) this.modalNextBtn.active = win && this.currentLevelId < 6;
        if (this.modalRewindBtn) {
            this.modalRewindBtn.active = !win && !this.rewindUsed && this.app.platform.isRewardedAdAvailable();
        }
        this.drawComicStamp(win, stampText);
        if (this.modalStampNode) {
            this.modalStampNode.setScale(2.5, 2.5, 1);
            this.stampAnimTimer = 0.26;
        }
    }

    private showToast(msg: string): void {
        if (!this.toastLbl || !this.toastNode) return;
        this.toastNode.active = true;
        this.toastLbl.string = msg;
        this.toastTimer = 1.65;
    }

    protected update(dt: number): void {
        this.animClock += dt;

        // 合规开屏自动进入（若用户未打开 12+ 详情页）
        if (this.splashRoot?.active && !this.ageModalRoot?.active && this.splashAutoTimer > 0) {
            this.splashAutoTimer -= dt;
            if (this.splashAutoTimer <= 0) {
                this.splashRoot.active = false;
            }
        }

        // 首点引导箭头呼吸跳动
        if (this.firstTapHintNode?.active) {
            this.firstTapHintNode.setPosition(-124, 24 + Math.sin(this.animClock * 7) * 8, 0);
        }

        // 连招计时衰减
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer === 0) this.comboCount = 0;
        }

        // 底部双手轻微动作
        if (!this.isIllegalPose) {
            if (this.handsArtNode && !this.zoneBounces.has(this.handsArtNode)) {
                const bobY = Math.sin(this.animClock * 10) * 3.5;
                const swayX = Math.cos(this.animClock * 10) * 4;
                this.handsArtNode.setPosition(swayX, 12 + bobY, 0);
            }
            if (this.handsRightFallback && this.handsFallbackNode?.active) {
                const dx = Math.sin(this.animClock * 24) * 7;
                const dy = Math.cos(this.animClock * 24) * 3;
                this.handsRightFallback.setPosition(210 + dx, -24 + dy, 0);
            }
        }

        // 镜头震动
        if (this.worldRoot && this.shakeTimer > 0) {
            this.shakeTimer = Math.max(0, this.shakeTimer - dt);
            const decay = this.shakeTimer / this.shakeDuration;
            const mag = this.shakePower * decay;
            this.worldRoot.setPosition((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag, 0);
            if (this.shakeTimer <= 0) {
                this.shakePower = 0;
                this.worldRoot.setPosition(0, 0, 0);
            }
        }

        // 巡视者窗口平滑探出/缩回
        if (this.bossImgNode && this.bossOpacity) {
            const lerpK = Math.min(1, dt * 11);
            this.bossCurrentY += (this.bossTargetY - this.bossCurrentY) * lerpK;
            this.bossImgNode.setPosition(this.bossCurrentX, this.bossCurrentY, 0);
            const targetOp = this.bossVisibleTarget ? 255 : 0;
            this.bossOpacity.opacity = Math.round(this.bossOpacity.opacity + (targetOp - this.bossOpacity.opacity) * lerpK);
            if (!this.bossVisibleTarget && this.bossOpacity.opacity < 8) {
                this.bossImgNode.active = false;
            }
        }

        // 盖章砸落动效
        if (this.stampAnimTimer > 0 && this.modalStampNode) {
            this.stampAnimTimer = Math.max(0, this.stampAnimTimer - dt);
            const t = 1 - this.stampAnimTimer / 0.26;
            const s = 2.5 - 1.5 * Math.min(1, t * t * (3 - 2 * t));
            this.modalStampNode.setScale(s, s, 1);
        }

        // 居中红警 3-2-1 缩放脉冲
        if (this.countdownPulseTimer > 0 && this.countdownNode) {
            this.countdownPulseTimer = Math.max(0, this.countdownPulseTimer - dt);
            const s = 1 + (this.countdownPulseTimer / 0.22) * 0.36;
            this.countdownNode.setScale(s, s, 1);
        }

        this.updateJuiceAnimations(dt);

        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0 && this.toastLbl && this.toastNode) {
                this.toastLbl.string = '';
                this.toastNode.active = false;
            }
        }

        // 桌面高危物品微动 + 盯上脉冲红圈 + 弹出入场
        for (const rp of this.runtimeProps) {
            if (!rp.node.active || rp.animatingOut) continue;
            if (rp.popInTimer > 0) {
                rp.popInTimer = Math.max(0, rp.popInTimer - dt);
                const p = 1 - rp.popInTimer / 0.24;
                const sc = p < 0.7 ? 0.42 + (p / 0.7) * 0.72 : 1.14 - ((p - 0.7) / 0.3) * 0.14;
                rp.node.setScale(sc, sc, 1);
            }
            const isWarned = this.warnedItemIds.has(rp.cfg.id);
            rp.warnRingNode.active = isWarned;
            if (isWarned) {
                const pulse = 1 + Math.sin(this.animClock * 14) * 0.12;
                rp.warnRingNode.setScale(pulse, pulse, 1);
            }
            if (rp !== this.activeProp && rp.cfg.exposureWhenIncomplete === ExposureLevel.HIGH) {
                const phase = this.animClock * 8 + rp.originPos.x * 0.02;
                if (rp.cfg.name.includes('手机') || rp.cfg.name.includes('风扇')) {
                    const buzz = Math.sin(this.animClock * 4) > 0.45 ? Math.sin(this.animClock * 55) * 3.5 : 0;
                    rp.spriteNode.setPosition(buzz, 6, 0);
                } else {
                    rp.spriteNode.setPosition(0, 6 + Math.sin(phase) * 3, 0);
                }
            }
        }

        if (!this.started || !this.level || this.level.isFinished() || this.level.isPaused()) return;

        // 长按进度 + 抖动渐隐反馈
        if (this.isHolding && this.activeProp) {
            const pct = this.level.addHoldProgress(this.activeProp.cfg.id, dt);
            this.activeProp.spriteNode.setPosition(Math.sin(this.animClock * 55) * 4.5, 6 + Math.cos(this.animClock * 42) * 2, 0);
            this.activeProp.opacityComp.opacity = Math.round(255 - pct * 145);
            const shrink = 1 - pct * 0.22;
            this.activeProp.spriteNode.setScale(shrink, shrink, 1);
            if (this.activeProp.holdFill) {
                this.activeProp.holdFill.clear();
                this.activeProp.holdFill.fillColor = new Color(245, 158, 11, 255);
                this.activeProp.holdFill.roundRect(0, -4, this.activeProp.holdWidth * pct, 8, 4);
                this.activeProp.holdFill.fill();
            }
            if (pct >= 1) {
                this.finishProp(this.activeProp);
            }
        }

        this.level.update(dt);
        this.refreshHud();
    }

    private updateJuiceAnimations(dt: number): void {
        for (let i = this.flyAnims.length - 1; i >= 0; i--) {
            const a = this.flyAnims[i];
            a.elapsed += dt;
            const t = Math.min(1, a.elapsed / a.duration);
            const ease = t * t;
            if (a.node?.isValid) {
                a.node.setPosition(
                    a.startPos.x + (a.endPos.x - a.startPos.x) * ease,
                    a.startPos.y + (a.endPos.y - a.startPos.y) * ease,
                    0
                );
                const s = a.startScale + (a.endScale - a.startScale) * ease;
                a.node.setScale(s, s, 1);
                if (t >= 1) a.node.active = false;
            }
            if (t >= 1) this.flyAnims.splice(i, 1);
        }

        this.zoneBounces.forEach((rem, node) => {
            const next = rem - dt;
            if (!node?.isValid || next <= 0) {
                if (node?.isValid) node.setScale(1, 1, 1);
                this.zoneBounces.delete(node);
            } else {
                const p = 1 - next / 0.24;
                const s = 1 + Math.sin(p * Math.PI * 1.5) * 0.16 * (1 - p);
                node.setScale(s, s, 1);
                this.zoneBounces.set(node, next);
            }
        });

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.elapsed += dt;
            const t = Math.min(1, ft.elapsed / ft.duration);
            if (ft.node?.isValid) {
                ft.node.setPosition(ft.node.position.x, ft.startY + t * 58, 0);
                ft.opacity.opacity = Math.round(255 * (1 - t));
            }
            if (t >= 1) {
                if (ft.node?.isValid) ft.node.destroy();
                this.floatingTexts.splice(i, 1);
            }
        }

        for (let i = this.confettiPieces.length - 1; i >= 0; i--) {
            const c = this.confettiPieces[i];
            c.elapsed += dt;
            const t = Math.min(1, c.elapsed / c.duration);
            c.vy -= 560 * dt;
            if (c.node?.isValid) {
                const p = c.node.position;
                c.node.setPosition(p.x + c.vx * dt, p.y + c.vy * dt, 0);
                c.node.setRotationFromEuler(0, 0, c.elapsed * c.rotSpeed);
                c.opacity.opacity = Math.round(255 * (1 - t * t));
            }
            if (t >= 1) {
                if (c.node?.isValid) c.node.destroy();
                this.confettiPieces.splice(i, 1);
            }
        }
    }

    private refreshHud(): void {
        if (this.progressLbl) this.progressLbl.string = `📚 ${this.level.getCompletedCount()}/${this.level.getTotalCount()}`;
        if (this.timerLbl) this.timerLbl.string = `⏱ ${Math.ceil(this.level.getRemainingTime())}s`;
        if (this.scoreLbl) this.scoreLbl.string = `🎭 ${this.actingScore}`;
        this.drawSuspicionBar(this.level.teacher.getSuspicionCount(), this.level.config.maxSuspicion);

        const st = this.level.teacher.getState();
        const rem = this.level.teacher.getStateTimer();
        if (st === TeacherState.RED_ALERT && this.countdownNode && this.countdownLbl) {
            const sec = Math.max(1, Math.ceil(rem));
            this.countdownNode.active = true;
            if (sec !== this.lastCountdownSec) {
                this.lastCountdownSec = sec;
                this.countdownLbl.string = `🚨 ${sec}`;
                this.countdownPulseTimer = 0.22;
                this.audio.playSfx('sfx_tick', 0.85);
            }
        } else if (this.countdownNode) {
            this.countdownNode.active = false;
        }

        if (this.radarStatusLbl && this.radarTimerLbl) {
            if (st === TeacherState.SAFE_IDLE) {
                this.drawRadarCard(new Color(220, 252, 231, 248));
                this.radarStatusLbl.string = '● 安全';
                this.radarStatusLbl.color = new Color(21, 128, 61, 255);
                this.radarTimerLbl.string = this.started ? '抓紧清理' : '点高危开局';
            } else if (st === TeacherState.YELLOW_WARN) {
                this.drawRadarCard(new Color(254, 243, 199, 248));
                this.radarStatusLbl.string = '▲ 靠近中';
                this.radarStatusLbl.color = new Color(180, 83, 9, 255);
                this.radarTimerLbl.string = '窗外有人影!';
            } else if (st === TeacherState.RED_ALERT) {
                this.drawRadarCard(new Color(254, 226, 226, 255));
                this.radarStatusLbl.string = '! 快松手 !';
                this.radarStatusLbl.color = new Color(185, 28, 28, 255);
                this.radarTimerLbl.string = `${rem.toFixed(1)}s 停手`;
            } else if (st === TeacherState.FAKE_LEAVE) {
                this.drawRadarCard(new Color(254, 240, 138, 255));
                this.radarStatusLbl.string = '⚡ 回马枪?';
                this.radarStatusLbl.color = new Color(180, 83, 9, 255);
                this.radarTimerLbl.string = '别急着动手';
            } else {
                this.drawRadarCard(new Color(254, 202, 202, 255));
                this.radarStatusLbl.string = '👁 巡视中';
                this.radarStatusLbl.color = new Color(153, 27, 27, 255);
                this.radarTimerLbl.string = '别动装乖';
            }
        }
        if (this.vignetteOp) {
            if (st === TeacherState.RED_ALERT) {
                this.vignetteOp.opacity = Math.round(145 + Math.sin(this.animClock * 14) * 65);
            } else if (st === TeacherState.INSPECTING) {
                this.vignetteOp.opacity = 220;
            } else {
                this.vignetteOp.opacity = 0;
            }
        }
    }

    public async onClickOptionalRewind(): Promise<void> {
        if (!this.app.platform.isRewardedAdAvailable()) return;
        const res = await this.app.platform.showRewardedAd('rewind_5s');
        if (res.completed) {
            this.rewindUsed = true;
            if (this.modalRoot) this.modalRoot.active = false;
            this.warnedItemIds.clear();
            this.level.rewindFiveSeconds();
            this.audio.startLoopSfx('bgm_sneak', 0.24);
            this.showToast('⏪ 已回溯 5 秒，怀疑度下降且暂时安全！');
        }
    }

    public async onClickShare(): Promise<void> {
        const title = `我在《老师就在我后面》${this.currentTheme.shortTitle}拿了高分，你能撑几秒？`;
        if (this.app.platform.platformName === 'douyin') {
            await this.app.platform.stopAndShareRecord?.(title);
        } else {
            this.app.platform.shareChallenge?.(title, `lv=${this.currentLevelId}`);
        }
    }

    private getZoneShortName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return this.currentTheme.bagShort;
        if (zoneId === 'ZONE_TRASH') return this.currentTheme.trashShort;
        return this.currentTheme.drawerShort;
    }

    private getZoneDisplayName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return this.currentTheme.bagLabel;
        if (zoneId === 'ZONE_TRASH') return this.currentTheme.trashLabel;
        return this.currentTheme.drawerLabel;
    }

    private getZonePillBg(zoneId?: string): Color {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return new Color(29, 78, 216, 224);
        if (zoneId === 'ZONE_TRASH') return new Color(71, 85, 105, 224);
        return new Color(120, 53, 15, 224);
    }

    private highlightTargetZone(zoneId?: string, inRange = false): void {
        this.clearTargetZoneHighlight();
        const zone = this.dropZones.get(zoneId ?? 'ZONE_DRAWER') ?? this.dropZones.get('ZONE_DRAWER');
        if (!zone) return;
        this.highlightedZone = zone;
        this.highlightInRange = inRange;
        const hl = new Node('HighlightBorder');
        hl.layer = UI_LAYER;
        this.highlightBorderGfx = hl.addComponent(Graphics);
        zone.addChild(hl);
        this.updateTargetZoneHighlightState(inRange);
    }

    private updateTargetZoneHighlightState(inRange: boolean): void {
        this.highlightInRange = inRange;
        if (!this.highlightedZone || !this.highlightBorderGfx) return;
        const ut = this.highlightedZone.getComponent(UITransform);
        if (!ut) return;
        this.highlightedZone.setScale(inRange ? 1.16 : 1.09, inRange ? 1.16 : 1.09, 1);
        const g = this.highlightBorderGfx;
        g.clear();
        g.strokeColor = inRange ? new Color(34, 197, 94, 255) : new Color(253, 224, 71, 255);
        g.lineWidth = inRange ? 10 : 7;
        g.roundRect(-ut.width / 2 - 4, -ut.height / 2 - 4, ut.width + 8, ut.height + 8, 18);
        g.stroke();
    }

    private clearTargetZoneHighlight(): void {
        if (!this.highlightedZone) return;
        this.highlightedZone.setScale(1, 1, 1);
        const hl = this.highlightedZone.getChildByName('HighlightBorder');
        if (hl) hl.destroy();
        this.highlightedZone = null;
        this.highlightBorderGfx = null;
        this.highlightInRange = false;
    }

    private loadSpriteFrame(path: string, target: Sprite, onLoaded?: () => void): void {
        resources.load(`${path}/spriteFrame`, SpriteFrame, (err, sf) => {
            if (!err && sf && target.isValid) {
                target.spriteFrame = sf;
                onLoaded?.();
                return;
            }
            resources.load(path, ImageAsset, (err2, img) => {
                if (!err2 && img && target.isValid) {
                    const tex = new Texture2D();
                    tex.image = img;
                    const frame = new SpriteFrame();
                    frame.texture = tex;
                    target.spriteFrame = frame;
                    onLoaded?.();
                }
            });
        });
    }

    private makeRectNode(name: string, w: number, h: number, color: Color, stroke = true): Node {
        const n = new Node(name);
        n.layer = UI_LAYER;
        n.addComponent(UITransform).setContentSize(w, h);
        const g = n.addComponent(Graphics);
        g.fillColor = color;
        g.roundRect(-w / 2, -h / 2, w, h, 14);
        g.fill();
        if (stroke) {
            g.strokeColor = new Color(43, 33, 24, 255);
            g.lineWidth = 4;
            g.stroke();
        }
        return n;
    }

    private makeButton(
        name: string,
        text: string,
        x: number,
        y: number,
        w: number,
        h: number,
        bg: Color,
        fg: Color,
        group: ButtonGroup,
        onClick: () => void
    ): Node {
        const n = this.makeRectNode(name, w, h, bg);
        n.setPosition(x, y, 0);
        this.addLabel(n, 'BtnLbl', text, 21, fg, w - 16, h - 8);
        this.clickableButtons.push({ node: n, group, onClick });
        return n;
    }

    private addLabel(
        parent: Node,
        name: string,
        text: string,
        fontSize: number,
        color: Color,
        w: number,
        h: number,
        x = 0,
        y = 0
    ): Label {
        const n = new Node(name);
        n.layer = UI_LAYER;
        n.addComponent(UITransform).setContentSize(w, h);
        n.setPosition(new Vec3(x, y, 0));
        const lbl = n.addComponent(Label);
        lbl.string = text;
        lbl.fontSize = fontSize;
        lbl.lineHeight = fontSize + 6;
        lbl.color = color;
        lbl.horizontalAlign = Label.HorizontalAlign.CENTER;
        lbl.verticalAlign = Label.VerticalAlign.CENTER;
        lbl.overflow = Label.Overflow.SHRINK;
        parent.addChild(n);
        return lbl;
    }
}
