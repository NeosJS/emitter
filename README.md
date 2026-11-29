<div align="center">

<img src="https://raw.githubusercontent.com/NeosJS/resources/main/rocket.png" width="120" height="120" alt="rocket">

# @neosjs/emitter

🚀 简易的事件订阅/发布器，可实现多窗口同步消息

![Npm Version][npm-version-image] ![Npm Month Downloads][npm-downloads-image-month] ![Node Version][node-current] ![License][license-image] ![Emitter][emitter]

</div>

## 安装

```bash
pnpm add @neosjs/emitter

npm install @neosjs/emitter

yarn add @neosjs/emitter
```

## 使用

### 基础使用

```ts
import NeosEmitter from '@neosjs/emitter'

const emitter = new NeosEmitter()

// 订阅
emitter.on('test', (data) => {
  // …
})

// 发布
emitter.emit('test', 'hello world')
```

> 事件监听在所有实例之间共享：在任何实例上订阅的事件，都可以被其它实例触发。

### 链式调用

除 `destroy()` 外，所有方法都会返回实例，支持链式调用：

```ts
emitter
  .on('test', (data) => {
    // …
  })
  .emit('test', 'hello world')
  .off('test')
```

### TypeScript

传入事件表后，监听器的数据类型会自动推断，发布时的事件名和数据类型也会被校验：

```ts
import NeosEmitter from '@neosjs/emitter'

interface Events {
  login: { name: string }
  logout: undefined
}

const emitter = new NeosEmitter<Events>()

emitter.on('login', (data) => {
  console.log(data.name) // data 的类型是 { name: string }
})

emitter.emit('login', { name: 'neosjs' })
emitter.emit('logout') // 数据类型为 undefined 的事件可以不传数据
```

不传事件表时，数据类型为 `any`。

### 通配符

事件名传 `'*'` 即可监听所有事件，监听器会收到事件名和数据：

```ts
emitter.on('*', (type, data) => {
  console.log(type, data)
})
```

### 多窗口同步

```ts
import { type EmitterOptions, NeosEmitter } from '@neosjs/emitter'

const emitter = new NeosEmitter({
  channelName: 'neosjs', // 通道名称(默认值：@neosjs-broadcast-emitterevent)
  broadcast: true, // 是否开启广播(多窗口同步消息)
  debug: true, // 是否开启调试(默认值：false)
} as EmitterOptions)

// 窗口B订阅、监听事件
emitter.on('test', (data) => {
  // …
})

// 窗口A发布事件
emitter.emit('test', 'hello world')
```

说明：

- 基于浏览器的 `BroadcastChannel`，在浏览器、Web Worker 和 Node.js 18+ 中可用；环境不支持时会自动关闭广播，只保留当前页面内的事件。
- 在 Node.js 中，开启广播的实例会让进程一直保持运行，不再使用时需要调用 `destroy()`。
- 发送方页面内的事件由 `emit` 直接触发，广播只负责同步到其它窗口。
- 数据会经过结构化克隆后再发送，函数、DOM 节点等无法克隆的数据不能跨窗口传递。
- symbol 类型的事件名不会广播。

## 参数

### `NeosEmitter(options: EmitterOptions)`

| 参数                  | 说明         | 类型             | 默认值                           |
| --------------------- | ------------ | ---------------- | -------------------------------- |
| `options`             | 配置项       | `EmitterOptions` | `{}`                             |
| `options.channelName` | 通道名称     | `string`         | `@neosjs-broadcast-emitterevent` |
| `options.broadcast`   | 是否开启广播 | `boolean`        | `false`                          |
| `options.debug`       | 是否开启调试 | `boolean`        | `false`                          |

## 属性

| 属性          | 说明                         | 类型      |
| ------------- | ---------------------------- | --------- |
| `version`     | 当前版本号                   | `string`  |
| `releaseTime` | 构建时间                     | `string`  |
| `debug`       | 是否开启调试，可在运行时修改 | `boolean` |

## 方法

### `on(event: string | symbol, listener: Function)`

订阅事件

| 参数       | 说明                         | 类型               |
| ---------- | ---------------------------- | ------------------ |
| `event`    | 事件名称，`'*'` 表示所有事件 | `string \| symbol` |
| `listener` | 事件监听器                   | `Function`         |

### `once(event: string | symbol, listener: Function)`

订阅一次事件，触发后自动移除

| 参数       | 说明       | 类型               |
| ---------- | ---------- | ------------------ |
| `event`    | 事件名称   | `string \| symbol` |
| `listener` | 事件监听器 | `Function`         |

### `subscribe(event: string | symbol, listener: Function)`

`on` 的别名

### `emit(event: string | symbol, data?: any)`

发布事件

| 参数    | 说明     | 类型               |
| ------- | -------- | ------------------ |
| `event` | 事件名称 | `string \| symbol` |
| `data`  | 事件数据 | `any`              |

### `dispatch(event: string | symbol, data?: any)`

`emit` 的别名

### `off(event: string | symbol, listener?: Function)`

取消订阅事件，不传 `listener` 时移除该事件的所有监听器

| 参数       | 说明       | 类型               |
| ---------- | ---------- | ------------------ |
| `event`    | 事件名称   | `string \| symbol` |
| `listener` | 事件监听器 | `Function`         |

### `destroy()`

移除所有事件监听（包括其它实例订阅的）并关闭广播通道

## License

[MIT](./LICENSE) License © 2021-PRESENT [NeosJS](https://docs.neosjs.com)

<!-- Badges -->

[npm-version-image]: https://img.shields.io/npm/v/@neosjs/emitter?style=flat&colorA=2d333b&colorB=1fa669
[npm-downloads-image-month]: https://img.shields.io/npm/dm/@neosjs/emitter?style=flat&colorA=2d333b&colorB=1fa669
[license-image]: https://img.shields.io/npm/l/@neosjs/emitter?style=flat&colorA=2d333b&colorB=1fa669
[emitter]: https://img.shields.io/badge/NeosJS-emitter-1fa669?style=flat&colorA=2d333b&colorB=1fa669
[node-current]: https://img.shields.io/node/v/@neosjs/emitter?style=flat&colorA=2d333b&colorB=1fa669
