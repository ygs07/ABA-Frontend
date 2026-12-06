const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') ||
  'https://naijahands.com';

export const brand = {
  name: 'Naijahands',
  shortName: 'Naijahands',
  legalName: 'Naijahands Ltd.',
  tagline: 'Nigerian people. Nigerian business. Buy Naija.',
  description:
    'Rooted in Nigeria. Built for connection. Naijahands brings shoppers, local businesses and communities together through a digital marketplace, merchant storefronts and referral participation.',
  logo: {
    full: '/brand/logo-full.png',
    mark: '/brand/logo-mark.png',
    light: '/brand/logo-light.png',
    dark: '/brand/logo-dark.png',
  },
  favicon: '/icon.png',
  siteUrl,
  domain: siteUrl.replace(/^https?:\/\//, ''),
  supportEmail: 'support@naijahands.com',
  socialLinks: {
    facebook: 'https://facebook.com/naijahands',
    twitter: 'https://twitter.com/naijahands',
    instagram: 'https://instagram.com/naijahands',
  },
  colors: {
    green: '#008C00',
    yellow: '#FFE600',
    orange: '#FF5C00',
    ink: '#1C1C1C',
    cream: '#FAF9F5',
  },
  rewardsName: 'Reward Points',
  referralCodePrefix: 'BNG-',
  receiptFooter: 'Powered by Naijahands',
  emailSenderName: 'Naijahands',
  metaTitleTemplate: '%s | Naijahands',
};
