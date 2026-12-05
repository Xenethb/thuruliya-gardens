import type { Metadata } from 'next';
import { getAdminDb } from '@/lib/firebase-admin';
import { ogImage } from '@/lib/cloudinary';
import ProductDetailClient from './ProductDetailClient';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://thuruliya-gardens.netlify.app';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;

    try {
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return {};

        const snap = await getAdminDb().collection('products').doc(id).get();
        const p = snap.data();
        if (!snap.exists || !p || p.status !== 'active') return {};

        const title = `${p.name} | Thuruliya Gardens`;
        const price = Number(p.price);
        const intro = String(p.description || 'Premium nursery-grown plants from Thuruliya Gardens, Sri Lanka.')
            .replace(/\s+/g, ' ')
            .trim();
        const description = `${Number.isFinite(price) ? `Rs. ${price.toLocaleString('en-US')} · ` : ''}${intro}`.slice(0, 200);
        const image = p.image ? ogImage(String(p.image)) : undefined;
        const url = `${SITE_URL}/products/${id}`;

        return {
            title,
            description,
            alternates: { canonical: url },
            openGraph: {
                title,
                description,
                url,
                siteName: 'Thuruliya Gardens',
                type: 'website',
                ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: String(p.name) }] } : {}),
            },
            twitter: {
                card: 'summary_large_image',
                title,
                description,
                ...(image ? { images: [image] } : {}),
            },
        };
    } catch (error) {
        console.error('generateMetadata failed:', error);
        return {};
    }
}

export default async function ProductPage({ params }: Props) {
    const { id } = await params;
    return <ProductDetailClient productId={id} />;
}