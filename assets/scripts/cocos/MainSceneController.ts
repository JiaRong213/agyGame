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
import { ExposureLevel, FailReason, GestureType, IItemConfig, TeacherState } from '../config/Types';
import { LevelController } from '../gameplay/LevelController';

const { ccclass } = _decorator;
const UI_LAYER = Layers.Enum.UI_2D;

interface IRuntimeProp {
    cfg: IItemConfig;
    node: Node;
    artNode: Node;
    originPos: Vec3;
    targetZoneId?: string;
    holdFill?: Graphics;
    holdWidth: number;
    w: number;
    h: number;
}

/**
 * Cocos Creator 3.8 完整爽感版主控（零手动配置，直接打包微信/抖音双端）
 * - 修复 Graphics/Sprite 同节点冲突，正式图 100% 清晰渲染
 * - 使用全局 Input + UI 坐标精准命中，微信开发者工具鼠标左键 & 真机触屏 100% 流畅响应
 * - 完整移植 v4.0 体验：首屏点高危开局、卡通双手装乖动画、边缘脉冲红警、极限卡点、S/A/B 评级、4大宇宙6关
 */
@ccclass('MainSceneController')
export class MainSceneController extends Component {
    private app!: GameApp;
    private level!: LevelController;
    private currentLevelId = 1;
    private started = false;
    private rewindUsed = false;
    private actingScore = 0;
    private clutchStops = 0;
    private animClock = 0;

    // UI 引用
    private bgSpriteNode: Node | null = null;
    private bgSprite: Sprite | null = null;
    private boardTitleLbl: Label | null = null;
    private bossImgNode: Node | null = null;
    private bossBubbleLbl: Label | null = null;
    private progressLbl: Label | null = null;
    private timerLbl: Label | null = null;
    private scoreLbl: Label | null = null;
    private radarStatusLbl: Label | null = null;
    private radarTimerLbl: Label | null = null;
    private radarBgGfx: Graphics | null = null;
    private vignetteOp: UIOpacity | null = null;
    private toastNode: Node | null = null;
    private toastLbl: Label | null = null;
    private toastTimer = 0;

    // 底部第一人称卡通双手
    private handsRoot: Node | null = null;
    private handsRightNode: Node | null = null;
    private handsCaptionLbl: Label | null = null;
    private handsOp: UIOpacity | null = null;
    private isIllegalPose = false;

    // 桌面与交互状态
    private deskRoot: Node | null = null;
    private dropZones = new Map<string, Node>();
    private highlightedZone: Node | null = null;
    private runtimeProps: IRuntimeProp[] = [];
    private clickableButtons: { node: Node; onClick: () => void }[] = [];
    private activeProp: IRuntimeProp | null = null;
    private dragStartUI = new Vec2();
    private propStartPos = new Vec3();
    private isHolding = false;

    // 结算弹窗
    private modalRoot: Node | null = null;
    private modalGradeLbl: Label | null = null;
    private modalTitleLbl: Label | null = null;
    private modalDescLbl: Label | null = null;
    private modalNextBtn: Node | null = null;
    private modalRewindBtn: Node | null = null;

    protected onLoad(): void {
        this.app = new GameApp({});
        this.buildSceneUI();
        this.applySafeArea();
        this.bindGlobalInput();
        this.loadLevel(1);
    }

    protected onDestroy(): void {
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

    /** 将屏幕触控/鼠标点击精准映射到 Canvas 本地坐标（兼容所有屏幕比例与微信模拟器） */
    private touchToCanvasLocal(event: EventTouch): Vec3 {
        const uiLoc = event.getUILocation();
        const vis = view.getVisibleSize();
        return new Vec3(uiLoc.x - vis.width * 0.5, uiLoc.y - vis.height * 0.5, 0);
    }

    private hitTestNode(node: Node, canvasLocal: Vec3, pad = 12): boolean {
        if (!node.activeInHierarchy) return false;
        const ut = node.getComponent(UITransform);
        if (!ut) return false;
        // 计算节点相对于 Canvas 的偏移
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

    private onGlobalTouchStart(event: EventTouch): void {
        const pt = this.touchToCanvasLocal(event);

        // 1. 优先响应当前可见的按钮（切关、重来、下一关、回溯、分享）
        for (let i = this.clickableButtons.length - 1; i >= 0; i--) {
            const btn = this.clickableButtons[i];
            if (btn.node.activeInHierarchy && this.hitTestNode(btn.node, pt, 8)) {
                btn.onClick();
                return;
            }
        }

        // 若弹窗打开，拦截桌面道具点击
        if (this.modalRoot?.active) return;

        // 优先检测可交互道具（从上层到下层）
        for (let i = this.runtimeProps.length - 1; i >= 0; i--) {
            const rp = this.runtimeProps[i];
            if (!rp.node.active) continue;
            if (!this.hitTestNode(rp.node, pt, 16)) continue;

            if (!this.started) {
                this.started = true;
                this.showToast('⏱ 开始计时！红警 3 秒内必须松手！');
            }
            if (!this.level.canInteractWith(rp.cfg.id)) {
                this.showToast('请先收走前面的高危物品！');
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
                return;
            }
            // DRAG / SWIPE: 放大提亮反馈 + 拖拽时高亮目标收纳区
            rp.node.setScale(1.1, 1.1, 1);
            rp.node.setSiblingIndex(rp.node.parent!.children.length - 1);
            if (rp.cfg.gesture === GestureType.DRAG) {
                this.highlightTargetZone(rp.targetZoneId);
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
            const clampedX = Math.max(-20, Math.min(80, dx));
            this.activeProp.node.setPosition(this.propStartPos.x + clampedX, this.propStartPos.y, 0);
            if (dx > 55) {
                this.finishProp(this.activeProp);
            }
            return;
        }

        if (this.activeProp.cfg.gesture === GestureType.DRAG) {
            this.activeProp.node.setPosition(this.propStartPos.x + dx, this.propStartPos.y + dy, 0);
        }
    }

    private onGlobalTouchEnd(event: EventTouch): void {
        if (!this.activeProp) return;
        const rp = this.activeProp;
        const wasHolding = this.isHolding;
        this.activeProp = null;
        this.isHolding = false;

        // 极限卡点停手奖励（红警剩余 <= 0.65s 松手）
        if (this.level.teacher.getState() === TeacherState.RED_ALERT && this.level.teacher.getStateTimer() <= 0.65) {
            this.clutchStops += 1;
            this.actingScore += 25;
            this.showToast('⚡ 刀尖舔血！极限停手 +25');
        }

        this.level.setActiveIllegalAction(null);
        this.setHandsIllegal(false);

        if (wasHolding) return;

        rp.node.setScale(1, 1, 1);
        this.clearTargetZoneHighlight();
        if (rp.cfg.gesture === GestureType.DRAG) {
            const pt = this.touchToCanvasLocal(event);
            const targetKey = rp.targetZoneId ?? 'ZONE_DRAWER';
            const zone = this.dropZones.get(targetKey) ?? this.dropZones.get('ZONE_DRAWER');
            if (zone && this.hitTestNode(zone, pt, 36)) {
                this.finishProp(rp);
                return;
            }
            // 若拖进了错误的收纳区，给清晰提示
            const uniqueZones = new Set(this.dropZones.values());
            for (const z of uniqueZones) {
                if (z !== zone && this.hitTestNode(z, pt, 20)) {
                    this.showToast(`不对哦！请拖入【${this.getZoneDisplayName(targetKey)}】`);
                    break;
                }
            }
        }
        // 未进吸附区或红警松手 -> 弹回原位
        rp.node.setPosition(rp.originPos);
    }

    private finishProp(rp: IRuntimeProp): void {
        this.activeProp = null;
        this.isHolding = false;
        rp.node.setScale(1, 1, 1);
        rp.node.active = false;
        this.actingScore += 10;
        this.level.completeItem(rp.cfg.id);
        this.setHandsIllegal(false);
        this.refreshPropVisibility();
        this.refreshHud();
    }

    private buildSceneUI(): void {
        const root = this.node;
        const rootUt = root.getComponent(UITransform) || root.addComponent(UITransform);
        rootUt.setContentSize(750, 1334);

        // 1. 纯色兜底墙面 + 独立 Sprite 背景子节点（绝不与 Graphics 共用节点！）
        const wallFallback = this.makeRectNode('WallFallback', 750, 1660, new Color(243, 234, 214, 255), false);
        root.addChild(wallFallback);

        this.bgSpriteNode = new Node('BgSprite');
        this.bgSpriteNode.layer = UI_LAYER;
        this.bgSpriteNode.addComponent(UITransform).setContentSize(750, 1334);
        this.bgSprite = this.bgSpriteNode.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        root.addChild(this.bgSpriteNode);
        this.loadSpriteFrame('textures/bg/bg_campus_day', this.bgSprite);

        // 2. 上方黑板与后门玻璃窗（使用独立子节点加载班主任探头正式图）
        const board = this.makeRectNode('Blackboard', 360, 175, new Color(40, 82, 64, 225));
        board.setPosition(-170, 340, 0);
        root.addChild(board);
        this.boardTitleLbl = this.addLabel(board, 'BoardLbl', '1-1 早自习补救战\n红警3秒内松手装乖！', 22, Color.WHITE, 330, 150);

        const doorFrame = this.makeRectNode('DoorFrame', 210, 210, new Color(139, 90, 43, 255));
        doorFrame.setPosition(235, 340, 0);
        root.addChild(doorFrame);

        const doorWin = this.makeRectNode('DoorWin', 180, 162, new Color(158, 197, 214, 255));
        doorWin.setPosition(0, 10, 0);
        doorFrame.addChild(doorWin);

        // 独立 Sprite 节点挂载班主任正式图
        this.bossImgNode = new Node('BossSprite');
        this.bossImgNode.layer = UI_LAYER;
        this.bossImgNode.addComponent(UITransform).setContentSize(166, 154);
        this.bossImgNode.active = false;
        const bossSp = this.bossImgNode.addComponent(Sprite);
        bossSp.sizeMode = Sprite.SizeMode.CUSTOM;
        doorWin.addChild(this.bossImgNode);
        this.loadSpriteFrame('textures/boss/boss_teacher_peek', bossSp);

        // 老师台词气泡
        const bubble = this.makeRectNode('BossBubble', 540, 54, new Color(255, 253, 247, 245));
        bubble.setPosition(0, 198, 0);
        root.addChild(bubble);
        this.bossBubbleLbl = this.addLabel(bubble, 'BubbleLbl', '👆 点任意红标【高危】物品开始清理！', 22, new Color(43, 33, 24, 255), 510, 46);

        // 3. 课桌交互层与 3 个收纳吸附区
        this.deskRoot = new Node('DeskRoot');
        this.deskRoot.layer = UI_LAYER;
        this.deskRoot.addComponent(UITransform).setContentSize(750, 680);
        this.deskRoot.setPosition(0, -165, 0);
        root.addChild(this.deskRoot);

        const bagZone = this.makeDropZone('ZONE_BAG', '🎒 书包/文具袋', -235, -265, 205, 118, new Color(59, 130, 246, 240));
        const drawerZone = this.makeDropZone('ZONE_DRAWER', '🗄️ 课桌桌洞', 0, -265, 240, 118, new Color(74, 48, 30, 248));
        const trashZone = this.makeDropZone('ZONE_TRASH', '🗑️ 垃圾袋', 235, -265, 205, 118, new Color(71, 85, 105, 240));
        this.deskRoot.addChild(bagZone);
        this.deskRoot.addChild(drawerZone);
        this.deskRoot.addChild(trashZone);
        this.dropZones.set('ZONE_BAG', bagZone);
        this.dropZones.set('ZONE_DRAWER', drawerZone);
        this.dropZones.set('ZONE_TRASH', trashZone);
        this.dropZones.set('ZONE_POUCH', bagZone);
        this.dropZones.set('ZONE_BOOK_COVER', drawerZone);
        this.dropZones.set('ZONE_CENTER', drawerZone);

        // 4. 底部第一人称 2D 卡通双手（真实绘制袖口+手掌+中性笔，松手疯狂写字动画！）
        this.buildCartoonHands(root);

        // 5. 红警四周空心脉冲红框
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

        // 6. 顶部左侧 HUD + 4大宇宙切关按钮
        const hudBg = this.makeRectNode('HudLeft', 410, 66, new Color(255, 253, 247, 245));
        hudBg.setPosition(-150, 565, 0);
        root.addChild(hudBg);
        this.progressLbl = this.addLabel(hudBg, 'ProgLbl', '📚 0/8', 22, new Color(43, 33, 24, 255), 130, 46, -130, 0);
        this.timerLbl = this.addLabel(hudBg, 'TimeLbl', '⏱ 55s', 22, new Color(185, 28, 28, 255), 120, 46, -5, 0);
        this.scoreLbl = this.addLabel(hudBg, 'ScoreLbl', '🎭 0', 22, new Color(21, 128, 61, 255), 110, 46, 125, 0);

        const switchBtn = this.makeButton('SwitchLvBtn', '🌍 切换关卡 (1-6)', -150, 495, 250, 48, new Color(253, 224, 71, 255), new Color(43, 33, 24, 255), () => {
            this.loadLevel((this.currentLevelId % 6) + 1);
        });
        root.addChild(switchBtn);

        // 7. 右上角双模预警仪（避让微信/抖音右上角胶囊）
        const radar = new Node('RadarHud');
        radar.layer = UI_LAYER;
        radar.addComponent(UITransform).setContentSize(230, 114);
        radar.setPosition(235, 530, 0);
        this.radarBgGfx = radar.addComponent(Graphics);
        this.drawRadarCard(new Color(220, 252, 231, 250));
        root.addChild(radar);
        this.radarStatusLbl = this.addLabel(radar, 'RadarSt', '● 安全', 25, new Color(21, 128, 61, 255), 210, 44, 0, 24);
        this.radarTimerLbl = this.addLabel(radar, 'RadarTm', '点高危开局', 22, new Color(43, 33, 24, 255), 210, 40, 0, -24);

        // 8. 飘字 Toast（深色圆角胶囊底框，高对比度易读）
        this.toastNode = this.makeRectNode('Toast', 560, 56, new Color(43, 33, 24, 235));
        this.toastNode.setPosition(0, 128, 0);
        this.toastNode.active = false;
        root.addChild(this.toastNode);
        this.toastLbl = this.addLabel(this.toastNode, 'ToastLbl', '', 24, new Color(254, 240, 138, 255), 530, 48);

        // 9. 结算弹窗
        this.buildResultModal(root);
    }

    private buildCartoonHands(root: Node): void {
        this.handsRoot = new Node('HandsRoot');
        this.handsRoot.layer = UI_LAYER;
        this.handsRoot.addComponent(UITransform).setContentSize(750, 150);
        this.handsRoot.setPosition(0, -595, 0);
        this.handsOp = this.handsRoot.addComponent(UIOpacity);
        root.addChild(this.handsRoot);

        // 左手（校服袖口+手掌）
        const left = new Node('LeftHand');
        left.layer = UI_LAYER;
        left.setPosition(-210, -15, 0);
        const lg = left.addComponent(Graphics);
        lg.fillColor = new Color(251, 213, 181, 255);
        lg.strokeColor = new Color(43, 33, 24, 255);
        lg.lineWidth = 5;
        lg.roundRect(-55, -20, 110, 82, 34);
        lg.fill(); lg.stroke();
        lg.fillColor = new Color(29, 78, 216, 255);
        lg.roundRect(-65, -70, 130, 62, 14);
        lg.fill(); lg.stroke();
        this.handsRoot.addChild(left);

        // 右手（握笔疯狂写字动画节点）
        this.handsRightNode = new Node('RightHand');
        this.handsRightNode.layer = UI_LAYER;
        this.handsRightNode.setPosition(205, -15, 0);
        const rg = this.handsRightNode.addComponent(Graphics);
        // 中性笔
        rg.strokeColor = new Color(30, 41, 59, 255);
        rg.lineWidth = 10;
        rg.moveTo(-75, 78); rg.lineTo(15, 10); rg.stroke();
        rg.strokeColor = new Color(239, 68, 68, 255);
        rg.moveTo(-75, 78); rg.lineTo(-60, 66); rg.stroke();
        // 手掌+袖口
        rg.fillColor = new Color(251, 213, 181, 255);
        rg.strokeColor = new Color(43, 33, 24, 255);
        rg.lineWidth = 5;
        rg.roundRect(-55, -20, 110, 82, 34);
        rg.fill(); rg.stroke();
        rg.fillColor = new Color(29, 78, 216, 255);
        rg.roundRect(-65, -70, 130, 62, 14);
        rg.fill(); rg.stroke();
        this.handsRoot.addChild(this.handsRightNode);

        // 底部状态胶囊条
        const cap = this.makeRectNode('HandsCap', 520, 48, new Color(21, 128, 61, 245));
        cap.setPosition(0, -34, 0);
        this.handsRoot.addChild(cap);
        this.handsCaptionLbl = this.addLabel(cap, 'CapLbl', '✍️ 松手装乖中：双手认真写作业', 22, Color.WHITE, 490, 42);
    }

    private setHandsIllegal(illegal: boolean, itemName = ''): void {
        this.isIllegalPose = illegal;
        if (this.handsOp) this.handsOp.opacity = illegal ? 115 : 255;
        if (this.handsCaptionLbl) {
            this.handsCaptionLbl.string = illegal
                ? `🖐️ 违禁动作中：${itemName}（红警快松手！）`
                : '✍️ 松手装乖中：双手认真写作业';
        }
    }

    private drawRadarCard(bg: Color): void {
        if (!this.radarBgGfx) return;
        this.radarBgGfx.clear();
        this.radarBgGfx.fillColor = bg;
        this.radarBgGfx.roundRect(-115, -57, 230, 114, 18);
        this.radarBgGfx.fill();
        this.radarBgGfx.strokeColor = new Color(43, 33, 24, 255);
        this.radarBgGfx.lineWidth = 5;
        this.radarBgGfx.stroke();
    }

    private buildResultModal(root: Node): void {
        this.modalRoot = this.makeRectNode('ResultModal', 750, 1334, new Color(18, 14, 10, 205), false);
        this.modalRoot.active = false;
        root.addChild(this.modalRoot);

        const card = this.makeRectNode('ModalCard', 630, 610, new Color(255, 253, 247, 255));
        this.modalRoot.addChild(card);

        this.modalGradeLbl = this.addLabel(card, 'GradeLbl', '🏆 S 级', 44, new Color(180, 83, 9, 255), 500, 66, 0, 230);
        this.modalTitleLbl = this.addLabel(card, 'TitleLbl', '🎉 通关！', 34, new Color(43, 33, 24, 255), 560, 56, 0, 165);
        this.modalDescLbl = this.addLabel(card, 'DescLbl', '', 24, new Color(75, 61, 48, 255), 540, 130, 0, 65);

        const retryBtn = this.makeButton('RetryBtn', '立刻重来（0秒冷却）', 0, -60, 480, 74, new Color(34, 197, 94, 255), Color.WHITE, () => {
            this.loadLevel(this.currentLevelId);
        });
        card.addChild(retryBtn);

        this.modalNextBtn = this.makeButton('NextBtn', '挑战下一关 →', 0, -150, 480, 70, new Color(59, 130, 246, 255), Color.WHITE, () => {
            this.loadLevel(Math.min(6, this.currentLevelId + 1));
        });
        card.addChild(this.modalNextBtn);

        this.modalRewindBtn = this.makeButton('RewindBtn', '📺 看视频回到5秒前（可选）', 0, -150, 480, 70, new Color(253, 224, 71, 255), new Color(43, 33, 24, 255), () => {
            this.onClickOptionalRewind();
        });
        card.addChild(this.modalRewindBtn);

        const shareBtn = this.makeButton('ShareBtn', '📤 晒战绩 / 录屏分享', 0, -235, 480, 60, new Color(249, 115, 22, 255), Color.WHITE, () => {
            this.onClickShare();
        });
        card.addChild(shareBtn);
    }

    private applySafeArea(): void {
        const insets = this.app.platform.getSafeAreaInsets();
        if (this.radarBgGfx?.node) {
            const p = this.radarBgGfx.node.position;
            this.radarBgGfx.node.setPosition(p.x, p.y - Math.max(0, insets.capsuleBottom - 88), p.z);
        }
    }

    public loadLevel(levelId: number): void {
        this.currentLevelId = levelId;
        this.started = false;
        this.rewindUsed = false;
        this.actingScore = 0;
        this.clutchStops = 0;
        this.activeProp = null;
        this.isHolding = false;
        if (this.modalRoot) this.modalRoot.active = false;
        if (this.bossImgNode) this.bossImgNode.active = false;

        const base = this.app.startLevel(levelId);
        this.level = new LevelController(base.config, {
            onStateChange: (st) => this.onTeacherStateChanged(st),
            onItemCompleted: (item) => {
                this.showToast(`✅ 完成：${item.name} (+10)`);
            },
            onWin: (elapsed) => {
                this.app.save.recordLevelWin(levelId, elapsed);
                const total = this.actingScore + Math.round(this.level.getRemainingTime() * 2);
                const grade = total >= 160 ? 'S' : total >= 120 ? 'A' : 'B';
                const titles: Record<string, string> = { S: '🏆 奥斯卡三好影帝！', A: '😎 极限伪装大师！', B: '😅 惊险糊弄过关！' };
                this.showResultModal(
                    true,
                    `${grade} 级`,
                    titles[grade],
                    `【${this.level.config.title}】过关！\n用时 ${elapsed.toFixed(1)}s · 演技 ${this.actingScore} · 极限停手 ${this.clutchStops}次`
                );
            },
            onFail: (_reason: FailReason, _itemId, tip) => {
                this.app.platform.vibrateShort();
                this.showResultModal(false, '😱 社死', '交出来！叫家长！', tip);
            },
        });

        if (this.boardTitleLbl) {
            this.boardTitleLbl.string = `${this.level.config.title}\n${this.level.config.subtitle}`;
        }
        if (this.bossBubbleLbl) {
            this.bossBubbleLbl.string = '👆 点任意红标【高危】物品立刻开始！';
        }
        if (this.bgSpriteNode) {
            this.bgSpriteNode.active = levelId <= 2;
        }

        this.app.platform.startScreenRecord?.(30);
        this.app.platform.trackEvent?.('level_start', { levelId });
        this.spawnDeskProps();
        this.setHandsIllegal(false);
        this.refreshHud();
    }

    private spawnDeskProps(): void {
        if (!this.deskRoot) return;
        this.runtimeProps.forEach((rp) => rp.node.destroy());
        this.runtimeProps = [];

        // 3x2 零重叠网格坐标
        const slots: [number, number][] = [
            [-230, 175], [0, 175], [230, 175],
            [-230, -20], [0, -20], [230, -20],
        ];

        this.level.config.items.forEach((item, idx) => {
            const [sx, sy] = slots[idx % slots.length];
            const isHigh = item.exposureWhenIncomplete === ExposureLevel.HIGH;
            const w = 205;
            const h = 165;

            const cardColor = isHigh ? new Color(254, 226, 226, 250) : new Color(255, 253, 247, 250);
            const node = this.makeRectNode(`Prop_${item.id}`, w, h, cardColor);
            node.setPosition(sx, sy, 0);

            // 独立矢量/图片外观子节点（绝不与父节点 Graphics 冲突！）
            const artNode = new Node('Art');
            artNode.layer = UI_LAYER;
            artNode.addComponent(UITransform).setContentSize(110, 82);
            artNode.setPosition(0, 26, 0);
            node.addChild(artNode);

            if (item.id === 'L3_01' || item.id === 'L4_01') {
                const sp = artNode.addComponent(Sprite);
                sp.sizeMode = Sprite.SizeMode.CUSTOM;
                this.loadSpriteFrame('textures/props/prop_hotpot_open', sp);
            } else {
                this.drawCartoonPropIcon(artNode.addComponent(Graphics), item);
            }

            const gestureHint =
                item.gesture === GestureType.TAP ? '👆 点击处理' :
                item.gesture === GestureType.DRAG ? `👇 拖入${this.getZoneShortName(item.targetZoneId)}` :
                item.gesture === GestureType.HOLD ? `⏱ 长按 ${item.holdDuration ?? 1.8}s` : '👉 右滑摊开';

            const hintColor =
                item.gesture === GestureType.DRAG
                    ? this.getZoneHintColor(item.targetZoneId)
                    : new Color(75, 85, 99, 255);

            this.addLabel(
                node,
                'NameLbl',
                `${isHigh ? '🔥' : ''}${item.name}`,
                21,
                isHigh ? new Color(153, 27, 27, 255) : new Color(43, 33, 24, 255),
                190,
                34,
                0,
                -30
            );
            this.addLabel(node, 'HintLbl', gestureHint, 19, hintColor, 195, 30, 0, -58);

            let holdFill: Graphics | undefined;
            if (item.gesture === GestureType.HOLD) {
                const bar = this.makeRectNode('HoldBg', 150, 14, new Color(229, 231, 235, 255), false);
                bar.setPosition(0, -74, 0);
                node.addChild(bar);
                const fillNode = new Node('HoldFill');
                fillNode.layer = UI_LAYER;
                fillNode.setPosition(-75, 0, 0);
                bar.addChild(fillNode);
                holdFill = fillNode.addComponent(Graphics);
            }

            this.deskRoot!.addChild(node);
            this.runtimeProps.push({
                cfg: item,
                node,
                artNode,
                originPos: new Vec3(sx, sy, 0),
                targetZoneId: item.targetZoneId,
                holdFill,
                holdWidth: 150,
                w,
                h,
            });
        });

        this.refreshPropVisibility();
    }

    /** 为每个道具绘制辨识度极高的 2D 粗描边卡通矢量图标 */
    private drawCartoonPropIcon(g: Graphics, item: IItemConfig): void {
        const ink = new Color(43, 33, 24, 255);
        g.strokeColor = ink;
        g.lineWidth = 4;
        const name = item.name;
        if (name.includes('手机')) {
            g.fillColor = new Color(30, 41, 59, 255);
            g.roundRect(-24, -36, 48, 72, 10); g.fill(); g.stroke();
            g.fillColor = name.includes('亮') || name.includes('震') || name.includes('开黑')
                ? new Color(56, 189, 248, 255)
                : name.includes('烫') ? new Color(239, 68, 68, 255) : new Color(15, 23, 42, 255);
            g.roundRect(-18, -26, 36, 52, 4); g.fill();
        } else if (name.includes('漫画') || name.includes('课本') || name.includes('书') || name.includes('本')) {
            g.fillColor = name.includes('漫画') ? new Color(239, 68, 68, 255) : new Color(22, 163, 74, 255);
            g.roundRect(-36, -30, 72, 60, 8); g.fill(); g.stroke();
            g.fillColor = Color.WHITE;
            g.rect(-24, -12, 48, 28); g.fill(); g.stroke();
        } else if (name.includes('水杯') || name.includes('奶茶') || name.includes('水桶')) {
            g.fillColor = name.includes('奶茶') ? new Color(254, 243, 199, 255) : new Color(56, 189, 248, 255);
            g.roundRect(-22, -32, 44, 58, 8); g.fill(); g.stroke();
            g.fillColor = new Color(2, 132, 199, 255);
            g.roundRect(-14, 24, 28, 12, 4); g.fill(); g.stroke();
        } else if (name.includes('油') || name.includes('味') || name.includes('烟')) {
            g.fillColor = name.includes('烟') ? new Color(226, 232, 240, 255) : new Color(239, 68, 68, 210);
            g.circle(-14, 0, 22); g.circle(12, 6, 24); g.circle(4, -12, 18); g.fill(); g.stroke();
        } else if (name.includes('辣条') || name.includes('零食')) {
            g.fillColor = new Color(249, 115, 22, 255);
            g.roundRect(-28, -32, 56, 64, 8); g.fill(); g.stroke();
        } else if (name.includes('耳机')) {
            g.fillColor = new Color(244, 63, 94, 255);
            g.arc(0, -6, 26, 0, Math.PI, false); g.stroke();
            g.roundRect(-34, -24, 16, 26, 6); g.roundRect(18, -24, 16, 26, 6); g.fill(); g.stroke();
        } else if (name.includes('猫')) {
            g.fillColor = new Color(251, 146, 60, 255);
            g.circle(0, -4, 28); g.fill(); g.stroke();
            g.fillColor = ink;
            g.circle(-10, 2, 4); g.circle(10, 2, 4); g.fill();
        } else {
            g.fillColor = new Color(254, 249, 195, 255);
            g.roundRect(-32, -26, 64, 52, 6); g.fill(); g.stroke();
        }
    }

    private refreshPropVisibility(): void {
        this.runtimeProps.forEach((rp) => {
            const done = this.level.isItemCompleted(rp.cfg.id);
            const can = this.level.canInteractWith(rp.cfg.id);
            rp.node.active = !done && can;
        });
    }

    private onTeacherStateChanged(st: TeacherState): void {
        if (this.bossImgNode) {
            this.bossImgNode.active =
                st === TeacherState.YELLOW_WARN ||
                st === TeacherState.RED_ALERT ||
                st === TeacherState.INSPECTING;
            this.bossImgNode.setPosition(0, st === TeacherState.INSPECTING ? 0 : -28, 0);
        }
        if (this.bossBubbleLbl) {
            if (st === TeacherState.YELLOW_WARN) this.bossBubbleLbl.string = '⚠️ 后门玻璃反光，有人靠近！';
            else if (st === TeacherState.RED_ALERT) this.bossBubbleLbl.string = '🚨 红警！3 秒内立刻松开手指装乖！';
            else if (st === TeacherState.INSPECTING) this.bossBubbleLbl.string = '👁 巡视中！双手别碰桌面！';
            else if (st === TeacherState.FAKE_LEAVE) this.bossBubbleLbl.string = '⚡ 小心杀个回马枪！';
            else this.bossBubbleLbl.string = '✅ 安全期：抓紧把桌面违禁品收好！';
        }
        if (st === TeacherState.RED_ALERT) {
            this.app.platform.vibrateShort();
        }
    }

    private showResultModal(win: boolean, grade: string, title: string, desc: string): void {
        if (!this.modalRoot) return;
        this.modalRoot.active = true;
        if (this.modalGradeLbl) this.modalGradeLbl.string = grade;
        if (this.modalTitleLbl) this.modalTitleLbl.string = title;
        if (this.modalDescLbl) this.modalDescLbl.string = desc;
        if (this.modalNextBtn) this.modalNextBtn.active = win && this.currentLevelId < 6;
        if (this.modalRewindBtn) {
            this.modalRewindBtn.active = !win && !this.rewindUsed && this.app.platform.isRewardedAdAvailable();
        }
    }

    private showToast(msg: string): void {
        if (!this.toastLbl || !this.toastNode) return;
        this.toastNode.active = true;
        this.toastLbl.string = msg;
        this.toastTimer = 1.6;
    }

    protected update(dt: number): void {
        this.animClock += dt;

        // 右手写字微动画
        if (this.handsRightNode && !this.isIllegalPose) {
            const dx = Math.sin(this.animClock * 24) * 7;
            const dy = Math.cos(this.animClock * 24) * 3;
            this.handsRightNode.setPosition(205 + dx, -15 + dy, 0);
        }

        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0 && this.toastLbl && this.toastNode) {
                this.toastLbl.string = '';
                this.toastNode.active = false;
            }
        }

        if (!this.started || !this.level || this.level.isFinished() || this.level.isPaused()) return;

        // 长按进度累计（松手保留进度）
        if (this.isHolding && this.activeProp) {
            const pct = this.level.addHoldProgress(this.activeProp.cfg.id, dt);
            if (this.activeProp.holdFill) {
                this.activeProp.holdFill.clear();
                this.activeProp.holdFill.fillColor = new Color(245, 158, 11, 255);
                this.activeProp.holdFill.roundRect(0, -7, this.activeProp.holdWidth * pct, 14, 6);
                this.activeProp.holdFill.fill();
            }
            if (pct >= 1) {
                this.finishProp(this.activeProp);
            }
        }

        this.level.update(dt);
        this.refreshHud();
    }

    private refreshHud(): void {
        if (this.progressLbl) this.progressLbl.string = `📚 ${this.level.getCompletedCount()}/${this.level.getTotalCount()}`;
        if (this.timerLbl) this.timerLbl.string = `⏱ ${Math.ceil(this.level.getRemainingTime())}s`;
        if (this.scoreLbl) this.scoreLbl.string = `🎭 ${this.actingScore}`;

        const st = this.level.teacher.getState();
        const rem = this.level.teacher.getStateTimer();
        if (this.radarStatusLbl && this.radarTimerLbl) {
            if (st === TeacherState.SAFE_IDLE) {
                this.drawRadarCard(new Color(220, 252, 231, 250));
                this.radarStatusLbl.string = '● 安全';
                this.radarStatusLbl.color = new Color(21, 128, 61, 255);
                this.radarTimerLbl.string = this.started ? '抓紧清理' : '点高危开局';
            } else if (st === TeacherState.YELLOW_WARN) {
                this.drawRadarCard(new Color(254, 243, 199, 250));
                this.radarStatusLbl.string = '▲ 靠近中';
                this.radarStatusLbl.color = new Color(180, 83, 9, 255);
                this.radarTimerLbl.string = '后门反光!';
            } else if (st === TeacherState.RED_ALERT) {
                this.drawRadarCard(new Color(254, 226, 226, 255));
                this.radarStatusLbl.string = '! 快松手!';
                this.radarStatusLbl.color = new Color(185, 28, 28, 255);
                this.radarTimerLbl.string = `${rem.toFixed(1)}s 停手`;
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
            this.level.rewindFiveSeconds();
            this.showToast('⏪ 已回溯 5 秒，暂时安全！');
        }
    }

    public async onClickShare(): Promise<void> {
        const title = `我在《老师就在我后面》拿了高分，你能撑几秒？`;
        if (this.app.platform.platformName === 'douyin') {
            await this.app.platform.stopAndShareRecord?.(title);
        } else {
            this.app.platform.shareChallenge?.(title, `lv=${this.currentLevelId}`);
        }
    }

    private loadSpriteFrame(path: string, target: Sprite): void {
        resources.load(`${path}/spriteFrame`, SpriteFrame, (err, sf) => {
            if (!err && sf && target.isValid) {
                target.spriteFrame = sf;
                return;
            }
            resources.load(path, ImageAsset, (err2, img) => {
                if (!err2 && img && target.isValid) {
                    const tex = new Texture2D();
                    tex.image = img;
                    const frame = new SpriteFrame();
                    frame.texture = tex;
                    target.spriteFrame = frame;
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
        g.roundRect(-w / 2, -h / 2, w, h, 16);
        g.fill();
        if (stroke) {
            g.strokeColor = new Color(43, 33, 24, 255);
            g.lineWidth = 4;
            g.stroke();
        }
        return n;
    }

    private getZoneShortName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return '书包';
        if (zoneId === 'ZONE_TRASH') return '垃圾袋';
        return '桌洞';
    }

    private getZoneDisplayName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return '🎒 书包/文具袋';
        if (zoneId === 'ZONE_TRASH') return '🗑️ 垃圾袋';
        return '🗄️ 课桌桌洞';
    }

    private getZoneHintColor(zoneId?: string): Color {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return new Color(29, 78, 216, 255);
        if (zoneId === 'ZONE_TRASH') return new Color(71, 85, 105, 255);
        return new Color(120, 53, 15, 255);
    }

    private highlightTargetZone(zoneId?: string): void {
        this.clearTargetZoneHighlight();
        const zone = this.dropZones.get(zoneId ?? 'ZONE_DRAWER') ?? this.dropZones.get('ZONE_DRAWER');
        if (!zone) return;
        this.highlightedZone = zone;
        zone.setScale(1.08, 1.08, 1);
        const ut = zone.getComponent(UITransform);
        if (ut) {
            const hl = new Node('HighlightBorder');
            hl.layer = UI_LAYER;
            const g = hl.addComponent(Graphics);
            g.strokeColor = new Color(253, 224, 71, 255);
            g.lineWidth = 8;
            g.roundRect(-ut.width / 2 - 4, -ut.height / 2 - 4, ut.width + 8, ut.height + 8, 18);
            g.stroke();
            zone.addChild(hl);
        }
    }

    private clearTargetZoneHighlight(): void {
        if (!this.highlightedZone) return;
        this.highlightedZone.setScale(1, 1, 1);
        const hl = this.highlightedZone.getChildByName('HighlightBorder');
        if (hl) hl.destroy();
        this.highlightedZone = null;
    }

    private makeDropZone(name: string, title: string, x: number, y: number, w: number, h: number, color: Color): Node {
        const n = this.makeRectNode(name, w, h, color);
        n.setPosition(x, y, 0);
        this.addLabel(n, 'ZoneLbl', title, 20, Color.WHITE, w - 16, h - 14);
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
        onClick: () => void
    ): Node {
        const n = this.makeRectNode(name, w, h, bg);
        n.setPosition(x, y, 0);
        this.addLabel(n, 'BtnLbl', text, 23, fg, w - 20, h - 10);
        this.clickableButtons.push({ node: n, onClick });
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
        lbl.lineHeight = fontSize + 8;
        lbl.color = color;
        lbl.horizontalAlign = Label.HorizontalAlign.CENTER;
        lbl.verticalAlign = Label.VerticalAlign.CENTER;
        lbl.overflow = Label.Overflow.SHRINK;
        parent.addChild(n);
        return lbl;
    }
}
