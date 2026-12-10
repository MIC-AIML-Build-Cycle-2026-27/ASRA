import Image from "next/image";

/**
 * The cube from the ASRA logo, on its own. The source file holds the whole
 * wordmark on a 2172x724 canvas, with the cube filling the first 361px of the
 * artwork, so the image is scaled and offset to show just that square.
 */
export function LogoMark({ className = "size-5" }: { className?: string }) {
  return (
    <span aria-hidden className={`relative block shrink-0 overflow-hidden ${className}`}>
      <Image
        src="/asra-logo-transparent.png"
        alt=""
        width={2172}
        height={724}
        className="wordmark-img absolute max-w-none"
        style={{ width: "601.7%", left: "-82.8%", top: "-50.3%" }}
      />
    </span>
  );
}
