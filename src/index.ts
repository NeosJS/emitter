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

export default class NeosEmitter<Events extends Record<EventType, unknown>> {
  private static broadcast: boolean = false // 是否开启广播通道
  private static broadcastChannel: BroadcastChannel // 广播通道
  private static allEvents: EventHandlerMap<any> | undefined = new Map() // 事件监听
  public version: string = '__VERSION__'
  public release_time: string = '__RELEASE_TIME__'
  public debug: boolean = false
  constructor(options?: EmitterOptions) {
    NeosEmitter.broadcast = (options?.broadcast ?? false) && NeosEmitter.isSupported() // 是否开启广播通道
    const channelName = options?.channelName ?? '@neosjs-broadcast-emitterevent' // 广播通道名称
    NeosEmitter.broadcast && NeosEmitter.onBroadcastMessage(channelName)
    this.debug = options?.debug ?? false
    return this
  }

  private static isSupported(): boolean {
    return window && 'BroadcastChannel' in window
  }

  private static trigger<Events extends Record<EventType, unknown>>(type: keyof Events, data?: Events[keyof Events]): void {
    let handlers = NeosEmitter.allEvents!.get(type)
    if (handlers) {
      ;(handlers as any).slice().forEach((handler: any) => handler(data as any))
    }

    handlers = NeosEmitter.allEvents!.get('*')
    if (handlers) {
      ;(handlers as any).slice().forEach((handler: any) => handler(type, data as any))
    }
  }

  private static onBroadcastMessage(channelName: string): void {
    NeosEmitter.broadcastChannel = new BroadcastChannel(`${channelName}`)
    NeosEmitter.broadcastChannel.onmessage = (msg: any) => {
      const { type, data } = msg?.data
      NeosEmitter.trigger(type, data)
    }
    NeosEmitter.broadcastChannel.onmessageerror = (err: any) => {
      throw new Error(`BroadcastChannel Error: ${err}`)
    }
  }

  private static logger(type: string, eventName: string | symbol, data?: any): void {
    if (typeof data === 'object') data = JSON.stringify(data)
    if (typeof eventName === 'symbol') eventName = eventName.toString()
    const eventData = data ? `Data: ${data}` : ''
    console.log(
      `%c NeosEmitter:${type} %c EventName: ${eventName} ${eventData ? `, EventData: ${data}` : ''}`,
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
    const wrapped = (data: Events[Key]): any => {
      handler(data)
      return this.off(type, wrapped)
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
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.postMessage({ type, data })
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
    if (handlers) {
      if (handler) {
        handlers.splice(handlers.indexOf(handler) >>> 0, 1)
      } else {
        NeosEmitter.allEvents!.set(type, [])
      }
    }
    return this
  }

  /**
   * 销毁事件监听
   */
  public destroy(): void {
    NeosEmitter.allEvents!.clear()
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.close()
  }
}

export { NeosEmitter }
