import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/pro', '/prywatnosc'].map((path) => ({
    url: new URL(path, 'https://www.e8jasne.pl').href,
  }));
}
