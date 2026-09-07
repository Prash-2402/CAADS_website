/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns"],
  },
  images: {
    remotePatterns: [
      // Supabase Storage (event posters, avatars uploaded to your project)
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      // Google user profile photos (e.g. from OAuth)
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      // Google Drive file thumbnails
      {
        protocol: "https",
        hostname: "drive.google.com",
      },
    ],
  },
};

export default nextConfig;
