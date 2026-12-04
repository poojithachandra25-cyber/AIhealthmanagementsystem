// Doctor photos (Specs/departments.md). A doctor's picture is, in order of preference:
//   1. a photo the admin uploaded (stored in doctors.photo_data, served by GET /api/departments/doctors/:id/photo)
//   2. a photo URL the admin entered (doctors.image_url)
//   3. nothing, in which case the frontend draws an AI-generated doctor illustration.

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Allowed photo types and the bytes each file must start with. */
const PHOTO_TYPES = {
  'image/png': [0x89, 0x50, 0x4e, 0x47],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/webp': [0x52, 0x49, 0x46, 0x46], // RIFF…WEBP, checked below
};

/**
 * SQL expression for a doctor's picture URL (or NULL when there is none).
 * `alias` is the doctors table alias in the query.
 */
const doctorImageSql = (alias = 'd') => `
  CASE
    WHEN ${alias}.photo_data IS NOT NULL
      THEN CONCAT('/api/departments/doctors/', ${alias}.id, '/photo?v=', UNIX_TIMESTAMP(${alias}.photo_updated_at))
    WHEN ${alias}.image_url <> '' THEN ${alias}.image_url
  END`;

/**
 * Checks an uploaded photo ({ mimeType, data: base64 }). Returns { error } or { value: { mime, buffer } }.
 * The type is decided by the file's real content, not by what the browser claims.
 */
function validatePhoto(photo) {
  if (!photo || typeof photo !== 'object' || typeof photo.data !== 'string') {
    return { error: 'Choose a PNG, JPG or WebP photo.' };
  }
  const buffer = Buffer.from(photo.data, 'base64');
  if (!buffer.length) return { error: 'The photo is empty.' };
  if (buffer.length > MAX_PHOTO_BYTES) return { error: 'The photo must be 2 MB or smaller.' };

  const mime = Object.keys(PHOTO_TYPES).find((type) =>
    PHOTO_TYPES[type].every((byte, i) => buffer[i] === byte),
  );
  const isWebp = mime === 'image/webp' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!mime || (mime === 'image/webp' && !isWebp)) {
    return { error: 'The photo must be a PNG, JPG or WebP image.' };
  }
  return { value: { mime, buffer } };
}

module.exports = { MAX_PHOTO_BYTES, doctorImageSql, validatePhoto };
