import nodemailer from 'nodemailer';

const GMAIL_USER = process.env.GMAIL_USER ?? 'senethboteju@gmail.com';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export interface OrderRecord {
    orderId: number;
    customer: Record<string, string>;
    items: { product: { id: string; name: string; price: number; image: string }; quantity: number }[];
    subtotal: number;
    delivery: number;
    total: number;
    paymentMethod: 'cod' | 'bank';
}

const payLabel = (m: string) => (m === 'cod' ? 'Cash on Delivery' : 'Bank Transfer');

export async function sendOrderTelegram(order: OrderRecord) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!botToken || !chatId) throw new Error('Telegram env vars missing');

    const { customer: c, items, subtotal, delivery, total, paymentMethod, orderId } = order;
    const item = items[0];

    const text = `
🚨 <b>NEW ORDER RECEIVED! (#${orderId})</b> 🚨

<b>Customer:</b> ${esc(c.name)}
<b>Phone:</b> ${esc(c.phone)}
<b>WhatsApp:</b> ${esc(c.whatsapp || c.phone)}
<b>Email:</b> ${esc(c.email)}

<b>Delivery Address:</b>
${esc(c.address)}${c.apartment ? `, ${esc(c.apartment)}` : ''}, ${esc(c.city)} (${esc(c.postalCode)})

<b>Order Details:</b>
• Product: ${esc(item.product.name)} (x${item.quantity})
• Subtotal: Rs. ${subtotal.toLocaleString()}
• Delivery: ${delivery === 0 ? 'Free' : `Rs. ${delivery.toLocaleString()}`}
• <b>Total: Rs. ${total.toLocaleString()}</b>
• Payment Method: ${payLabel(paymentMethod)}
${c.notes ? `\n<b>Notes:</b> ${esc(c.notes)}` : ''}
`;

    const payload: Record<string, unknown> = { chat_id: chatId, text, parse_mode: 'HTML' };

    let phone = (c.whatsapp || c.phone).replace(/\D/g, '');
    if (phone.startsWith('0') && phone.length === 10) phone = '94' + phone.substring(1);
    if (phone.length >= 9 && phone.length <= 15) {
        payload.reply_markup = {
            inline_keyboard: [[{ text: '💬 Chat on WhatsApp', url: `https://wa.me/${phone}` }]],
        };
    }

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Telegram responded ${res.status}`);
}

export async function sendOrderEmails(order: OrderRecord) {
    const { customer: c, items, subtotal, delivery, total, paymentMethod, orderId } = order;

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });

    const itemsHtml = items.map((i) => `
        <tr style="border-bottom: 1px solid #eee;">
            <td style="padding: 10px 0;">${esc(i.product.name)} (x${i.quantity})</td>
            <td style="padding: 10px 0; text-align: right;">Rs. ${(i.product.price * i.quantity).toLocaleString()}</td>
        </tr>`).join('');

    const body = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #ddd; border-radius: 10px; overflow: hidden;">
            <div style="background-color: #2C3E2B; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">Thuruliya Gardens</h1>
                <p style="margin: 5px 0 0 0;">Order Confirmation #${orderId}</p>
            </div>
            <div style="padding: 20px;">
                <h2 style="color: #2C3E2B;">Order Details</h2>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead><tr style="border-bottom: 2px solid #2C3E2B;"><th style="text-align: left;">Product</th><th style="text-align: right;">Price</th></tr></thead>
                    <tbody>${itemsHtml}</tbody>
                </table>
                <div style="margin-top: 20px; text-align: right;">
                    <p>Subtotal: Rs. ${subtotal.toLocaleString()}</p>
                    <p>Delivery: ${delivery === 0 ? 'Free' : 'Rs. ' + delivery.toLocaleString()}</p>
                    <h3 style="color: #2C3E2B;">Total: Rs. ${total.toLocaleString()}</h3>
                </div>
                <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; margin-top: 20px;">
                    <h3 style="margin-top: 0;">Shipping Information</h3>
                    <p><strong>Name:</strong> ${esc(c.name)}</p>
                    <p><strong>Address:</strong> ${esc(c.address)}${c.apartment ? ', ' + esc(c.apartment) : ''}, ${esc(c.city)}, ${esc(c.postalCode)}</p>
                    <p><strong>Phone:</strong> ${esc(c.phone)}</p>
                    <p><strong>WhatsApp:</strong> ${esc(c.whatsapp)}</p>
                    <p><strong>Email:</strong> ${esc(c.email)}</p>
                    <p><strong>Payment:</strong> ${payLabel(paymentMethod)}</p>
                    <p><strong>Notes:</strong> ${esc(c.notes) || 'None'}</p>
                </div>
            </div>
            <div style="background-color: #eee; padding: 15px; text-align: center; font-size: 12px; color: #666;">
                Thuruliya Gardens Nursery &amp; Landscaping
            </div>
        </div>`;

    const results = await Promise.allSettled([
        transporter.sendMail({
            from: GMAIL_USER,
            to: GMAIL_USER,
            subject: `New Order #${orderId} - ${c.name}`,
            html: `<h1>Admin Notification</h1>${body}`,
        }),
        transporter.sendMail({
            from: `"Thuruliya Gardens" <${GMAIL_USER}>`,
            to: c.email,
            subject: `Your Thuruliya Gardens Order #${orderId}`,
            html: `<h1>Thank you for your order!</h1>${body}`,
        }),
    ]);
    const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) throw failed.reason;
}