import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
      // Hindari error minifikasi SWC pada ort.bundle.min.mjs di Next.js 14
      config.resolve.alias = {
        ...config.resolve.alias,
        'onnxruntime-web$': path.resolve(
          __dirname,
          'node_modules/onnxruntime-web/dist/ort.min.js'
        ),
      };
    }
    config.externals = config.externals || [];
    if (isServer) {
      config.externals.push('@vladmandic/human', 'onnxruntime-web');
    }
    return config;
  },
};

export default nextConfig;
