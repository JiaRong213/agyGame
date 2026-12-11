type Listener<T = unknown> = (payload: T) => void;

export class EventBus {
    private static listeners = new Map<string, Set<Listener>>();

    static on<T = unknown>(event: string, fn: Listener<T>): () => void {
        let set = this.listeners.get(event);
        if (!set) {
            set = new Set();
            this.listeners.set(event, set);
        }
        set.add(fn as Listener);
        return () => this.off(event, fn);
    }

    static off<T = unknown>(event: string, fn: Listener<T>): void {
        this.listeners.get(event)?.delete(fn as Listener);
    }

    static emit<T = unknown>(event: string, payload?: T): void {
        const set = this.listeners.get(event);
        if (!set) return;
        set.forEach((fn) => fn(payload));
    }

    static clear(): void {
        this.listeners.clear();
    }
}
