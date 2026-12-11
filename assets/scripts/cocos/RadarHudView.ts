import { _decorator, Color, Component, Label, Sprite, UIOpacity } from 'cc';
import { PatrolPath, TeacherState } from '../config/Types';

const { ccclass, property } = _decorator;

/**
 * 右上角双模预警仪（支持色盲形状+文字提示 + 静音视觉红框脉冲）
 */
@ccclass('RadarHudView')
export class RadarHudView extends Component {
    @property(Label)
    statusLabel: Label | null = null;

    @property(Label)
    countdownLabel: Label | null = null;

    @property(Sprite)
    badgeSprite: Sprite | null = null;

    @property(UIOpacity)
    dangerVignetteOpacity: UIOpacity | null = null;

    private pulseClock = 0;

    public sync(state: TeacherState, path: PatrolPath, remaining: number, dt: number): void {
        this.pulseClock += dt;
        const pathLabel = path === 'FRONT_AISLE' ? '过道脚步' : '后门反光';

        if (this.statusLabel) {
            const map: Record<TeacherState, string> = {
                [TeacherState.SAFE_IDLE]: '● 安全',
                [TeacherState.YELLOW_WARN]: `▲ ${pathLabel}`,
                [TeacherState.RED_ALERT]: '! 快松手!',
                [TeacherState.INSPECTING]: '👁 巡视中',
                [TeacherState.FAKE_LEAVE]: '⚡ 回马枪!',
                [TeacherState.CAUGHT]: '😱 当场抓包',
            };
            this.statusLabel.string = map[state];
        }

        if (this.countdownLabel) {
            this.countdownLabel.string =
                state === TeacherState.RED_ALERT
                    ? `${remaining.toFixed(1)}s 停手`
                    : state === TeacherState.INSPECTING
                        ? '别动装乖'
                        : '抓紧清理';
        }

        if (this.badgeSprite) {
            this.badgeSprite.color =
                state === TeacherState.SAFE_IDLE
                    ? new Color(34, 197, 94)
                    : state === TeacherState.YELLOW_WARN
                        ? new Color(245, 158, 11)
                        : new Color(239, 68, 68);
        }

        if (this.dangerVignetteOpacity) {
            if (state === TeacherState.RED_ALERT) {
                this.dangerVignetteOpacity.opacity = Math.round(130 + Math.sin(this.pulseClock * 12) * 55);
            } else if (state === TeacherState.INSPECTING) {
                this.dangerVignetteOpacity.opacity = 210;
            } else {
                this.dangerVignetteOpacity.opacity = 0;
            }
        }
    }
}
