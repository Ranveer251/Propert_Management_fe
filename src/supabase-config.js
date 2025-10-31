// ⚠️ IMPORTANT: Replace these with your actual credentials
// For production, use environment variables (.env file)

export const supabaseConfig = {
  url: 'https://tptomffmvuxefjfbfuzg.supabase.co', // e.g., https://xxxxx.supabase.co
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRwdG9tZmZtdnV4ZWZqZmJmdXpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE4MDEyNDgsImV4cCI6MjA3NzM3NzI0OH0.cEVtJm_3f8FEHPUVHvVj3IxveucRKRNLB--8PnltMqE', // Get from Supabase Dashboard → Settings → API
};

export const backblazeConfig = {
  endpoint: 's3.eu-central-003.backblazeb2.com', // e.g., s3.us-west-001.backblazeb2.com
  bucketName: 'Property-Files', // e.g., property-files
  keyId: '0035888f7feff3e0000000001', // Application Key ID
  applicationKey: 'K0030nQhxQfbjIBV8LFhvap9tjeB36o', // Application Key
  bucketId: '45182818af973f6e9faf031e', // Bucket ID
};

// Compression settings
export const compressionConfig = {
  images: {
    maxSizeMB: 1, // Max size after compression
    maxWidthOrHeight: 1920, // Max dimension
    useWebWorker: true,
    quality: 0.85, // 85% quality
  },
  videos: {
    // Videos are compressed on device before upload
    // We'll show size warnings if > 50MB
    maxSizeMB: 50,
  },
  pdfs: {
    // PDF compression happens server-side or via external tools
    maxSizeMB: 10,
  },
};

// File size limits
export const fileLimits = {
  image: 10 * 1024 * 1024, // 10MB per image
  video: 100 * 1024 * 1024, // 100MB per video
  pdf: 20 * 1024 * 1024, // 20MB per PDF
};