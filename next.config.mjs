/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pdf-parse"],
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
      // Public address served through the Cloudflare Tunnel.
      allowedOrigins: ["sales.erasight.net"],
    },
  },
};

export default nextConfig;
