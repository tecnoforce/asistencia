import Image from 'next/image';

/** Logotipo institucional mostrado en la parte superior del frontend. */
export function LogoSep() {
  return (
    <Image
      src="/logo_sep.png"
      alt="Logotipo institucional"
      width={850}
      height={293}
      priority
      className="mx-auto h-9 w-auto object-contain sm:h-10"
    />
  );
}
