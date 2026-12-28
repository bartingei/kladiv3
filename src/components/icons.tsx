import {
  FaBars, FaBell, FaBox, FaBoxOpen, FaChartLine, FaCheck, FaChevronDown, FaChevronLeft, FaChevronRight, FaClipboardList, FaCreditCard, FaEnvelope, FaHeart, FaHistory,
  FaHome, FaMapMarkerAlt, FaMinus, FaMobileAlt, FaPaperPlane, FaPlus, FaRegHeart, FaRegStar, FaSearch, FaShippingFast, FaShoppingCart, FaSlidersH, FaStar, FaStarHalfAlt,
  FaStore, FaTag, FaTimes, FaTrash, FaTruck, FaTshirt, FaUser, FaUserShield, FaWarehouse, FaWhatsapp,
} from "react-icons/fa";

/** The same icon family as the original site (Font Awesome). They are decoration: the text or label beside them says what they do. */
export {
  FaBars as MenuIcon, FaBell as BellIcon, FaBox as BoxIcon, FaBoxOpen as BoxOpenIcon, FaChartLine as ChartIcon, FaCheck as CheckIcon, FaChevronDown as DownIcon, FaChevronLeft as LeftIcon,
  FaChevronRight as RightIcon, FaClipboardList as OrdersIcon, FaCreditCard as CardIcon, FaEnvelope as MailIcon, FaHistory as HistoryIcon, FaHome as HomeIcon, FaMapMarkerAlt as PinIcon,
  FaMinus as MinusIcon, FaMobileAlt as PhoneIcon, FaPaperPlane as SendIcon, FaPlus as PlusIcon, FaSearch as SearchIcon, FaShippingFast as ShippingIcon, FaShoppingCart as CartIcon,
  FaSlidersH as FilterIcon, FaStore as StoreIcon, FaTag as TagIcon, FaTimes as CloseIcon, FaTrash as TrashIcon, FaTruck as TruckIcon, FaTshirt as ShirtIcon, FaUser as UserIcon,
  FaUserShield as AdminIcon, FaWarehouse as StockIcon, FaWhatsapp as WhatsAppIcon,
};

export const HeartIcon = ({ filled = false }) => (filled ? <FaHeart size={18} /> : <FaRegHeart size={18} />);

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value.toFixed(1)} out of 5 stars`} className="inline-flex text-gold">
      {[1, 2, 3, 4, 5].map((n) => (value >= n - 0.25 ? <FaStar key={n} size={size} /> : value >= n - 0.75 ? <FaStarHalfAlt key={n} size={size} /> : <FaRegStar key={n} size={size} />))}
    </span>
  );
}
