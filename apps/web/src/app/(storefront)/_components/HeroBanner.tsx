'use client';
import { BannerCarousel } from '@/components/patterns/BannerCarousel';
import { banners } from '../shop/_components/AdsBanner';

export function HeroBanner() {
  return (
    <section className="md:py-10 py-4 animate-in fade-in duration-700 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <BannerCarousel banners={banners} />
      </div>
    </section>
  );
}
