import path from "path";

/**
 * Returns a writable uploads root directory.
 * - Locally / Railway / VPS: <project>/uploads
 * - Vercel serverless (read-only /var/task): /tmp/drjoe-uploads
 */
export function getUploadsRoot(): string {
  if (process.env.UPLOADS_DIR) {
    return process.env.UPLOADS_DIR;
  }
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "drjoe-uploads");
  }
  return path.join(process.cwd(), "uploads");
}
