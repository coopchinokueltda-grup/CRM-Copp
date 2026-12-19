/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  outputFileTracingIncludes: {
    '/api/reportes/complementario': ['./src/assets/Informes-complementariosCooperativas.xlsm'],
  },
}

export default nextConfig
