import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!botToken || !chatId) {
        return NextResponse.json({ success: false }, { status: 500 });
    }

    const { message, customerPhone } = await req.json();
    if (typeof message !== 'string' || !message || message.length > 3000) {
        return NextResponse.json({ success: false }, { status: 400 });
    }

    const payload: any = { chat_id: chatId, text: message, parse_mode: 'HTML' };

    if (typeof customerPhone === 'string') {
        let cleanPhone = customerPhone.replace(/\D/g, '');
        if (cleanPhone.startsWith('0') && cleanPhone.length === 10) {
            cleanPhone = '94' + cleanPhone.substring(1);
        }
        if (cleanPhone.length >= 9 && cleanPhone.length <= 15) {
            payload.reply_markup = {
                inline_keyboard: [[{ text: '💬 Chat on WhatsApp', url: `https://wa.me/${cleanPhone}` }]],
            };
        }
    }

    const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return NextResponse.json({ success: r.ok }, { status: r.ok ? 200 : 502 });
}