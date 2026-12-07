import { resolve } from 'node:path'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'

const root = process.cwd()
const source = resolve(root, 'package.json')
const target = resolve(root, 'dist/package.json')
const pkgInfo = JSON.parse(readFileSync(source, 'utf8'))

// 1. Remove fields that are not needed in the published package
delete pkgInfo.scripts
delete pkgInfo.devDependencies

// 2. Rewrite entry paths since the published package root will be dist/
pkgInfo.main = 'index.umd.js'
pkgInfo.module = 'index.es.js'
pkgInfo.types = 'index.d.ts'
pkgInfo.exports = {
  '.': {
    import: './index.es.js',
    require: './index.umd.js',
    types: './index.d.ts',
  },
}

// 3. Write the minimal package.json into dist/
writeFileSync(target, JSON.stringify(pkgInfo, null, 2))

// 4. Copy essential package metadata files for npm
copyFileSync(resolve(root, 'LICENSE'), resolve(root, 'dist/LICENSE'))
copyFileSync(
  resolve(root, 'skills/jsweb-ui/SKILL.md'),
  resolve(root, 'dist/SKILL.md'),
)
copyFileSync(resolve(root, 'README.md'), resolve(root, 'dist/README.md'))
copyFileSync(resolve(root, 'CHANGELOG.md'), resolve(root, 'dist/CHANGELOG.md'))

console.log('✅ Minimal package.json and metadata prepared in dist/')
