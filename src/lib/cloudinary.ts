const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const uploadImageToCloudinary = async (file: File): Promise<string> => {
    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error('Only JPG, PNG or WebP images are allowed.');
    }

    if (file.size > MAX_BYTES) {
        throw new Error('Image is larger than 10MB.');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append(
        'upload_preset',
        process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!
    );

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
{ method: 'POST', body: formData }
);

if (!response.ok) {
    throw new Error('Cloudinary upload failed. Please try again.');
}

const data = await response.json();
return data.secure_url;
};

export function optimizeImage(url: string, width = 600): string {
    if (!url || !url.includes('res.cloudinary.com')) return url;

    // Insert transformation after /upload/
    return url.replace(
        '/upload/',
        `/upload/f_auto,q_auto,w_${width}/`
    );
}

// Wide JPG crop for WhatsApp / Facebook link previews
export const ogImage = (url: string) =>
    url?.includes('/image/upload/')
        ? url.replace('/image/upload/', '/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/')
        : url;
