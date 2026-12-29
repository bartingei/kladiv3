import {
  FaArrowLeft, FaBars, FaBell, FaCrosshairs, FaEye, FaEyeSlash, FaMapMarkedAlt, FaPen, FaShieldAlt, FaTicketAlt, FaUndo, FaCcMastercard, FaCcVisa, FaChild, FaFacebookF, FaFemale, FaInstagram, FaLinkedinIn, FaMale, FaPhoneAlt, FaQuestionCircle, FaShoePrints, FaShoppingBag, FaTiktok, FaYoutube, FaLayerGroup, FaBox, FaBoxOpen, FaChartLine, FaCheck, FaChevronDown, FaChevronLeft, FaChevronRight, FaClipboardList, FaCreditCard, FaEnvelope, FaHeart, FaHistory,
  FaHome, FaMapMarkerAlt, FaMinus, FaMobileAlt, FaPaperPlane, FaPlus, FaRegHeart, FaRegStar, FaSearch, FaShippingFast, FaShoppingCart, FaSlidersH, FaStar, FaStarHalfAlt,
  FaCashRegister, FaCoins, FaFileInvoiceDollar, FaHandshake, FaUsers, FaMoneyBillWave, FaStore, FaTag, FaTimes, FaTrash, FaTruck, FaTshirt, FaUser, FaUserShield, FaWarehouse, FaWhatsapp,
} from "react-icons/fa";
import { FaPersonDress, FaXTwitter } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { GiMonclerJacket, GiTrousers } from "react-icons/gi";

/** The same icon family as the original site (Font Awesome). They are decoration: the text or label beside them says what they do. */
export {
  FaArrowLeft as BackIcon, FaCrosshairs as LocateIcon, FaEye as ShowIcon, FaEyeSlash as HideIcon, FaMapMarkedAlt as MapIcon, FaPen as EditIcon, FaShieldAlt as SecureIcon, FaTicketAlt as VoucherIcon, FaUndo as ReturnIcon,
  FcGoogle as GoogleIcon,
  FaBars as MenuIcon, FaBell as BellIcon, FaBox as BoxIcon, FaBoxOpen as BoxOpenIcon, FaChartLine as ChartIcon, FaCheck as CheckIcon, FaChevronDown as DownIcon, FaChevronLeft as LeftIcon,
  FaChevronRight as RightIcon, FaClipboardList as OrdersIcon, FaCreditCard as CardIcon, FaEnvelope as MailIcon, FaHistory as HistoryIcon, FaHome as HomeIcon, FaMapMarkerAlt as PinIcon,
  FaMinus as MinusIcon, FaMobileAlt as PhoneIcon, FaPaperPlane as SendIcon, FaPlus as PlusIcon, FaSearch as SearchIcon, FaShippingFast as ShippingIcon, FaShoppingCart as CartIcon,
  FaSlidersH as FilterIcon, FaCashRegister as SellIcon, FaCoins as ProfitIcon, FaMoneyBillWave as PaymentsIcon, FaStore as StoreIcon, FaTag as TagIcon, FaTimes as CloseIcon, FaTrash as TrashIcon, FaTruck as TruckIcon, FaTshirt as ShirtIcon, FaUser as UserIcon,
  FaFileInvoiceDollar as ExpensesIcon, FaHandshake as SupplierIcon, FaUsers as StaffIcon, FaUserShield as AdminIcon, FaWarehouse as StockIcon, FaWhatsapp as WhatsAppIcon,
  FaCcMastercard as MastercardIcon, FaCcVisa as VisaIcon, FaChild as KidsIcon, FaFacebookF as FacebookIcon, FaFemale as WomenIcon, FaInstagram as InstagramIcon, FaLayerGroup as SetsIcon, FaLinkedinIn as LinkedInIcon,
  FaMale as MenIcon, FaPersonDress as DressIcon, FaPhoneAlt as CallIcon, FaQuestionCircle as HelpIcon, FaShoePrints as ShoesIcon, FaShoppingBag as BagIcon, FaTiktok as TikTokIcon, FaXTwitter as XIcon, FaYoutube as YouTubeIcon,
  GiMonclerJacket as JacketIcon, GiTrousers as TrousersIcon,
};

export const HeartIcon = ({ filled = false }) => (filled ? <FaHeart size={18} /> : <FaRegHeart size={18} />);

/** Five radio buttons drawn as stars. It works from the keyboard, and before JavaScript has loaded. */
export function StarPicker({ name, value }: { name: string; value?: number }) {
  return (
    <fieldset>
      <legend className="label">Star rating</legend>
      <div className="star-picker -ml-1.5 inline-flex">
        {["bad", "not great", "fine", "good", "love it"].map((word, i) => (
          <label key={word} title={word} className="relative grid size-11 place-items-center rounded-md">
            <input type="radio" name={name} value={i + 1} defaultChecked={value === i + 1} required className="absolute inset-0 size-full opacity-0" />
            <FaRegStar size={28} className="star-empty" /><FaStar size={28} className="star-full" />
            <span className="sr-only">{i + 1} {i ? "stars" : "star"}: {word}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value.toFixed(1)} out of 5 stars`} className="inline-flex text-gold">
      {[1, 2, 3, 4, 5].map((n) => (value >= n - 0.25 ? <FaStar key={n} size={size} /> : value >= n - 0.75 ? <FaStarHalfAlt key={n} size={size} /> : <FaRegStar key={n} size={size} />))}
    </span>
  );
}
