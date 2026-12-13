import type { SVGProps } from "react";
import type { EcosystemIconId } from "@/lib/ecosystem/brand-registry";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";

export interface EcosystemIconProps extends SVGProps<SVGSVGElement> {
  iconId: EcosystemIconId;
  size?: number;
}

/** Product-registry adapter. Geometry lives in the universal icon registry. */
export function EcosystemProductIcon({
  iconId,
  size = 24,
  className,
  id: _svgId,
  ...rest
}: EcosystemIconProps) {
  void _svgId;
  return (
    <CeleventicIcon
      id={iconId}
      size={size}
      className={className}
      {...rest}
    />
  );
}
