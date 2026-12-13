import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import sharp from "sharp";
import { VitePWA } from "vite-plugin-pwa";

const iconSizes = [192, 512];

export default defineConfig({
  plugins: [
    react(),
    {
      name: "editor-icons",
      apply: "build",
      async generateBundle() {
        const icon = sharp("src/assets/icons.webp").extract({ left: 0, top: 0, width: 32, height: 32 });
        for (const size of iconSizes) {
          const source = await icon.clone().resize(size, size, { kernel: "nearest" }).png().toBuffer();
          this.emitFile({ type: "asset", fileName: `icon-${size}.png`, source });
        }
      },
    },
    VitePWA({
      injectRegister: null,
      registerType: "autoUpdate",
      manifest: {
        name: "宝可梦不可思议迷宫 时暗空探险队 存档编辑器",
        short_name: "探险队存档编辑器",
        lang: "zh-Hans",
        theme_color: "#1f6e7f",
        background_color: "#f4efe6",
        icons: iconSizes.map((size) => ({
          src: `icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,webp,png}"],
      },
    }),
  ],
  base: "./",
  build: {
    assetsInlineLimit: 0,
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "data", test: /\.txt\?raw$/ },
            { name: "antd", test: /node_modules\/(antd|@ant-design|@rc-component)\// },
          ],
        },
      },
    },
  },
});
