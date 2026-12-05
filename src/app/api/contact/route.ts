import { NextResponse } from 'next/server';
import { esc } from '@/lib/order-notifications';

export const runtime = 'nodejs';

const TYPES = ['landscaping', 'plants', 'maintenance', 'other'];

// Best-effort rate limit (per warm server instance): 3 messages / 10 min / IP
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
    recent.push(now);
    hits.set(ip, recent);
    return recent.length > 3;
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
            return NextResponse.json(
                { success: false, error: 'Too many messages. Please try again later.' },
                { status: 429 }
            );
        }

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== 'object') {
            return NextResponse.json({ success: false, error: 'Invalid request.' }, { status: 400 });
        }

        // Hidden spam-trap field: real visitors never fill it in
        if (body.website) return NextResponse.json({ success: true });

        const name = clean(body.name, 100);
        const phone = clean(body.phone, 20);
        const whatsapp = clean(body.whatsapp, 20);
        const email = clean(body.email, 254);
        const message = clean(body.message, 2000, true);
        const type = TYPES.includes(body.type) ? (body.type as string) : 'other';

        if (
            !name || !message ||
            !/^[0-9+ ]{7,20}$/.test(phone) ||
            !/^[0-9+ ]{7,20}$/.test(whatsapp) ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return NextResponse.json(
                { success: false, error: 'Please check your details and try again.' },
                { status: 400 }
            );
        }

        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        const chatId = process.env.TELEGRAM_CHAT_ID;
        if (!botToken || !chatId) {
            console.error('Telegram env vars missing');
            return NextResponse.json({ success: false, error: 'Could not send your message.' }, { status: 500 });
        }

        const text = `
🌱 <b>NEW ENQUIRY: ${type.toUpperCase()}</b> 🌱

<b>Name:</b> ${esc(name)}
<b>Phone:</b> ${esc(phone)}
<b>WhatsApp:</b> ${esc(whatsapp)}
<b>Email:</b> ${esc(email)}

<b>Message:</b>
${esc(message)}
`;

        const payload: Record<string, unknown> = { chat_id: chatId, text, parse_mode: 'HTML' };

        let wa = whatsapp.replace(/\D/g, '');
        if (wa.startsWith('0') && wa.length === 10) wa = '94' + wa.substring(1);
        if (wa.length >= 9 && wa.length <= 15) {
            payload.reply_markup = {
                inline_keyboard: [[{ text: '💬 Chat on WhatsApp', url: `https://wa.me/${wa}` }]],
            };
        }

        const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            console.error('Telegram responded', res.status);
            return NextResponse.json({ success: false, error: 'Could not send your message.' }, { status: 502 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('contact route error:', error);
        return NextResponse.json({ success: false, error: 'Could not send your message.' }, { status: 500 });
    }
}