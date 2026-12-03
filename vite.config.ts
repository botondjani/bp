import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Egyetlen önálló index.html-t épít (dist/), ami böngészőben megnyitható.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
