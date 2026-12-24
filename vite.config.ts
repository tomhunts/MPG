import {defineConfig} from 'vite'
export default defineConfig(({command})=>({
  publicDir:command==='build'?'.aim-public':'public'
}))
