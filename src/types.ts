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

// 约束使用 Record<keyof Events, unknown> 而不是 Record<EventType, unknown>，这样普通的 interface 也能作为事件表
export interface Emitter<Events extends Record<keyof Events, unknown>> {
  version: string
  release_time: string
  debug: boolean

  on: (<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>) => this) & ((type: '*', handler: WildcardHandler<Events>) => this)

  off: (<Key extends keyof Events>(
    type: Key,
    handler?: Handler<Events[Key]>
  ) => this) & ((type: '*', handler?: WildcardHandler<Events>) => this)

  emit: (<Key extends keyof Events>(type: Key, event: Events[Key]) => this) & (<Key extends keyof Events>(
    type: undefined extends Events[Key] ? Key : never
  ) => this)

  once: (<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>) => this) & ((type: '*', handler: WildcardHandler<Events>) => this)

  subscribe: (<Key extends keyof Events>(type: Key, handler: Handler<Events[Key]>) => this) & ((type: '*', handler: WildcardHandler<Events>) => this)

  destroy: () => void

  dispatch: (<Key extends keyof Events>(type: Key, event: Events[Key]) => this) & (<Key extends keyof Events>(
    type: undefined extends Events[Key] ? Key : never
  ) => this)
}
