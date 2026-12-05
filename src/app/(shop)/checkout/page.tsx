'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle, Truck, Banknote, Loader2 } from 'lucide-react';

// FIREBASE
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

interface CartItem {
    product: {
        id: string;
        name: string;
        price: number;
        image: string;
    };
    quantity: number;
}

function CheckoutContent() {
    const searchParams = useSearchParams();
    const productId = searchParams.get('product');
    const qtyParam = searchParams.get('qty');

    const [step, setStep] = useState<'form' | 'loading' | 'success'>('form');
    const [paymentMethod, setPaymentMethod] = useState<'cod' | 'bank'>('cod');
    const [orderNumber, setOrderNumber] = useState<number | null>(null);

    // Real Data States
    const [cartItem, setCartItem] = useState<CartItem | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);

    // Form State
    const [form, setForm] = useState({
        name: '',
        phone: '',
        whatsapp: '',
        email: '',
        company: '',
        address: '',
        apartment: '',
        city: '',
        postalCode: '',
        notes: '',
    });

    // 1. Fetch Real Product Data
    useEffect(() => {
        async function fetchCheckoutProduct() {
            if (!productId) {
                setIsLoadingData(false);
                return;
            }

            try {
                const docSnap = await getDoc(doc(db, 'products', productId));

                if (docSnap.exists()) {
                    const data = docSnap.data();

                    setCartItem({
                        product: {
                            id: docSnap.id,
                            name: data.name,
                            price: data.price,
                            image: data.image,
                        },
                        quantity: Math.min(
                            Math.max(parseInt(qtyParam || '1', 10) || 1, 1),
                            100
                        ),
                    });
                }
            } catch (error) {
                console.error(
                    'Error fetching product for checkout',
                    error
                );
            } finally {
                setIsLoadingData(false);
            }
        }

        fetchCheckoutProduct();
    }, [productId, qtyParam]);

    // Calculate Totals
    const subtotal = cartItem
        ? cartItem.product.price * cartItem.quantity
        : 0;

    const delivery = subtotal > 10000 ? 0 : 500;
    const total = subtotal + delivery;

    // 2. Handle Order Submission
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        if (!cartItem) return;

        setStep('loading');

        try {
            const res = await fetch('/api/place-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    productId: cartItem.product.id,
                    quantity: cartItem.quantity,
                    customer: form,
                    paymentMethod,
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok || !data.success) {
                alert(
                    data.error ||
                    'There was an issue placing your order. Please try again.'
                );
                setStep('form');
                return;
            }

            setOrderNumber(data.orderId);
            setStep('success');
        } catch (error) {
            console.error('Failed to place order:', error);

            alert(
                'There was an issue placing your order. Please check your connection and try again.'
            );

            setStep('form');
        }
    }

    if (isLoadingData) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        );
    }

    if (!cartItem) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center px-4">
                <h1 className="text-2xl font-bold mb-4">
                    Product not found
                </h1>

                <Link
                    href="/"
                    className="text-green-600 hover:underline"
                >
                    Return to shop
                </Link>
            </div>
        );
    }

    if (step === 'loading') {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4" />

                    <h2 className="text-xl font-semibold">
                        Placing your order...
                    </h2>

                    <p className="text-gray-500 mt-2">
                        Please wait while we process your order.
                    </p>
                </div>
            </div>
        );
    }

    if (step === 'success') {
        return (
            <div className="min-h-screen flex items-center justify-center px-4">
                <div className="max-w-md w-full text-center">
                    <CheckCircle className="w-20 h-20 text-green-500 mx-auto mb-6" />

                    <h1 className="text-3xl font-bold mb-3">
                        Order Placed Successfully!
                    </h1>

                    <p className="text-gray-600 mb-2">
                        Thank you for your order.
                    </p>

                    {orderNumber && (
                        <p className="font-semibold text-lg mb-6">
                            Order #{orderNumber}
                        </p>
                    )}

                    <div className="bg-gray-50 rounded-xl p-5 text-left mb-6">
                        <div className="flex items-center gap-3 mb-4">
                            <Truck className="w-6 h-6" />

                            <div>
                                <p className="font-semibold">
                                    Delivery
                                </p>

                                <p className="text-sm text-gray-500">
                                    We will contact you to confirm your
                                    order and delivery.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <Banknote className="w-6 h-6" />

                            <div>
                                <p className="font-semibold">
                                    Payment
                                </p>

                                <p className="text-sm text-gray-500">
                                    {paymentMethod === 'cod'
                                        ? 'Cash on Delivery'
                                        : 'Bank Transfer'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <Link
                        href="/"
                        className="inline-block bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition"
                    >
                        Continue Shopping
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-8">
            <div className="max-w-6xl mx-auto px-4">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold">
                        Checkout
                    </h1>

                    <p className="text-gray-500 mt-2">
                        Complete your details to place your order.
                    </p>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="grid grid-cols-1 lg:grid-cols-3 gap-8"
                >
                    {/* Customer Details */}
                    <div className="lg:col-span-2 space-y-6">
                        <div className="bg-white rounded-xl shadow-sm p-6">
                            <h2 className="text-xl font-semibold mb-6">
                                Customer Information
                            </h2>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Full Name *
                                    </label>

                                    <input
                                        type="text"
                                        required
                                        value={form.name}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                name: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Phone *
                                    </label>

                                    <input
                                        type="tel"
                                        required
                                        pattern="[0-9+ ]{7,20}"
                                        title="Numbers only, 7 to 20 digits"
                                        value={form.phone}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                phone: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        WhatsApp
                                    </label>

                                    <input
                                        type="tel"
                                        pattern="[0-9+ ]{7,20}"
                                        title="Numbers only, 7 to 20 digits"
                                        value={form.whatsapp}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                whatsapp: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Email *
                                    </label>

                                    <input
                                        type="email"
                                        required
                                        value={form.email}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                email: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium mb-2">
                                        Company
                                    </label>

                                    <input
                                        type="text"
                                        value={form.company}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                company: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Delivery Address */}
                        <div className="bg-white rounded-xl shadow-sm p-6">
                            <h2 className="text-xl font-semibold mb-6">
                                Delivery Address
                            </h2>

                            <div className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Address *
                                    </label>

                                    <input
                                        type="text"
                                        required
                                        value={form.address}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                address: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Apartment / Unit
                                    </label>

                                    <input
                                        type="text"
                                        value={form.apartment}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                apartment: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div>
                                        <label className="block text-sm font-medium mb-2">
                                            City *
                                        </label>

                                        <input
                                            type="text"
                                            required
                                            value={form.city}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    city: e.target.value,
                                                })
                                            }
                                            className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-2">
                                            Postal Code *
                                        </label>

                                        <input
                                            type="text"
                                            required
                                            value={form.postalCode}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    postalCode:
                                                    e.target.value,
                                                })
                                            }
                                            className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium mb-2">
                                        Order Notes
                                    </label>

                                    <textarea
                                        rows={4}
                                        value={form.notes}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                notes: e.target.value,
                                            })
                                        }
                                        className="w-full border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Payment */}
                        <div className="bg-white rounded-xl shadow-sm p-6">
                            <h2 className="text-xl font-semibold mb-6">
                                Payment Method
                            </h2>

                            <div className="space-y-4">
                                <label
                                    className={`flex items-center gap-4 border rounded-lg p-4 cursor-pointer ${
                                        paymentMethod === 'cod'
                                            ? 'border-green-500 bg-green-50'
                                            : ''
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="cod"
                                        checked={
                                            paymentMethod === 'cod'
                                        }
                                        onChange={() =>
                                            setPaymentMethod('cod')
                                        }
                                    />

                                    <div>
                                        <p className="font-semibold">
                                            Cash on Delivery
                                        </p>

                                        <p className="text-sm text-gray-500">
                                            Pay when your order arrives.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`flex items-center gap-4 border rounded-lg p-4 cursor-pointer ${
                                        paymentMethod === 'bank'
                                            ? 'border-green-500 bg-green-50'
                                            : ''
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="bank"
                                        checked={
                                            paymentMethod === 'bank'
                                        }
                                        onChange={() =>
                                            setPaymentMethod('bank')
                                        }
                                    />

                                    <div>
                                        <p className="font-semibold">
                                            Bank Transfer
                                        </p>

                                        <p className="text-sm text-gray-500">
                                            Transfer the payment to our
                                            bank account.
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Order Summary */}
                    <div>
                        <div className="bg-white rounded-xl shadow-sm p-6 sticky top-6">
                            <h2 className="text-xl font-semibold mb-6">
                                Order Summary
                            </h2>

                            <div className="flex gap-4 pb-5 border-b">
                                <img
                                    src={cartItem.product.image}
                                    alt={cartItem.product.name}
                                    className="w-20 h-20 rounded-lg object-cover"
                                />

                                <div className="flex-1">
                                    <h3 className="font-semibold">
                                        {cartItem.product.name}
                                    </h3>

                                    <p className="text-sm text-gray-500 mt-1">
                                        Quantity: {cartItem.quantity}
                                    </p>

                                    <p className="font-medium mt-2">
                                        Rs.{' '}
                                        {cartItem.product.price.toLocaleString()}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3 py-5 border-b">
                                <div className="flex justify-between">
                                    <span className="text-gray-600">
                                        Subtotal
                                    </span>

                                    <span>
                                        Rs.{' '}
                                        {subtotal.toLocaleString()}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-gray-600">
                                        Delivery
                                    </span>

                                    <span>
                                        {delivery === 0
                                            ? 'Free'
                                            : `Rs. ${delivery.toLocaleString()}`}
                                    </span>
                                </div>
                            </div>

                            <div className="flex justify-between text-xl font-bold py-5">
                                <span>Total</span>

                                <span>
                                    Rs. {total.toLocaleString()}
                                </span>
                            </div>

                            <button
                                type="submit"
                                className="w-full bg-green-600 text-white py-4 rounded-lg font-semibold hover:bg-green-700 transition"
                            >
                                Place Order
                            </button>

                            <p className="text-xs text-gray-500 text-center mt-4">
                                By placing your order, you agree to our
                                terms and conditions.
                            </p>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function CheckoutPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin" />
                </div>
            }
        >
            <CheckoutContent />
        </Suspense>
    );
}