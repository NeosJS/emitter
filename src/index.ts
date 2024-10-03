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
export type EventHandlerMap<Events extends Record<EventType, unknown>> = Map<
	keyof Events | '*',
	EventHandlerList<Events[keyof Events]> | WildCardEventHandlerList<Events>
>
export type GenericEventHandler = | Handler<any> | WildcardHandler<any>

export default class NeosEmitter<Events extends Record<EventType, unknown>> {
  private static broadcastChannel: BroadcastChannel // 广播通道
  private static all: EventHandlerMap<any> | undefined = new Map() // 事件监听
  private static broadcast: boolean = false // 是否开启广播通道

  constructor(options?: { broadcastChannel: boolean, channelName?: string }) {
    NeosEmitter.broadcast = options?.broadcastChannel || false // 是否开启广播通道
    const channelName = options?.channelName || '@neosjs-sync-emitterevent' // 广播通道名称
    if (NeosEmitter.broadcast) {
      NeosEmitter.broadcastChannel = new BroadcastChannel(`${channelName}`)
      NeosEmitter.broadcastChannel.onmessage = (msg: any) => {
        const { type, payload } = msg.data
        NeosEmitter.dispatch(type, payload)
      }
      NeosEmitter.broadcastChannel.onmessageerror = (err: any) => {
        throw new Error(`BroadcastChannel Error: ${err}`)
      }
    }
  }

  public static _emit(type: any, evt?: any): void {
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
   * 私有派发消息事件
   * @param type
   * @param evt
   */
  public static dispatch(type: string, evt?: any): void {
    NeosEmitter._emit(type, evt)
  }

  /**
   * 订阅/监听事件
   *
   * @param type
   * @param handler
   */
  on<Key extends keyof Events>(type: Key, handler: GenericEventHandler): void {
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.all!.get(type)
    if (handlers) {
      handlers.push(handler)
    } else {
      NeosEmitter.all!.set(type, [handler] as EventHandlerList<Events[keyof Events]>)
    }
  }

  subscribe<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>): void {
    this.on(type, handler)
  }

  /**
   * 发布事件
   *
   * @param type
   * @param evt
   */
  emit<Key extends keyof Events>(type: Key, evt?: Events[Key]): void {
    NeosEmitter._emit(type, evt)
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.postMessage({ type, payload: evt })
  }

  dispatch<Key extends keyof Events>(type: Key, evt?: Events[Key]): void {
    this.emit(type, evt)
  }

  /**
   * 关闭事件监听
   *
   * @param type
   * @param handler
   */
  off<Key extends keyof Events>(type: Key, handler?: GenericEventHandler): void {
    const handlers: Array<GenericEventHandler> | undefined = NeosEmitter.all!.get(type)
    if (handlers) {
      if (handler) {
        handlers.splice(handlers.indexOf(handler) >>> 0, 1)
      } else {
        NeosEmitter.all!.set(type, [])
      }
    }
  }

  /**
   * 清空所有事件监听
   */
  clear(): void {
    NeosEmitter.all!.clear()
  }

  /**
   * 关闭广播通道
   */
  close(): void {
    NeosEmitter.broadcast && NeosEmitter.broadcastChannel.close()
  }

  /**
   * 销毁事件监听
   */
  destroy(): void {
    this.clear()
    this.close()
  }
}
