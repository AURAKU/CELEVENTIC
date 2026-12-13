import type { ComponentType, SVGProps } from "react";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import type { CeleventicIconId } from "@/lib/icons/registry";

type GlyphProps = SVGProps<SVGSVGElement> & { strokeWidth?: number };

/** Lucide-shaped wrapper so existing nav maps can take a registry icon. */
export function shellIcon(id: CeleventicIconId): ComponentType<GlyphProps> {
  function Glyph({ className, strokeWidth, id: _svgId, ...rest }: GlyphProps) {
    void _svgId;
    return (
      <CeleventicIcon
        id={id}
        tone="inherit"
        className={className}
        strokeWidth={typeof strokeWidth === "number" ? strokeWidth : 1.7}
        {...rest}
      />
    );
  }
  Glyph.displayName = `CeleventicIcon(${id})`;
  return Glyph;
}

export const NavHomeIcon = shellIcon("nav-home");
export const DiscoverIcon = shellIcon("nav-discover");
export const ScanIcon = shellIcon("scan-qr");
export const MessagesIcon = shellIcon("celeme-bubble");
export const YouIcon = shellIcon("nav-you");
export const EventsIcon = shellIcon("events-calendar");
export const InviteIcon = shellIcon("invitation-envelope");
export const TicketingIcon = shellIcon("ticketing-ticket");
export const WorkspaceIcon = shellIcon("workspace-board");
export const StudioIcon = shellIcon("studio-pen");
export const MarketplaceIcon = shellIcon("marketplace-bag");
export const VenuesIcon = shellIcon("venues-building");
export const VendorsIcon = shellIcon("vendors-badge");
export const SeatingIcon = shellIcon("seating-rows");
export const RsvpIcon = shellIcon("rsvp-reply");
export const AnalyticsIcon = shellIcon("analytics-chart");
export const CeleYouIcon = shellIcon("contact-card");
export const WalletIcon = shellIcon("wallet");
export const PayIcon = shellIcon("pay-qr");
export const PocketIcon = shellIcon("ai-spark");
export const FindIcon = shellIcon("find-radar");
export const BusinessIcon = shellIcon("storefront");
export const RewardsIcon = shellIcon("reward-star");
export const PassIcon = shellIcon("digital-ticket");
export const MemoryIcon = shellIcon("memory-vault");
export const NfcIcon = shellIcon("nfc-usb");
export const ShieldIcon = shellIcon("identity-shield");
export const CreateIcon = shellIcon("action-create");
export const SearchIcon = shellIcon("action-search");
export const BellIcon = shellIcon("action-notifications");
export const HelpIcon = shellIcon("action-book");
export const SettingsIcon = shellIcon("action-settings");
export const PeopleIcon = shellIcon("action-people");
export const MailIcon = shellIcon("action-mail");
export const MegaphoneIcon = shellIcon("action-megaphone");
export const GiftIcon = shellIcon("action-gift");
export const LockIcon = shellIcon("action-lock");
export const InspirationIcon = shellIcon("action-inspiration");
export const AdmissionIcon = shellIcon("action-admission");
export const BookingsIcon = shellIcon("action-bookings");
export const ReceiptIcon = shellIcon("action-receipt");
export const PackageIcon = shellIcon("action-package");
export const FlameIcon = shellIcon("action-flame");
export const CloseIcon = shellIcon("action-close");
export const MenuIcon = shellIcon("action-menu");
export const LogoutIcon = shellIcon("action-logout");
export const WarningIcon = shellIcon("action-warning");
export const RefreshIcon = shellIcon("action-refresh");
export const InboxIcon = shellIcon("action-inbox");
export const QrHubIcon = shellIcon("qr-hub");
export const HeartIcon = shellIcon("action-heart");
export const CardIcon = shellIcon("action-card");
export const BanknoteIcon = shellIcon("action-banknote");
export const ArchiveIcon = shellIcon("action-archive");
export const BloomIcon = shellIcon("action-bloom");
export const OrgIcon = shellIcon("action-org");
export const PlugIcon = shellIcon("action-plug");
export const ClockIcon = shellIcon("action-clock");
export const StarIcon = shellIcon("action-star");
export const VideoIcon = shellIcon("action-video");
export const LayersIcon = shellIcon("action-layers");
export const FlyerIcon = shellIcon("action-flyer");
export const SwatchIcon = shellIcon("action-swatch");
export const MusicIcon = shellIcon("action-music");
export const MicIcon = shellIcon("action-mic");
export const ShareIcon = shellIcon("action-share");
export const DownloadIcon = shellIcon("action-download");
export const UploadIcon = shellIcon("action-upload");
export const EditIcon = shellIcon("action-edit");
export const SaveIcon = shellIcon("action-save");
export const PanelIcon = shellIcon("workspace-board");
