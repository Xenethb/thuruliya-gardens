'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2 } from 'lucide-react';
import { ProductCard, Product } from '@/app/components/ProductCard';

import { db } from '@/lib/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';

interface ShopProduct extends Product {
    stock: number;
    createdAt?: string;
}

type SortKey = 'newest' | 'price-asc' | 'price-desc';
const PAGE_SIZE = 12;

export default function ProductsPage() {
    const router = useRouter();

    const [products, setProducts] = useState<ShopProduct[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All');
    const [sort, setSort] = useState<SortKey>('newest');
    const [visible, setVisible] = useState(PAGE_SIZE);

    useEffect(() => {
        async function load() {
            try {
                const snap = await getDocs(
                    query(collection(db, 'products'), where('status', '==', 'active'))
                );
                setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ShopProduct)));
            } catch (error) {
                console.error('Failed to load products', error);
                setLoadError(true);
            } finally {
                setIsLoading(false);
            }
        }
        load();
    }, []);

    useEffect(() => {
        setVisible(PAGE_SIZE);
    }, [search, category, sort]);

    const categories = useMemo(
        () => ['All', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))],
        [products]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = products.filter(
            (p) =>
                (category === 'All' || p.category === category) &&
                (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
        );

        return [...list].sort((a, b) => {
            // In-stock items always come first
            const stockDiff = Number(b.stock > 0) - Number(a.stock > 0);
            if (stockDiff !== 0) return stockDiff;

            if (sort === 'price-asc') return a.price - b.price;
            if (sort === 'price-desc') return b.price - a.price;
            return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
        });
    }, [products, search, category, sort]);

    // The card's quick "Add" button goes straight to checkout for in-stock items
    const handleQuickBuy = (p: Product) => {
        const full = products.find((x) => x.id === p.id);
        if (!full || full.stock <= 0) {
            router.push(`/products/${p.id}`);
        } else {
            router.push(`/checkout?product=${p.id}&qty=1`);
        }
    };

    return (
        <div className="min-h-screen bg-[#FAF9F6]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
                <div className="mb-8">
                    <h1 className="font-serif text-3xl sm:text-4xl text-[#2C3E2B] mb-2">
                        Plants &amp; Garden Supplies
                    </h1>
                    <p className="text-stone-500 text-sm">
                        Browse our full collection of nursery-grown plants and garden essentials.
                    </p>
                </div>

                {/* Search + sort */}
                <div className="flex flex-col sm:flex-row gap-3 mb-5">
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search plants..."
                            className="w-full pl-11 pr-4 py-3 bg-white border border-stone-200 rounded-full text-sm text-stone-900 outline-none focus:border-[#2C3E2B]"
                        />
                    </div>
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as SortKey)}
                        className="px-5 py-3 bg-white border border-stone-200 rounded-full text-sm font-semibold text-stone-700 outline-none cursor-pointer focus:border-[#2C3E2B]"
                    >
                        <option value="newest">Newest first</option>
                        <option value="price-asc">Price: low to high</option>
                        <option value="price-desc">Price: high to low</option>
                    </select>
                </div>

                {/* Category pills */}
                <div className="flex flex-wrap gap-2 mb-8">
                    {categories.map((c) => (
                        <button
                            key={c}
                            onClick={() => setCategory(c)}
                            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border transition-colors ${
                                category === c
                                    ? 'bg-[#2C3E2B] text-white border-[#2C3E2B]'
                                    : 'bg-white text-stone-600 border-stone-200 hover:border-[#2C3E2B]'
                            }`}
                        >
                            {c}
                        </button>
                    ))}
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-24">
                        <Loader2 className="w-8 h-8 animate-spin text-[#2C3E2B]" />
                    </div>
                ) : loadError ? (
                    <div className="text-center py-24 text-stone-500">
                        Something went wrong loading our products. Please refresh the page.
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-24 border-2 border-dashed border-stone-200 rounded-2xl bg-stone-50">
                        <p className="text-stone-500 font-medium">No products matched your search.</p>
                    </div>
                ) : (
                    <>
                        <p className="text-stone-400 text-xs font-bold uppercase tracking-wider mb-4">
                            {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
                        </p>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                            {filtered.slice(0, visible).map((p) => (
                                <ProductCard
                                    key={p.id}
                                    product={{ ...p, badge: p.stock <= 0 ? 'Out of Stock' : p.badge }}
                                    onAddToCart={handleQuickBuy}
                                />
                            ))}
                        </div>

                        {visible < filtered.length && (
                            <div className="flex justify-center mt-10">
                                <button
                                    onClick={() => setVisible((v) => v + PAGE_SIZE)}
                                    className="px-8 py-3 bg-white border border-stone-200 rounded-full text-xs font-bold uppercase tracking-wider text-[#2C3E2B] hover:border-[#2C3E2B] transition-colors"
                                >
                                    Show more
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}