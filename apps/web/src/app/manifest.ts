import type { MetadataRoute } from 'next';
import { brand } from '@/config/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.shortName,
    description: brand.tagline,
    start_url: '/',
    display: 'standalone',
    background_color: brand.colors.cream,
    theme_color: brand.colors.green,
    icons: [
      {
        src: brand.logo.mark,
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
