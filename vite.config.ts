import {defineConfig} from 'vite'
export default defineConfig({base:'./',build:{target:'es2022',license:{fileName:'THIRD-PARTY-NOTICES.md'}},server:{proxy:{'/api':'http://127.0.0.1:8787'}}})
