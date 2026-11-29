import fs from 'node:fs/promises'
import type { BuildConfig } from 'unbuild'
import { defineBuildConfig } from 'unbuild'
import { name, version } from './package.json'

function formatDate(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const h = String(date.getHours()).padStart(2, '0')
  const mi = String(date.getMinutes()).padStart(2, '0')
  const s = String(date.getSeconds()).padStart(2, '0')
  return `${y}-${m}-${d} ${h}:${mi}:${s}`
}

const BANNER = `/*! 
* ${name}
* Version: ${version}
* Copyright (c) 2021-PRESENT NeosJS
* ReleaseTime: ${formatDate()}
*/`

export default defineBuildConfig(<BuildConfig>{
  name, // 项目名称
  entries: [
    'src/index'
  ],
  declaration: true,
  clean: true,
  rollup: {
    emitCJS: false,
    inlineDependencies: true, // 内联依赖
    output: {
      banner: BANNER,
      exports: 'named'
    },
    esbuild: { // esbuild 配置
      target: 'esnext', // 目标环境
      minify: true, // 是否压缩
      treeShaking: true, // 是否启用 Tree Shaking
      charset: 'utf8' // 字符集
    }
  },
  replace: { // 替换配置
    __VERSION__: version,
    __RELEASE_TIME__: String(formatDate())
  },
  hooks: { // 钩子函数
    'rollup:done': async () => {
      await fs.rm(new URL('./dist/index.d.mts', import.meta.url), { force: true })
    }
  }
})
