import type { Emitter, EmitterOptions, EventType, Handler, WildcardHandler } from './types'

export type {
  Emitter,
  EmitterOptions,
  EventHandlerList,
  EventHandlerMap,
  EventType,
  GenericEventHandler,
  Handler,
  WildCardEventHandlerList,
  WildcardHandler
} from './types'

const DEFAULT_CHANNEL_NAME = '@neosjs-broadcast-emitterevent' // 默认广播通道名称

/** 内部使用的处理器类型，普通处理器和通配符处理器都兼容 */
type AnyEventHandler = (...args: any[]) => void

export default class NeosEmitter<
  Events extends Record<keyof Events, unknown> = Record<EventType, any>
> implements Emitter<Events> {
  private static broadcast: boolean = false // 是否开启广播通道
  private static broadcastChannel: BroadcastChannel | undefined // 广播通道
  private static allEvents: Map<EventType, AnyEventHandler[]> = new Map() // 事件监听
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

  /**
   * 触发事件
   *
   * @param type
   * @param data
   */
  private static trigger(type: EventType, data?: unknown): void {
    let handlers = NeosEmitter.allEvents.get(type)
    if (handlers?.length === 1) {
      handlers[0](data)
    } else if (handlers?.length) {
      // 复制一份，避免处理器内部增删监听影响本次派发
      for (const handler of handlers.slice()) handler(data)
    }

    handlers = NeosEmitter.allEvents.get('*')
    if (handlers?.length) {
      for (const handler of handlers.slice()) handler(type, data)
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
  public on<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): this
  public on(type: '*', handler: WildcardHandler<Events>): this
  public on(type: EventType, handler: AnyEventHandler): this {
    return this.addListener(type, handler)
  }

  /**
   * 监听一次事件
   *
   * @param type
   * @param handler
   */
  public once<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): this
  public once(type: '*', handler: WildcardHandler<Events>): this
  public once(type: EventType, handler: AnyEventHandler): this {
    const wrapped: AnyEventHandler = (...args) => {
      // 先移除再执行，保证处理器内部再次触发同一事件时不会被重复调用
      this.removeListener(type, wrapped)
      handler(...args)
    }
    return this.addListener(type, wrapped)
  }

  public subscribe<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): this
  public subscribe(type: '*', handler: WildcardHandler<Events>): this
  public subscribe(type: EventType, handler: AnyEventHandler): this {
    return this.addListener(type, handler)
  }

  /**
   * 发布事件
   *
   * @param type
   * @param data
   */
  public emit<Key extends keyof Events>(type: Key, event: Events[Key]): this
  public emit<Key extends keyof Events>(type: undefined extends Events[Key] ? Key : never): this
  public emit(type: EventType, data?: unknown): this {
    return this.publish(type, data)
  }

  public dispatch<Key extends keyof Events>(type: Key, event: Events[Key]): this
  public dispatch<Key extends keyof Events>(type: undefined extends Events[Key] ? Key : never): this
  public dispatch(type: EventType, data?: unknown): this {
    return this.publish(type, data)
  }

  private publish(type: EventType, data?: unknown): this {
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

  /**
   * 关闭事件监听
   *
   * @param type
   * @param handler
   */
  public off<Key extends keyof Events>(type: Key, handler?: Handler<Events[Key]>): this
  public off(type: '*', handler?: WildcardHandler<Events>): this
  public off(type: EventType, handler?: AnyEventHandler): this {
    return this.removeListener(type, handler)
  }

  private addListener(type: EventType, handler: AnyEventHandler): this {
    if (typeof type !== 'string' && typeof type !== 'symbol') {
      throw new TypeError('Event type must be a string or symbol')
    }
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function')
    }
    const handlers = NeosEmitter.allEvents.get(type)
    if (handlers) {
      handlers.push(handler)
    } else {
      NeosEmitter.allEvents.set(type, [handler])
    }
    if (this.debug) NeosEmitter.logger('Subscribe', type)
    return this
  }

  private removeListener(type: EventType, handler?: AnyEventHandler): this {
    const handlers = NeosEmitter.allEvents.get(type)
    if (!handlers) return this
    if (!handler) {
      NeosEmitter.allEvents.delete(type)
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
    NeosEmitter.allEvents.clear()
    NeosEmitter.broadcastChannel?.close()
    NeosEmitter.broadcastChannel = undefined
    NeosEmitter.broadcast = false
  }
}

export { NeosEmitter }
