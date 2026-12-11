import { _decorator, Component, Node, UIOpacity, Vec3 } from 'cc';

const { ccclass, property } = _decorator;

/**
 * 底部第一人称双手装乖控制器：
 * - 松手态：双手迅速弹回并伴随“疯狂写字/敲键盘”微幅抖动；
 * - 违禁操作态：双手下沉半透明，腾出桌面视野。
 */
@ccclass('HandsPoseController')
export class HandsPoseController extends Component {
    @property(Node)
    handsNode: Node | null = null;

    @property(UIOpacity)
    handsOpacity: UIOpacity | null = null;

    private basePos = new Vec3();
    private initialized = false;
    private isIllegal = false;
    private clock = 0;

    public initBasePosition(node: Node): void {
        this.handsNode = node;
        this.basePos.set(node.position);
        this.initialized = true;
    }

    protected onLoad(): void {
        if (this.handsNode && !this.initialized) {
            this.basePos.set(this.handsNode.position);
            this.initialized = true;
        }
    }

    public setIllegalAction(illegal: boolean): void {
        this.isIllegal = illegal;
        if (this.handsOpacity) {
            this.handsOpacity.opacity = illegal ? 90 : 255;
        }
        if (this.handsNode && this.initialized && illegal) {
            this.handsNode.setPosition(this.basePos.x, this.basePos.y - 26, this.basePos.z);
        }
    }

    protected update(dt: number): void {
        if (!this.handsNode || !this.initialized || this.isIllegal) return;
        this.clock += dt;
        const dx = Math.sin(this.clock * 22) * 4;
        const dy = Math.cos(this.clock * 22) * 2;
        this.handsNode.setPosition(this.basePos.x + dx, this.basePos.y + dy, this.basePos.z);
    }
}
