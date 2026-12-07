import type { MetadataRoute } from 'next';
import { brand } from '@/config/brand';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/shop',
          '/merchants',
          '/products/',
          '/c/',
          '/community',
          '/about',
          '/contact',
          '/faq',
          '/privacy',
          '/terms',
        ],
        disallow: [
          '/erp/',
          '/pos/',
          '/portal/',
          '/api/',
          '/auth/',
          '/checkout/',
          '/cart',
          '/dev/',
        ],
      },
    ],
    sitemap: `${brand.siteUrl}/sitemap.xml`,
  };
}
