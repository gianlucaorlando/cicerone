import type { NextConfig } from "next";
import { resolve } from "node:path";

const nextConfig: NextConfig = {
  distDir: '.next-render',
  webpack(config, { webpack }) {
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(
      /^@\/lib\/runtime$/,
      resolve(process.cwd(), 'server/render-runtime.ts'),
    ));
    return config;
  },
};

export default nextConfig;
