import { _decorator, Component, EventTouch, Node, UITransform, Vec3 } from 'cc';
import { GestureType } from '../config/Types';
import type { MainSceneController } from './MainSceneController';

const { ccclass, property } = _decorator;

/**
 * 可挂载到任意 2D 道具节点上的统一手势组件（支持 Tap / Drag / Hold / Swipe）
 * 碰撞检测采用轻量 AABB 矩形判定，无需物理引擎，中低端安卓机 60fps 零压力。
 */
@ccclass('InteractablePropNode')
export class InteractablePropNode extends Component {
    @property
    itemId = 'L1_01';

    @property
    gesture: string = GestureType.TAP;

    @property(Node)
    dropZoneNode: Node | null = null;

    @property
    holdDuration = 1.8;

    private controller: MainSceneController | null = null;
    private originPos = new Vec3();
    private startTouchX = 0;
    private isHolding = false;
    private isDragging = false;

    public bindController(ctrl: MainSceneController): void {
        this.controller = ctrl;
    }

    protected onEnable(): void {
        this.originPos.set(this.node.position);
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    protected onDisable(): void {
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    protected update(dt: number): void {
        if (!this.isHolding || !this.controller) return;
        const pct = this.controller.addHoldProgress(this.itemId, dt);
        if (pct >= 1) {
            this.isHolding = false;
            this.node.active = false;
        }
    }

    private onTouchStart(event: EventTouch): void {
        if (!this.controller || !this.controller.canInteractWith(this.itemId)) return;
        this.controller.onPropActionState(this.itemId);

        if (this.gesture === GestureType.TAP) {
            this.controller.onPropCompleted(this.itemId);
            this.node.active = false;
            return;
        }
        if (this.gesture === GestureType.HOLD) {
            this.isHolding = true;
            return;
        }
        this.startTouchX = event.getUILocation().x;
        this.isDragging = true;
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.isDragging) return;
        const delta = event.getUIDelta();
        if (this.gesture === GestureType.SWIPE) {
            const dx = event.getUILocation().x - this.startTouchX;
            if (dx > 50) {
                this.isDragging = false;
                this.controller?.onPropCompleted(this.itemId);
            }
            return;
        }
        const pos = this.node.position;
        this.node.setPosition(pos.x + delta.x, pos.y + delta.y, pos.z);
    }

    private onTouchEnd(): void {
        if (this.isHolding) {
            this.isHolding = false;
            this.controller?.onPropActionState(null);
            return;
        }
        if (!this.isDragging) return;
        this.isDragging = false;
        this.controller?.onPropActionState(null);

        if (this.gesture === GestureType.DRAG && this.dropZoneNode) {
            const selfBox = this.node.getComponent(UITransform)?.getBoundingBoxToWorld();
            const zoneBox = this.dropZoneNode.getComponent(UITransform)?.getBoundingBoxToWorld();
            if (selfBox && zoneBox && selfBox.intersects(zoneBox)) {
                this.controller?.onPropCompleted(this.itemId);
                this.node.active = false;
                return;
            }
        }
        // 未进入吸附区或红警松手 -> 自动弹回原位
        this.node.setPosition(this.originPos);
    }
}
