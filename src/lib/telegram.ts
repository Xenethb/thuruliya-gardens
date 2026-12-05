export async function sendTelegramNotification(message: string, customerPhone?: string) {
    try {
        const res = await fetch('/api/send-telegram', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message, customerPhone }),
        });
        if (!res.ok) console.error('Failed to send Telegram message');
    } catch (error) {
        console.error('Telegram API Error:', error);
    }
}