import crypto from 'crypto';

/**
 * Cloud media service for course thumbnails, avatars, and lesson videos.
 * Supports dual cloud persistence:
 * 1. Cloudinary (primary streaming CDN for fast global edge delivery)
 * 2. Backblaze B2 (durable, cost-effective cold object storage backup)
 */

export function getMediaStatus() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudinaryConfigured = Boolean(cloudName && apiKey && apiSecret);

  const b2KeyId = process.env.BACKBLAZE_APPLICATION_KEY_ID || process.env.B2_KEY_ID;
  const b2Key = process.env.BACKBLAZE_APPLICATION_KEY || process.env.B2_APPLICATION_KEY;
  const b2Bucket = process.env.BACKBLAZE_BUCKET_NAME || process.env.B2_BUCKET_NAME;
  const backblazeConfigured = Boolean(b2KeyId && b2Key && b2Bucket);

  return {
    provider: cloudinaryConfigured ? 'cloudinary' : backblazeConfigured ? 'backblaze' : 'local-simulated',
    cloudinary: {
      configured: cloudinaryConfigured,
      cloudName: cloudName || null,
      apiKey: apiKey || null,
    },
    backblaze: {
      configured: backblazeConfigured,
      bucketName: b2Bucket || null,
      endpoint: process.env.BACKBLAZE_ENDPOINT || 's3.us-west-004.backblazeb2.com',
    },
    configured: cloudinaryConfigured || backblazeConfigured,
  };
}

export function createCloudinarySignature({ folder = 'ample-lms/videos', resourceType = 'video' } = {}) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    // Return simulated development signature so local dev runs without crashing
    const timestamp = Math.floor(Date.now() / 1000);
    return {
      simulated: true,
      cloudName: 'ample-demo',
      apiKey: 'demo-key',
      timestamp,
      folder,
      resourceType,
      signature: 'simulated_signature_' + timestamp,
      uploadUrl: '/api/media/mock-upload',
      message: 'Cloudinary credentials not set in .env. Operating in background simulation mode.'
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const safeFolder = String(folder || 'ample-lms/videos').replace(/[^a-zA-Z0-9/_-]/g, '');
  const safeType = ['image', 'video', 'raw', 'auto'].includes(resourceType) ? resourceType : 'video';
  const paramsToSign = `folder=${safeFolder}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash('sha1')
    .update(`${paramsToSign}${apiSecret}`)
    .digest('hex');

  return {
    simulated: false,
    cloudName,
    apiKey,
    timestamp,
    folder: safeFolder,
    resourceType: safeType,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${safeType}/upload`,
  };
}

export function createBackblazeUploadAuth({ folder = 'ample-lms/videos', fileName = '' } = {}) {
  const b2KeyId = process.env.BACKBLAZE_APPLICATION_KEY_ID || process.env.B2_KEY_ID;
  const b2Key = process.env.BACKBLAZE_APPLICATION_KEY || process.env.B2_APPLICATION_KEY;
  const b2Bucket = process.env.BACKBLAZE_BUCKET_NAME || process.env.B2_BUCKET_NAME;
  const endpoint = process.env.BACKBLAZE_ENDPOINT || 's3.us-west-004.backblazeb2.com';

  const timestamp = Math.floor(Date.now() / 1000);
  const safeFile = String(fileName || `video_${timestamp}.mp4`).replace(/[^a-zA-Z0-9._-]/g, '');
  const key = `${folder}/${Date.now()}_${safeFile}`;

  if (!b2KeyId || !b2Key || !b2Bucket) {
    return {
      simulated: true,
      bucketName: 'ample-lms-backup-demo',
      endpoint,
      key,
      uploadUrl: '/api/media/mock-upload',
      publicUrl: `https://${endpoint}/ample-lms-backup-demo/${key}`,
      message: 'Backblaze B2 credentials not set in .env. Operating in background simulation mode.'
    };
  }

  return {
    simulated: false,
    bucketName: b2Bucket,
    endpoint,
    key,
    uploadUrl: `https://${b2Bucket}.${endpoint}/${key}`,
    publicUrl: `https://${b2Bucket}.${endpoint}/${key}`,
  };
}
