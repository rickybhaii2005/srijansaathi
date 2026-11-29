import Image from "next/image";

export function BrandLogo({ className = "h-12 w-40" }: { className?: string }) {
  return (
    <Image
      src="/Logo.png"
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      className={`shrink-0 object-cover ${className}`}
      style={{ objectPosition: "center 75%" }}
    />
  );
}
