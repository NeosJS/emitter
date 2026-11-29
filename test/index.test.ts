import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { EmitterOptions } from '../src'
import NeosEmitter from '../src'

interface Events {
  hello: string
  count: number
  empty: undefined
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
const createEmitter = (options?: EmitterOptions) => new NeosEmitter(options)

describe('@neosjs/emitter', () => {
  // 事件表和广播通道都是静态的，用例之间共享，因此每个用例结束后统一重置
  const peers: BroadcastChannel[] = []
  const createPeer = (name: string) => {
    const peer = new BroadcastChannel(name)
    peers.push(peer)
    return peer
  }

  afterEach(() => {
    new NeosEmitter().destroy()
    peers.splice(0).forEach(peer => peer.close())
    vi.restoreAllMocks()
  })

  describe('on / emit', () => {
    it('calls handlers with the emitted data', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      emitter.on('hello', handler)
      emitter.emit('hello', 'world')
      expect(handler).toHaveBeenCalledOnce()
      expect(handler).toHaveBeenCalledWith('world')
    })

    it('supports multiple handlers and symbol event names', () => {
      const emitter = new NeosEmitter()
      const symbol = Symbol('hello')
      const first = vi.fn()
      const second = vi.fn()
      emitter.on(symbol, first).on(symbol, second)
      emitter.emit(symbol, 1)
      expect(first).toHaveBeenCalledWith(1)
      expect(second).toHaveBeenCalledWith(1)
    })

    it('calls wildcard handlers with the event name and data', () => {
      const emitter = new NeosEmitter<Events>()
      const wildcard = vi.fn()
      emitter.on('*', wildcard)
      emitter.emit('hello', 'world')
      emitter.emit('count', 1)
      expect(wildcard.mock.calls).toEqual([['hello', 'world'], ['count', 1]])
    })

    it('returns itself for chaining', () => {
      const emitter = new NeosEmitter<Events>()
      expectTypeOf(emitter.on('hello', () => {})).toEqualTypeOf<NeosEmitter<Events>>()
      expect(emitter.on('hello', () => {})).toBe(emitter)
      expect(emitter.once('hello', () => {})).toBe(emitter)
      expect(emitter.off('hello')).toBe(emitter)
      expect(emitter.emit('hello', 'world')).toBe(emitter)
    })

    it('throws on invalid event names or handlers', () => {
      const emitter = new NeosEmitter()
      expect(() => emitter.on(1 as never, () => {})).toThrow(TypeError)
      expect(() => emitter.on('hello', 1 as never)).toThrow(TypeError)
      expect(() => emitter.emit(1 as never)).toThrow(TypeError)
    })

    it('shares listeners between instances', () => {
      const handler = vi.fn()
      createEmitter().on('hello', handler)
      createEmitter().emit('hello', 'world')
      expect(handler).toHaveBeenCalledWith('world')
    })

    it('subscribe / dispatch are aliases of on / emit', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      expect(emitter.subscribe('hello', handler)).toBe(emitter)
      emitter.dispatch('hello', 'world')
      expect(handler).toHaveBeenCalledWith('world')
    })
  })

  describe('once', () => {
    it('calls the handler only once', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      emitter.once('hello', handler)
      emitter.emit('hello', 'first').emit('hello', 'second')
      expect(handler).toHaveBeenCalledOnce()
      expect(handler).toHaveBeenCalledWith('first')
    })

    it('is not called again when the handler emits the same event', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn(() => emitter.emit('hello', 'nested'))
      emitter.once('hello', handler)
      emitter.emit('hello', 'first')
      expect(handler).toHaveBeenCalledOnce()
    })

    it('forwards the event name and data to wildcard handlers', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      emitter.once('*', handler)
      emitter.emit('hello', 'world').emit('count', 1)
      expect(handler.mock.calls).toEqual([['hello', 'world']])
    })
  })

  describe('off', () => {
    it('removes a single handler', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      const other = vi.fn()
      emitter.on('hello', handler).on('hello', other).off('hello', handler)
      emitter.emit('hello', 'world')
      expect(handler).not.toHaveBeenCalled()
      expect(other).toHaveBeenCalledWith('world')
    })

    it('removes every handler of an event when no handler is given', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      emitter.on('hello', handler).on('hello', handler).off('hello')
      emitter.emit('hello', 'world')
      expect(handler).not.toHaveBeenCalled()
    })

    it('removes wildcard handlers', () => {
      const emitter = new NeosEmitter<Events>()
      const wildcard = vi.fn()
      emitter.on('*', wildcard)
      emitter.off('*', wildcard)
      emitter.emit('hello', 'world')
      expect(wildcard).not.toHaveBeenCalled()
    })

    it('ignores unknown events and handlers', () => {
      const emitter = new NeosEmitter()
      const handler = vi.fn()
      emitter.on('hello', handler)
      expect(() => emitter.off('unknown')).not.toThrow()
      emitter.off('hello', () => {})
      emitter.emit('hello', 'world')
      expect(handler).toHaveBeenCalledOnce()
    })

    it('keeps working after the last handler of an event is removed', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      emitter.on('hello', handler).off('hello', handler).on('hello', handler)
      emitter.emit('hello', 'world')
      expect(handler).toHaveBeenCalledOnce()
    })

    it('stops dispatching once the last handler of an event is removed', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      const wildcard = vi.fn()
      emitter.on('hello', handler).on('*', wildcard).off('hello', handler)
      emitter.emit('hello', 'world')
      expect(handler).not.toHaveBeenCalled()
      expect(wildcard).toHaveBeenCalledWith('hello', 'world')
    })
  })

  describe('handlers changed while dispatching', () => {
    it('do not affect the current dispatch', () => {
      const emitter = new NeosEmitter<Events>()
      const calls: string[] = []
      const second = vi.fn(() => calls.push('second'))
      const third = () => calls.push('third')
      emitter.on('hello', () => {
        calls.push('first')
        emitter.off('hello', second).on('hello', third)
      })
      emitter.on('hello', second)

      emitter.emit('hello', 'world')
      expect(calls).toEqual(['first', 'second'])

      emitter.emit('hello', 'world')
      expect(calls).toEqual(['first', 'second', 'first', 'third'])
    })
  })

  describe('destroy', () => {
    it('removes all listeners', () => {
      const emitter = new NeosEmitter<Events>()
      const handler = vi.fn()
      const wildcard = vi.fn()
      emitter.on('hello', handler).on('*', wildcard)
      emitter.destroy()
      emitter.emit('hello', 'world')
      expect(handler).not.toHaveBeenCalled()
      expect(wildcard).not.toHaveBeenCalled()
    })
  })

  describe('broadcast', () => {
    it('sends emitted events to other contexts', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-send' })
      const peer = createPeer('neosjs-emitter-test-send')
      const received: unknown[] = []
      peer.onmessage = event => received.push(event.data)

      emitter.emit('hello', 'world')
      await vi.waitFor(() => {
        expect(received).toEqual([{ type: 'hello', data: 'world' }])
      })
    })

    it('receives events sent from other contexts', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-receive' })
      const handler = vi.fn()
      emitter.on('hello', handler)

      createPeer('neosjs-emitter-test-receive').postMessage({ type: 'hello', data: 'world' })
      await vi.waitFor(() => {
        expect(handler).toHaveBeenCalledOnce()
      })
      expect(handler).toHaveBeenCalledWith('world')
    })

    it('delivers each message once when several instances enable broadcast', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-shared' })
      createEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-shared' })
      createEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-shared' })
      const handler = vi.fn()
      emitter.on('hello', handler)

      createPeer('neosjs-emitter-test-shared').postMessage({ type: 'hello', data: 'world' })
      await vi.waitFor(() => {
        expect(handler).toHaveBeenCalledOnce()
      })
      await sleep(50)
      expect(handler).toHaveBeenCalledOnce()
    })

    it('closes the previous channel when the channel name changes', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-old' })
      const handler = vi.fn()
      emitter.on('hello', handler)
      createEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-new' })

      createPeer('neosjs-emitter-test-old').postMessage({ type: 'hello', data: 'world' })
      await sleep(50)
      expect(handler).not.toHaveBeenCalled()
    })

    it('closes the channel on destroy and reopens it for the next instance', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-destroy' })
      const handler = vi.fn()
      emitter.destroy()
      emitter.on('hello', handler)

      const peer = createPeer('neosjs-emitter-test-destroy')
      peer.postMessage({ type: 'hello', data: 'first' })
      await sleep(50)
      expect(handler).not.toHaveBeenCalled()

      createEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-destroy' })
      peer.postMessage({ type: 'hello', data: 'second' })
      await vi.waitFor(() => {
        expect(handler).toHaveBeenCalledOnce()
      })
      expect(handler).toHaveBeenCalledWith('second')
    })

    it('ignores malformed messages', async () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-malformed' })
      const handler = vi.fn()
      const wildcard = vi.fn()
      emitter.on('hello', handler).on('*', wildcard)

      const peer = createPeer('neosjs-emitter-test-malformed')
      for (const message of [null, undefined, 'hello', 42, {}, { type: 1 }]) {
        peer.postMessage(message)
      }
      await sleep(50)
      expect(handler).not.toHaveBeenCalled()
      expect(wildcard).not.toHaveBeenCalled()
    })

    it('does not broadcast symbol event names', () => {
      const emitter = new NeosEmitter({ broadcast: true, channelName: 'neosjs-emitter-test-symbol' })
      const symbol = Symbol('hello')
      const handler = vi.fn()
      emitter.on(symbol, handler)
      expect(() => emitter.emit(symbol, 'world')).not.toThrow()
      expect(handler).toHaveBeenCalledWith('world')
    })
  })

  describe('debug', () => {
    it('logs subscriptions and dispatches', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {})
      const emitter = new NeosEmitter({ debug: true })

      emitter.on('hello', () => {})
      emitter.emit('hello', { name: 'neosjs' })

      expect(log).toHaveBeenCalledTimes(2)
      expect(log.mock.calls[0]?.[0]).toContain('Subscribe')
      expect(log.mock.calls[1]?.[0]).toContain('Dispatch')
      expect(log.mock.calls[1]?.[0]).toContain('{"name":"neosjs"}')
    })

    it('does not throw on data that cannot be serialized', () => {
      vi.spyOn(console, 'log').mockImplementation(() => {})
      const emitter = new NeosEmitter({ debug: true })
      const data: { self?: unknown } = {}
      data.self = data

      expect(() => emitter.emit('hello', data)).not.toThrow()
      expect(() => emitter.emit(Symbol('hello'), Symbol('data'))).not.toThrow()
    })
  })

  describe('types', () => {
    it('infers handler payloads from the events map', () => {
      const emitter = new NeosEmitter<Events>()

      emitter.on('hello', (data) => {
        expectTypeOf(data).toEqualTypeOf<string>()
      })
      emitter.once('count', (data) => {
        expectTypeOf(data).toEqualTypeOf<number>()
      })
      emitter.on('*', (type, data) => {
        expectTypeOf(type).toEqualTypeOf<keyof Events>()
        expectTypeOf(data).toEqualTypeOf<Events[keyof Events]>()
      })

      emitter.emit('hello', 'world')
      emitter.emit('empty')
      // @ts-expect-error events without `undefined` require data
      emitter.emit('hello')
      // @ts-expect-error data must match the event's payload type
      emitter.emit('hello', 1)
      // @ts-expect-error event names are checked
      emitter.emit('unknown')
      // @ts-expect-error handlers receive the event's payload type
      emitter.on('count', data => data.toUpperCase())
    })

    it('falls back to untyped events when no events map is given', () => {
      const emitter = new NeosEmitter()

      emitter.on('anything', (data) => {
        expectTypeOf(data).toEqualTypeOf<any>()
      })
      emitter.emit('anything', { value: 1 })
      expectTypeOf(emitter.version).toEqualTypeOf<string>()
    })
  })
})
