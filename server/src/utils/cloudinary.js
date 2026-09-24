const { v2: cloudinary } = require('cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Upload image (base64 data URL, remote URL, or Buffer)
 */
const uploadImage = async (file, options = {}) => {
  const {
    folder = 'prompt-gallery/thumbnails',
    transformation = [
      { width: 600, height: 600, crop: 'limit' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  } = options;

  return new Promise((resolve, reject) => {
    const uploadOptions = {
      folder,
      resource_type: 'image',
      transformation,
      ...options,
    };

    if (typeof file === 'string') {
      // base64 data URL or remote URL
      cloudinary.uploader.upload(file, uploadOptions, (err, result) => {
        if (err) return reject(err);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
        });
      });
    } else if (Buffer.isBuffer(file)) {
      const stream = cloudinary.uploader.upload_stream(uploadOptions, (err, result) => {
        if (err) return reject(err);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
        });
      });
      stream.end(file);
    } else {
      reject(new Error('Invalid file type. Provide base64, URL or Buffer.'));
    }
  });
};

/**
 * Temporary upload with auto-delete after ttlMinutes (default 30)
 * Note: setTimeout only works while the Node process is alive.
 * For production use a proper job queue or Cloudinary lifecycle rules.
 */
const uploadTemporary = async (file, ttlMinutes = 30) => {
  const result = await uploadImage(file, {
    folder: 'prompt-gallery/temp',
    tags: ['temporary', `ttl_${ttlMinutes}`],
  });

  const ms = ttlMinutes * 60 * 1000;
  setTimeout(async () => {
    try {
      await deleteImage(result.publicId);
      console.log(`[Cloudinary] Auto-deleted temp: ${result.publicId}`);
    } catch (err) {
      console.warn(`[Cloudinary] Auto-delete failed for ${result.publicId}:`, err.message);
    }
  }, ms);

  return {
    ...result,
    expiresInMinutes: ttlMinutes,
    expiresAt: new Date(Date.now() + ms).toISOString(),
  };
};

const deleteImage = async (publicId) => {
  if (!publicId) return null;
  return cloudinary.uploader.destroy(publicId);
};

const deleteImages = async (publicIds = []) => {
  if (!publicIds.length) return;
  return cloudinary.api.delete_resources(publicIds);
};

module.exports = {
  cloudinary,
  uploadImage,
  uploadTemporary,
  deleteImage,
  deleteImages,
};
