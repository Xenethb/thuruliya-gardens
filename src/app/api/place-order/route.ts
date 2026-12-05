import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { sendOrderEmails, sendOrderTelegram, OrderRecord } from '@/lib/order-notifications';

export const runtime = 'nodejs';

// Set to false if your product stock numbers aren't accurate yet
const ENFORCE_STOCK = true;

class OrderError extends Error {
    constructor(message: string, public status = 400) {
        super(message);
    }
}

// Best-effort rate limit (per warm server instance): 5 orders / 10 min / IP
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
    recent.push(now);
    hits.set(ip, recent);
    return recent.length > 5;
}

const clean = (v: unknown, max: number, multiline = false) =>
    String(v ?? '')
        .replace(multiline ? /[\u0000-\u0009\u000B-\u001F]/g : /[\u0000-\u001F]/g, ' ')
        .trim()
        .slice(0, max);

export async function POST(req: Request) {
    try {
        const ip =
            req.headers.get('x-nf-client-connection-ip') ??
            req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
            'unknown';
        if (rateLimited(ip)) {
            return NextResponse.json({ success: false, error: 'Too many orders. Please try again later.' }, { status: 429 });
        }

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== 'object') throw new OrderError('Invalid request.');

        const { productId, quantity, customer: c, paymentMethod } = body;
        const qty = Number(quantity);

        if (
            typeof productId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(productId) ||
            !Number.isInteger(qty) || qty < 1 || qty > 100 ||
            !['cod', 'bank'].includes(paymentMethod) ||
            !c || typeof c !== 'object'
        ) {
            throw new OrderError('Invalid order details.');
        }

        const customer: Record<string, string> = {
            name: clean(c.name, 100),
            phone: clean(c.phone, 20),
                whatsapp: clean(c.whatsapp, 20) || clean(c.phone, 20),
            email: clean(c.email, 254),
            company: clean(c.company, 100),
            address: clean(c.address, 200),
            apartment: clean(c.apartment, 100),
            city: clean(c.city, 60),
            postalCode: clean(c.postalCode, 15),
            notes: clean(c.notes, 1000, true),
        };

        if (
            !customer.name || !customer.address || !customer.city || !customer.postalCode ||
            !/^[0-9+ ]{7,20}$/.test(customer.phone) ||
            !/^[0-9+ ]{7,20}$/.test(customer.whatsapp) ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)
        ) {
            throw new OrderError('Please check your contact and delivery details.');
        }

        const adminDb = getAdminDb();
        const productRef = adminDb.collection('products').doc(productId);
        const counterRef = adminDb.collection('settings').doc('orderCounter');

        const order = await adminDb.runTransaction(async (tx) => {
            const [pSnap, cSnap] = await Promise.all([tx.get(productRef), tx.get(counterRef)]);

            if (!pSnap.exists) throw new OrderError('This product is no longer available.', 404);
            const p = pSnap.data()!;
            if (p.status !== 'active') throw new OrderError('This product is no longer available.', 409);

            const price = Number(p.price);
            if (!Number.isFinite(price) || price <= 0) {
                throw new OrderError('This product cannot be ordered right now.', 409);
            }

            const stock = Number(p.stock ?? 0);
            if (ENFORCE_STOCK && stock < qty) {
                throw new OrderError(
                    stock > 0 ? `Only ${stock} left in stock.` : 'Sorry, this product is out of stock.',
                    409
                );
            }

            const orderId = (cSnap.exists ? Number(cSnap.data()!.lastOrder) || 0 : 0) + 1;
            const subtotal = price * qty;
            const delivery = subtotal > 10000 ? 0 : 500;

            const record: OrderRecord = {
                orderId,
                customer,
                items: [{ product: { id: pSnap.id, name: String(p.name), price, image: String(p.image ?? '') }, quantity: qty }],
                subtotal,
                delivery,
                total: subtotal + delivery,
                paymentMethod,
            };

            tx.set(counterRef, { lastOrder: orderId });
            tx.create(adminDb.collection('orders').doc(String(orderId)), {
                ...record,
                status: 'pending',
                stockDeducted: ENFORCE_STOCK,
                createdAt: new Date().toISOString(),
            });
            if (ENFORCE_STOCK) tx.update(productRef, { stock: stock - qty });

            return record;
        });

        // Order is saved. Notification failures must not undo it.
        const results = await Promise.allSettled([sendOrderTelegram(order), sendOrderEmails(order)]);
        results.forEach((r) => {
            if (r.status === 'rejected') console.error('Order notification failed:', r.reason);
        });

        return NextResponse.json({ success: true, orderId: order.orderId });
    } catch (error) {
        if (error instanceof OrderError) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.status });
        }
        console.error('place-order error:', error);
        return NextResponse.json({ success: false, error: 'Could not place your order. Please try again.' }, { status: 500 });
    }
}