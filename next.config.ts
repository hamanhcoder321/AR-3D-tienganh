import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false, // Tránh double-mount camera / WebGL context của MindAR trong chế độ dev
  images: {
    unoptimized: true,
  },
  // Cho phép mở bản dev qua tunnel HTTPS (ngrok / cloudflared / localtunnel) từ điện thoại
  allowedDevOrigins: [
    '*.ngrok-free.app',
    '*.ngrok-free.dev',
    '*.ngrok.app',
    '*.ngrok.io',
    '*.trycloudflare.com',
    '*.loca.lt',
  ],
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;
