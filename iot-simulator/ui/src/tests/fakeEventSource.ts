type Listener = (event: { data: string }) => void

/** `EventSource` de teste: o teste decide o que chega e quando cai. */
export class FakeEventSource {
    static instances: FakeEventSource[] = []
    listeners: Record<string, Listener[]> = {}
    onerror: (() => void) | null = null
    closed = false

    constructor(public url: string) {
        FakeEventSource.instances.push(this)
    }

    addEventListener(type: string, listener: Listener): void {
        ;(this.listeners[type] ??= []).push(listener)
    }

    close(): void {
        this.closed = true
    }

    emit(type: string, data: unknown): void {
        for (const listener of this.listeners[type] ?? []) {
            listener({ data: JSON.stringify(data) })
        }
    }

    triggerError(): void {
        this.onerror?.()
    }
}
