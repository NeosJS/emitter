export type EventType = string | symbol
export type Handler<T = unknown> = (event: T) => void
export type WildcardHandler<T = Record<string, unknown>> = (
  type: keyof T,
  event: T[keyof T]
) => void
export type EventHandlerList<T = unknown> = Array<Handler<T>>
export type WildCardEventHandlerList<T = Record<string, unknown>> = Array<
  WildcardHandler<T>
>
export type EventHandlerMap<Events extends Record<EventType, unknown>> = Map<keyof Events | '*', EventHandlerList<Events[keyof Events]> | WildCardEventHandlerList<Events>>
export type GenericEventHandler = | Handler<any> | WildcardHandler<any>
export interface EmitterOptions {
  broadcast?: boolean
  channelName?: string
  debug?: boolean
}

const DEFAULT_CHANNEL_NAME = '@neosjs-broadcast-emitterevent' // 默认广播通道名称

export default class NeosEmitter<Events extends Record<EventType, unknown>> {
  private static broadcast: boolean = false // 是否开启广播通道
  private static broadcastChannel: BroadcastChannel | undefined // 广播通道
  private static allEvents: EventHandlerMap<any> | undefined = new Map() // 事件监听
  public version: string = '__VERSION__'
  public release_time: string = '__RELEASE_TIME__'
  public debug: boolean = false

  constructor(options?: EmitterOptions) {
    const broadcast = (options?.broadcast ?? false) && NeosEmitter.isSupported()
    if (broadcast) {
      const channelName = options?.channelName ?? DEFAULT_CHANNEL_NAME
      // 同名通道直接复用，避免重复创建导致跨窗口消息被多次触发
      if (NeosEmitter.broadcastChannel?.name !== channelName) {
        NeosEmitter.broadcastChannel?.close()
        NeosEmitter.onBroadcastMessage(channelName)
      }
    }
    NeosEmitter.broadcast = broadcast
    this.debug = options?.debug ?? false
  }

  private static isSupported(): boolean {
    return typeof BroadcastChannel !== 'undefined'
  }

  private static trigger<Events extends Record<EventType, unknown>>(type: keyof Events, data?: Events[keyof Events]): void {
    let handlers = NeosEmitter.allEvents!.get(type) as Array<GenericEventHandler> | undefined
    if (handlers?.length === 1) {
      ;(handlers[0] as Handler<any>)(data as any)
    } else if (handlers?.length) {
      // 复制一份，避免处理器内部增删监听影响本次派发
      for (const handler of handlers.slice()) (handler as Handler<any>)(data as any)
    }

    handlers = NeosEmitter.allEvents!.get('*') as Array<GenericEventHandler> | undefined
    if (handlers?.length) {
      for (const handler of handlers.slice()) (handler as WildcardHandler<any>)(type as any, data as any)
    }
  }

  private static onBroadcastMessage(channelName: string): void {
    const channel = new BroadcastChannel(channelName)
    channel.onmessage = (event: MessageEvent) => {
      const { type, data } = event.data ?? {}
      // 只处理合法的事件消息(symbol 无法跨窗口传递，因此事件类型只可能是 string)
      if (typeof type !== 'string') return
      NeosEmitter.trigger(type, data)
    }
    channel.onmessageerror = (err: MessageEvent) => {
      throw new Error(`BroadcastChannel Error: ${err}`)
    }
    NeosEmitter.broadcastChannel = channel
  }

  private static logger(type: string, eventName: EventType, data?: unknown): void {
    if (typeof data === 'object' && data !== null) {
      try {
        data = JSON.stringify(data)
      } catch {
        // 循环引用等无法序列化的数据，直接输出原值
      }
    }
    const eventData = data === undefined ? '' : `, EventData: ${String(data)}`
    console.log(
      `%c NeosEmitter:${type} %c EventName: ${String(eventName)}${eventData}`,
      `background:#228be6;border:1px solid #228be6; padding: 1px; border-radius: 2px 0 0 2px; color: #fff;`,
      `border:1px solid #228be6; padding: 1px; border-radius: 0 2px 2px 0; color: #228be6;`
    )
  }

  /**
   * 订阅/监听事件
   *
   * @param type
   * @param handler
   */
  public on<Key extends keyof Events>(type: Key, handler: GenericEventHandler): any {
    if (typeof type !== 'string' && typeof type !== 'symbol') {
      throw new TypeError('Event type must be a string or symbol')
    }
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function')
    }
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.allEvents!.get(type)
    if (handlers) {
      handlers.push(handler)
    } else {
      NeosEmitter.allEvents!.set(type, [handler] as EventHandlerList<Events[keyof Events]>)
    }
    if (this.debug) NeosEmitter.logger('Subscribe', type)
    return this
  }

  /**
   * 监听一次事件
   *
   * @param type
   * @param handler
   */
  public once<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): any {
    const wrapped = (...args: any[]): any => {
      // 先移除再执行，保证处理器内部再次触发同一事件时不会被重复调用
      this.off(type, wrapped)
      handler(...(args as [Events[Key]]))
    }
    return this.on(type, wrapped)
  }

  public subscribe<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): any {
    return this.on(type, handler)
  }

  /**
   * 发布事件
   *
   * @param type
   * @param data
   */
  public emit<Key extends keyof Events>(type: Key, data?: Events[Key]): any {
    if (typeof type !== 'string' && typeof type !== 'symbol') {
      throw new TypeError('Event type must be a string or symbol')
    }

    NeosEmitter.trigger(type, data)
    // symbol 无法被结构化克隆，不能跨窗口传递
    if (typeof type === 'string') {
      const channel = NeosEmitter.broadcast ? NeosEmitter.broadcastChannel : undefined
      channel?.postMessage({ type, data })
    }
    if (this.debug) NeosEmitter.logger('Dispatch', type, data)
    return this
  }

  public dispatch<Key extends keyof Events>(type: Key, data?: Events[Key]): any {
    return this.emit(type, data)
  }

  /**
   * 关闭事件监听
   *
   * @param type
   * @param handler
   */
  public off<Key extends keyof Events>(type: Key, handler?: GenericEventHandler): any {
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.allEvents!.get(type)
    if (!handlers) return this
    if (!handler) {
      NeosEmitter.allEvents!.delete(type)
      return this
    }
    const index = handlers.indexOf(handler)
    if (index === -1) return this
    // 列表清空后保留空数组：反复订阅/退订时不用反复增删 Map 的条目
    handlers.splice(index, 1)
    return this
  }

  /**
   * 销毁事件监听
   */
  public destroy(): void {
    NeosEmitter.allEvents!.clear()
    NeosEmitter.broadcastChannel?.close()
    NeosEmitter.broadcastChannel = undefined
    NeosEmitter.broadcast = false
  }
}

export { NeosEmitter }
