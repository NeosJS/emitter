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
}

export default class NeosEmitter<Events extends Record<EventType, unknown>> {
  private static broadcast: boolean = false // 是否开启广播通道
  private static broadcastChannel: BroadcastChannel // 广播通道
  private static all: EventHandlerMap<any> | undefined = new Map() // 事件监听
  public version: string = '__VERSION__'
  public release_time: string = '__RELEASE_TIME__'
  constructor(options?: EmitterOptions) {
    NeosEmitter.broadcast = options?.broadcast ?? false // 是否开启广播通道
    const channelName = options?.channelName ?? '@neosjs-broadcast-emitterevent' // 广播通道名称
    if (NeosEmitter.broadcast) {
      NeosEmitter.broadcastChannel = new BroadcastChannel(`${channelName}`)
      NeosEmitter.broadcastChannel.onmessage = (msg: any) => {
        const { type, data } = msg.data
        NeosEmitter.trigger(type, data)
      }
      NeosEmitter.broadcastChannel.onmessageerror = (err: any) => {
        throw new Error(`BroadcastChannel Error: ${err}`)
      }
    }
    return this
  }

  private static trigger(type: any, evt?: any): void {
    let handlers = NeosEmitter.all!.get(type)
    if (handlers) {
      ;(handlers as any).slice().forEach((handler: any) => handler(evt as any))
    }

    handlers = NeosEmitter.all!.get('*')
    if (handlers) {
      ;(handlers as any).slice().forEach((handler: any) => handler(type, evt as any))
    }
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
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.all!.get(type)
    if (handlers) {
      handlers.push(handler)
    } else {
      NeosEmitter.all!.set(type, [handler] as EventHandlerList<Events[keyof Events]>)
    }
    return this
  }

  /**
   * 监听一次事件
   *
   * @param type
   * @param handler
   */
  public once<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): any {
    const wrapped = (evt: Events[Key]): any => {
      handler(evt)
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
   * @param evt
   */
  public emit<Key extends keyof Events>(type: Key, evt?: Events[Key]): any {
    if (typeof type !== 'string' && typeof type !== 'symbol') {
      throw new TypeError('Event type must be a string or symbol')
    }

    NeosEmitter.trigger(type, evt)
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.postMessage({ type, data: evt })
    return this
  }

  public dispatch<Key extends keyof Events>(type: Key, evt?: Events[Key]): any {
    return this.emit(type, evt)
  }

  /**
   * 关闭事件监听
   *
   * @param type
   * @param handler
   */
  public off<Key extends keyof Events>(type: Key, handler?: GenericEventHandler): any {
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.all!.get(type)
    if (handlers) {
      if (handler) {
        handlers.splice(handlers.indexOf(handler) >>> 0, 1)
      } else {
        NeosEmitter.all!.set(type, [])
      }
    }
    return this
  }

  /**
   * 清空所有事件监听
   */
  private static clear(): void {
    NeosEmitter.all!.clear()
  }

  /**
   * 关闭广播通道
   */
  private static close(): void {
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.close()
  }

  /**
   * 销毁事件监听
   */
  public destroy(): void {
    NeosEmitter.clear()
    NeosEmitter.close()
  }
}
export { NeosEmitter }
