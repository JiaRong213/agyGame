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
    spriteNode: Node;
    originPos: Vec3;
    targetZoneId?: string;
    holdFill?: Graphics;
    holdWidth: number;
}

/**
 * Cocos Creator 3.8 全桌远景实物版主控（零卡片框！）
 * - 拉远全桌视角：整张木质书桌居中，左边挂书包，右边挂垃圾袋，正下方对应真实桌洞
 * - 取消卡片制度：全部物品直接以透明底实物 PNG 摆放在课桌木面上，仅附极简操作小标签
 * - 兼容微信开发者工具鼠标左键、抖音小游戏及真机触屏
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

    // 课桌与实物交互层
    private deskRoot: Node | null = null;
    private openBookNode: Node | null = null;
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

    private touchToCanvasLocal(event: EventTouch): Vec3 {
        const uiLoc = event.getUILocation();
        const vis = view.getVisibleSize();
        return new Vec3(uiLoc.x - vis.width * 0.5, uiLoc.y - vis.height * 0.5, 0);
    }

    private hitTestNode(node: Node, canvasLocal: Vec3, pad = 16): boolean {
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

    private onGlobalTouchStart(event: EventTouch): void {
        const pt = this.touchToCanvasLocal(event);

        // 1. 优先响应按钮
        for (let i = this.clickableButtons.length - 1; i >= 0; i--) {
            const btn = this.clickableButtons[i];
            if (btn.node.activeInHierarchy && this.hitTestNode(btn.node, pt, 8)) {
                btn.onClick();
                return;
            }
        }
        if (this.modalRoot?.active) return;

        // 2. 检测桌面实物道具
        for (let i = this.runtimeProps.length - 1; i >= 0; i--) {
            const rp = this.runtimeProps[i];
            if (!rp.node.active) continue;
            if (!this.hitTestNode(rp.node, pt, 18)) continue;

            if (!this.started) {
                this.started = true;
                this.showToast('⏱ 开局计时！红警 3 秒内必须松手装乖！');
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
            rp.node.setScale(1.15, 1.15, 1);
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
            if (dx > 50) {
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

        if (this.level.teacher.getState() === TeacherState.RED_ALERT && this.level.teacher.getStateTimer() <= 0.65) {
            this.clutchStops += 1;
            this.actingScore += 25;
            this.showToast('⚡ 刀尖舔血！极限停手 +25');
        }

        this.level.setActiveIllegalAction(null);
        this.setHandsIllegal(false);
        this.clearTargetZoneHighlight();

        if (wasHolding) return;

        rp.node.setScale(1, 1, 1);
        if (rp.cfg.gesture === GestureType.DRAG) {
            const pt = this.touchToCanvasLocal(event);
            const targetKey = rp.targetZoneId ?? 'ZONE_DRAWER';
            const zone = this.dropZones.get(targetKey) ?? this.dropZones.get('ZONE_DRAWER');
            if (zone && this.hitTestNode(zone, pt, 42)) {
                this.finishProp(rp);
                return;
            }
            const uniqueZones = new Set(this.dropZones.values());
            for (const z of uniqueZones) {
                if (z !== zone && this.hitTestNode(z, pt, 24)) {
                    this.showToast(`不对哦！请拖到【${this.getZoneDisplayName(targetKey)}】`);
                    break;
                }
            }
        }
        rp.node.setPosition(rp.originPos);
    }

    private finishProp(rp: IRuntimeProp): void {
        this.activeProp = null;
        this.isHolding = false;
        this.clearTargetZoneHighlight();
        rp.node.setScale(1, 1, 1);
        rp.node.active = false;
        this.actingScore += 10;

        // 课本/错题本右滑摊开后，在桌面留下真实摊开的课本实物！
        if (rp.cfg.gesture === GestureType.SWIPE && this.openBookNode) {
            this.openBookNode.active = true;
        }

        this.level.completeItem(rp.cfg.id);
        this.setHandsIllegal(false);
        this.refreshPropVisibility();
        this.refreshHud();
    }

    private buildSceneUI(): void {
        const root = this.node;
        const rootUt = root.getComponent(UITransform) || root.addComponent(UITransform);
        rootUt.setContentSize(750, 1334);

        // 1. 拉远全桌视角主背景（完整木质书桌居中 + 左/右走廊留白 + 黑板 + 后门玻璃窗）
        const bgFallback = this.makeRectNode('BgFallback', 750, 1660, new Color(243, 234, 214, 255), false);
        root.addChild(bgFallback);

        const bgNode = new Node('BgWideSprite');
        bgNode.layer = UI_LAYER;
        bgNode.addComponent(UITransform).setContentSize(750, 1334);
        this.bgSprite = bgNode.addComponent(Sprite);
        this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        root.addChild(bgNode);
        this.loadSpriteFrame('textures/bg/bg_campus_wide', this.bgSprite);

        // 2. 直接写在背景绿色黑板上的关卡标题（无多余遮挡方框）
        const boardTextHost = new Node('BoardTextHost');
        boardTextHost.layer = UI_LAYER;
        boardTextHost.addComponent(UITransform).setContentSize(310, 200);
        boardTextHost.setPosition(-205, 412, 0);
        root.addChild(boardTextHost);
        this.boardTitleLbl = this.addLabel(boardTextHost, 'BoardLbl', '1-1 早自习补救战\n红警3秒内松手装乖！', 22, new Color(245, 255, 245, 240), 295, 180);

        // 3. 班主任探头透明 PNG（精准嵌在背景后门的玻璃窗内！）
        this.bossImgNode = new Node('BossWindowSprite');
        this.bossImgNode.layer = UI_LAYER;
        this.bossImgNode.addComponent(UITransform).setContentSize(136, 152);
        this.bossImgNode.setPosition(218, 418, 0);
        this.bossImgNode.active = false;
        const bossSp = this.bossImgNode.addComponent(Sprite);
        bossSp.sizeMode = Sprite.SizeMode.CUSTOM;
        root.addChild(this.bossImgNode);
        this.loadSpriteFrame('textures/boss/boss_teacher_peek', bossSp);

        // 老师台词气泡（位于墙与书桌之间的空旷瓷砖处，不遮挡黑板也不遮挡书桌）
        const bubble = this.makeRectNode('BossBubble', 540, 48, new Color(255, 253, 247, 238));
        bubble.setPosition(0, 118, 0);
        root.addChild(bubble);
        this.bossBubbleLbl = this.addLabel(bubble, 'BubbleLbl', '👆 直接点桌上红标高危物品开局！', 21, new Color(43, 33, 24, 255), 510, 42);

        // 4. 课桌与左右悬挂物交互层
        this.deskRoot = new Node('DeskRoot');
        this.deskRoot.layer = UI_LAYER;
        this.deskRoot.addComponent(UITransform).setContentSize(750, 760);
        this.deskRoot.setPosition(0, 0, 0);
        root.addChild(this.deskRoot);

        // 书桌左边紧贴挂着的实物书包（ZONE_BAG）
        const bagZone = this.makeSpriteDropZone('ZONE_BAG', 'textures/props/zone_bag', '🎒 书包', -236, -268, 142, 162, new Color(29, 78, 216, 235));
        // 书桌右边紧贴挂着的实物垃圾袋（ZONE_TRASH）
        const trashZone = this.makeSpriteDropZone('ZONE_TRASH', 'textures/props/zone_trash', '🗑️ 垃圾袋', 236, -276, 134, 158, new Color(71, 85, 105, 235));
        // 书桌正下方真实抽屉洞（ZONE_DRAWER，精准贴合背景木桌洞！）
        const drawerZone = new Node('ZONE_DRAWER');
        drawerZone.layer = UI_LAYER;
        drawerZone.addComponent(UITransform).setContentSize(366, 82);
        drawerZone.setPosition(0, -230, 0);
        const dg = drawerZone.addComponent(Graphics);
        dg.fillColor = new Color(35, 20, 10, 70);
        dg.roundRect(-183, -41, 366, 82, 10);
        dg.fill();
        this.addLabel(drawerZone, 'DrawerLbl', '🗄️ 课桌桌洞（拖入隐藏）', 19, new Color(254, 243, 199, 235), 340, 44);

        this.deskRoot.addChild(bagZone);
        this.deskRoot.addChild(drawerZone);
        this.deskRoot.addChild(trashZone);
        this.dropZones.set('ZONE_BAG', bagZone);
        this.dropZones.set('ZONE_POUCH', bagZone);
        this.dropZones.set('ZONE_DRAWER', drawerZone);
        this.dropZones.set('ZONE_BOOK_COVER', drawerZone);
        this.dropZones.set('ZONE_CENTER', drawerZone);
        this.dropZones.set('ZONE_TRASH', trashZone);

        // 摊开的课本实物占位（完成右滑摊开课本后显示在桌面中央）
        this.openBookNode = new Node('OpenBookSprite');
        this.openBookNode.layer = UI_LAYER;
        this.openBookNode.addComponent(UITransform).setContentSize(128, 128);
        this.openBookNode.setPosition(0, -118, 0);
        this.openBookNode.active = false;
        const bookSp = this.openBookNode.addComponent(Sprite);
        bookSp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadSpriteFrame('textures/props/prop_book_open', bookSp);
        this.deskRoot.addChild(this.openBookNode);

        // 5. 底部第一人称卡通双手（位于桌腿下方地板区域，零遮挡）
        this.buildCartoonHands(root);

        // 6. 红警四周空心脉冲红框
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

        // 7. 顶部安全区 HUD（落在黑板上方纯米色墙面，清爽不压黑板）
        const hudBg = this.makeRectNode('HudLeft', 400, 56, new Color(255, 253, 247, 242));
        hudBg.setPosition(-155, 610, 0);
        root.addChild(hudBg);
        this.progressLbl = this.addLabel(hudBg, 'ProgLbl', '📚 0/8', 21, new Color(43, 33, 24, 255), 125, 42, -130, 0);
        this.timerLbl = this.addLabel(hudBg, 'TimeLbl', '⏱ 55s', 21, new Color(185, 28, 28, 255), 115, 42, -5, 0);
        this.scoreLbl = this.addLabel(hudBg, 'ScoreLbl', '🎭 0', 21, new Color(21, 128, 61, 255), 105, 42, 120, 0);

        const switchBtn = this.makeButton('SwitchLvBtn', '🌍 切关(1-6)', -245, 548, 210, 44, new Color(253, 224, 71, 255), new Color(43, 33, 24, 255), () => {
            this.loadLevel((this.currentLevelId % 6) + 1);
        });
        root.addChild(switchBtn);

        // 8. 右上角双模预警仪（避让微信/抖音胶囊，位于后门玻璃窗正上方）
        const radar = new Node('RadarHud');
        radar.layer = UI_LAYER;
        radar.addComponent(UITransform).setContentSize(220, 98);
        radar.setPosition(232, 578, 0);
        this.radarBgGfx = radar.addComponent(Graphics);
        this.drawRadarCard(new Color(220, 252, 231, 248));
        root.addChild(radar);
        this.radarStatusLbl = this.addLabel(radar, 'RadarSt', '● 安全', 23, new Color(21, 128, 61, 255), 204, 40, 0, 21);
        this.radarTimerLbl = this.addLabel(radar, 'RadarTm', '点高危开局', 20, new Color(43, 33, 24, 255), 204, 36, 0, -21);

        // 9. 高对比度深色胶囊 Toast
        this.toastNode = this.makeRectNode('Toast', 560, 50, new Color(43, 33, 24, 238));
        this.toastNode.setPosition(0, 58, 0);
        this.toastNode.active = false;
        root.addChild(this.toastNode);
        this.toastLbl = this.addLabel(this.toastNode, 'ToastLbl', '', 22, new Color(254, 240, 138, 255), 530, 42);

        // 10. 胜利 / 失败结算弹窗
        this.buildResultModal(root);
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
    ): Node {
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

        const badge = this.makeRectNode('ZoneBadge', 124, 32, badgeColor);
        badge.setPosition(0, -h * 0.5 - 12, 0);
        this.addLabel(badge, 'ZoneLbl', labelText, 18, Color.WHITE, 118, 28);
        container.addChild(badge);
        return container;
    }

    private buildCartoonHands(root: Node): void {
        this.handsRoot = new Node('HandsRoot');
        this.handsRoot.layer = UI_LAYER;
        this.handsRoot.addComponent(UITransform).setContentSize(750, 130);
        this.handsRoot.setPosition(0, -605, 0);
        this.handsOp = this.handsRoot.addComponent(UIOpacity);
        root.addChild(this.handsRoot);

        const left = new Node('LeftHand');
        left.layer = UI_LAYER;
        left.setPosition(-215, -12, 0);
        const lg = left.addComponent(Graphics);
        lg.fillColor = new Color(251, 213, 181, 255);
        lg.strokeColor = new Color(43, 33, 24, 255);
        lg.lineWidth = 5;
        lg.roundRect(-50, -18, 100, 74, 30); lg.fill(); lg.stroke();
        lg.fillColor = new Color(29, 78, 216, 255);
        lg.roundRect(-58, -64, 116, 56, 14); lg.fill(); lg.stroke();
        this.handsRoot.addChild(left);

        this.handsRightNode = new Node('RightHand');
        this.handsRightNode.layer = UI_LAYER;
        this.handsRightNode.setPosition(210, -12, 0);
        const rg = this.handsRightNode.addComponent(Graphics);
        rg.strokeColor = new Color(30, 41, 59, 255);
        rg.lineWidth = 9;
        rg.moveTo(-68, 70); rg.lineTo(14, 10); rg.stroke();
        rg.strokeColor = new Color(239, 68, 68, 255);
        rg.moveTo(-68, 70); rg.lineTo(-54, 59); rg.stroke();
        rg.fillColor = new Color(251, 213, 181, 255);
        rg.strokeColor = new Color(43, 33, 24, 255);
        rg.lineWidth = 5;
        rg.roundRect(-50, -18, 100, 74, 30); rg.fill(); rg.stroke();
        rg.fillColor = new Color(29, 78, 216, 255);
        rg.roundRect(-58, -64, 116, 56, 14); rg.fill(); rg.stroke();
        this.handsRoot.addChild(this.handsRightNode);

        const cap = this.makeRectNode('HandsCap', 490, 44, new Color(21, 128, 61, 242));
        cap.setPosition(0, -28, 0);
        this.handsRoot.addChild(cap);
        this.handsCaptionLbl = this.addLabel(cap, 'CapLbl', '✍️ 松手装乖态：双手认真写作业', 21, Color.WHITE, 465, 38);
    }

    private setHandsIllegal(illegal: boolean, itemName = ''): void {
        this.isIllegalPose = illegal;
        if (this.handsOp) this.handsOp.opacity = illegal ? 110 : 255;
        if (this.handsCaptionLbl) {
            this.handsCaptionLbl.string = illegal
                ? `🖐️ 违禁操作中：${itemName}（红警快松手！）`
                : '✍️ 松手装乖态：双手认真写作业';
        }
    }

    private drawRadarCard(bg: Color): void {
        if (!this.radarBgGfx) return;
        this.radarBgGfx.clear();
        this.radarBgGfx.fillColor = bg;
        this.radarBgGfx.roundRect(-110, -49, 220, 98, 16);
        this.radarBgGfx.fill();
        this.radarBgGfx.strokeColor = new Color(43, 33, 24, 255);
        this.radarBgGfx.lineWidth = 4;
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
        this.clearTargetZoneHighlight();
        if (this.modalRoot) this.modalRoot.active = false;
        if (this.bossImgNode) this.bossImgNode.active = false;
        if (this.openBookNode) this.openBookNode.active = false;

        const base = this.app.startLevel(levelId);
        this.level = new LevelController(base.config, {
            onStateChange: (st) => this.onTeacherStateChanged(st),
            onItemCompleted: (item) => {
                this.showToast(`✅ 已处理：${item.name} (+10)`);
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
            this.bossBubbleLbl.string = '👆 直接点桌上红标高危物品开局！';
        }

        this.app.platform.startScreenRecord?.(30);
        this.app.platform.trackEvent?.('level_start', { levelId });
        this.spawnDeskProps();
        this.setHandsIllegal(false);
        this.refreshHud();
    }

    /** 根据道具名称自动匹配对应的真实透明底实物 PNG 路径 */
    private getPropTexturePath(item: IItemConfig): string {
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

    private spawnDeskProps(): void {
        if (!this.deskRoot) return;
        this.runtimeProps.forEach((rp) => rp.node.destroy());
        this.runtimeProps = [];

        // 精准贴合 bg_campus_wide.jpg 梯形木桌面的 6 个自然摆放位置（完全取消卡片框，前后排 Δy=112px 零遮挡！）
        const slots: [number, number][] = [
            [-138, -36], [0, -34], [138, -36],
            [-162, -148], [0, -150], [162, -148],
        ];

        this.level.config.items.forEach((item, idx) => {
            const [sx, sy] = slots[idx % slots.length];
            const isHigh = item.exposureWhenIncomplete === ExposureLevel.HIGH;

            // 透明容器节点（无卡片底色、无外框！）
            const node = new Node(`Prop_${item.id}`);
            node.layer = UI_LAYER;
            node.addComponent(UITransform).setContentSize(102, 102);
            node.setPosition(sx, sy, 0);

            // 独立实物 Sprite 子节点（直接摆在木桌面上）
            const spNode = new Node('PropSprite');
            spNode.layer = UI_LAYER;
            spNode.addComponent(UITransform).setContentSize(88, 88);
            spNode.setPosition(0, 8, 0);
            const sp = spNode.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            node.addChild(spNode);
            this.loadSpriteFrame(this.getPropTexturePath(item), sp);

            // 极简悬浮提示小胶囊（清晰写明点/长按/右滑/具体拖到哪）
            const shortHint =
                item.gesture === GestureType.TAP ? `${isHigh ? '🔥' : ''}点${item.name.slice(0, 3)}` :
                item.gesture === GestureType.DRAG ? `${isHigh ? '🔥' : ''}拖→${this.getZoneShortName(item.targetZoneId)}` :
                item.gesture === GestureType.HOLD ? `长按${item.holdDuration ?? 1.8}s` : '右滑摊开';

            const pillBg = isHigh
                ? new Color(220, 38, 38, 235)
                : item.gesture === GestureType.DRAG
                    ? this.getZonePillBg(item.targetZoneId)
                    : new Color(43, 33, 24, 220);

            const pill = this.makeRectNode('MicroTag', 102, 24, pillBg, false);
            pill.setPosition(0, -42, 0);
            this.addLabel(pill, 'TagLbl', shortHint, 15, Color.WHITE, 98, 22);
            node.addChild(pill);

            let holdFill: Graphics | undefined;
            if (item.gesture === GestureType.HOLD) {
                const bar = this.makeRectNode('HoldBg', 100, 10, new Color(255, 255, 255, 230), false);
                bar.setPosition(0, -68, 0);
                node.addChild(bar);
                const fillNode = new Node('HoldFill');
                fillNode.layer = UI_LAYER;
                fillNode.setPosition(-50, 0, 0);
                bar.addChild(fillNode);
                holdFill = fillNode.addComponent(Graphics);
            }

            this.deskRoot!.addChild(node);
            this.runtimeProps.push({
                cfg: item,
                node,
                spriteNode: spNode,
                originPos: new Vec3(sx, sy, 0),
                targetZoneId: item.targetZoneId,
                holdFill,
                holdWidth: 100,
            });
        });

        this.refreshPropVisibility();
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
            this.bossImgNode.setPosition(218, st === TeacherState.INSPECTING ? 422 : 400, 0);
        }
        if (this.bossBubbleLbl) {
            if (st === TeacherState.YELLOW_WARN) this.bossBubbleLbl.string = '⚠️ 后门玻璃窗有人影靠近！';
            else if (st === TeacherState.RED_ALERT) this.bossBubbleLbl.string = '🚨 红警！3 秒内立刻松手装乖！';
            else if (st === TeacherState.INSPECTING) this.bossBubbleLbl.string = '👁 老师盯着看呢！双手别动！';
            else if (st === TeacherState.FAKE_LEAVE) this.bossBubbleLbl.string = '⚡ 小心杀个回马枪！';
            else this.bossBubbleLbl.string = '✅ 安全期：把桌上实物收进左边书包 / 桌洞 / 右边垃圾袋！';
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

        if (this.handsRightNode && !this.isIllegalPose) {
            const dx = Math.sin(this.animClock * 24) * 7;
            const dy = Math.cos(this.animClock * 24) * 3;
            this.handsRightNode.setPosition(210 + dx, -12 + dy, 0);
        }

        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0 && this.toastLbl && this.toastNode) {
                this.toastLbl.string = '';
                this.toastNode.active = false;
            }
        }

        if (!this.started || !this.level || this.level.isFinished() || this.level.isPaused()) return;

        if (this.isHolding && this.activeProp) {
            const pct = this.level.addHoldProgress(this.activeProp.cfg.id, dt);
            if (this.activeProp.holdFill) {
                this.activeProp.holdFill.clear();
                this.activeProp.holdFill.fillColor = new Color(245, 158, 11, 255);
                this.activeProp.holdFill.roundRect(0, -5, this.activeProp.holdWidth * pct, 10, 4);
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
                this.drawRadarCard(new Color(220, 252, 231, 248));
                this.radarStatusLbl.string = '● 安全';
                this.radarStatusLbl.color = new Color(21, 128, 61, 255);
                this.radarTimerLbl.string = this.started ? '抓紧清理' : '点高危开局';
            } else if (st === TeacherState.YELLOW_WARN) {
                this.drawRadarCard(new Color(254, 243, 199, 248));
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

    private getZoneShortName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return '书包';
        if (zoneId === 'ZONE_TRASH') return '垃圾袋';
        return '桌洞';
    }

    private getZoneDisplayName(zoneId?: string): string {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return '🎒 左边书包';
        if (zoneId === 'ZONE_TRASH') return '🗑️ 右边垃圾袋';
        return '🗄️ 课桌桌洞';
    }

    private getZonePillBg(zoneId?: string): Color {
        if (zoneId === 'ZONE_BAG' || zoneId === 'ZONE_POUCH') return new Color(29, 78, 216, 232);
        if (zoneId === 'ZONE_TRASH') return new Color(71, 85, 105, 232);
        return new Color(120, 53, 15, 232);
    }

    private highlightTargetZone(zoneId?: string): void {
        this.clearTargetZoneHighlight();
        const zone = this.dropZones.get(zoneId ?? 'ZONE_DRAWER') ?? this.dropZones.get('ZONE_DRAWER');
        if (!zone) return;
        this.highlightedZone = zone;
        zone.setScale(1.1, 1.1, 1);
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
        onClick: () => void
    ): Node {
        const n = this.makeRectNode(name, w, h, bg);
        n.setPosition(x, y, 0);
        this.addLabel(n, 'BtnLbl', text, 22, fg, w - 16, h - 8);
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
        lbl.lineHeight = fontSize + 6;
        lbl.color = color;
        lbl.horizontalAlign = Label.HorizontalAlign.CENTER;
        lbl.verticalAlign = Label.VerticalAlign.CENTER;
        lbl.overflow = Label.Overflow.SHRINK;
        parent.addChild(n);
        return lbl;
    }
}
