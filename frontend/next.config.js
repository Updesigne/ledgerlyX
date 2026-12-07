/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
    NEXT_PUBLIC_CORE_CONTRACT: process.env.NEXT_PUBLIC_CORE_CONTRACT ?? '0x0000000000000000000000000000000000000000',
    NEXT_PUBLIC_TOKEN_CONTRACT: process.env.NEXT_PUBLIC_TOKEN_CONTRACT ?? '0x0000000000000000000000000000000000000000',
    NEXT_PUBLIC_NETWORK: process.env.NEXT_PUBLIC_NETWORK ?? 'X Layer Testnet',
    NEXT_PUBLIC_OPERATOR_KEY: process.env.NEXT_PUBLIC_OPERATOR_KEY ?? 'dev-operator-key',
  },
};
module.exports = nextConfig;
