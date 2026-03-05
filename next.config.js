/** @type {import('next').NextConfig} */
const nextConfig = {
  // Custom server.js handles Socket.io, so we use standalone output for easier deployment
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'bcryptjs'],
  },
}

module.exports = nextConfig
