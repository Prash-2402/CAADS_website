import Image, { type ImageProps } from "next/image";

/**
 * Event posters and avatars can come from any website. next/image throws in
 * development, and shows a broken image in production, for any host that is not
 * in next.config, so load these directly instead of through the optimizer.
 */
export function PosterImage({ alt, ...props }: ImageProps) {
  return <Image {...props} alt={alt} unoptimized />;
}
