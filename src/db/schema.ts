import { sql } from "drizzle-orm";
import {
  boolean, check, customType, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, serial, text, timestamp,
  uniqueIndex, uuid, type AnyPgColumn,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

/* ---------- Accounts (tables used by Better Auth) ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("customer"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: at("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.identifier)]);

/** Counters for our own limits and, through Better Auth, for sign-in attempts. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: customType<{ data: number; driverData: string }>({
    dataType: () => "bigint",
    fromDriver: Number,
  })("last_request").notNull(),
});

/** A link that turns the account of whoever opens it into a staff account, once. It is deleted when it is used. */
export const staffInvites = pgTable("staff_invites", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
}).enableRLS();

/* ---------- Suppliers and expenses, only for the owner ---------- */

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Like the phone of an order: 2547XXXXXXXX. */
  phone: text("phone").notNull().default(""),
  place: text("place").notNull().default(""),
  notes: text("notes").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}).enableRLS();

/**
 * Stock bought from a supplier. It shows what was spent and what is still owed. It is not taken off the profit,
 * because the buying cost of each sold piece already is.
 */
export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  boughtOn: date("bought_on").notNull(),
  what: text("what").notNull(),
  pieces: integer("pieces"),
  amount: integer("amount").notNull(),
  paid: integer("paid").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [
  index().on(t.supplierId, t.boughtOn),
  check("purchase_pieces_positive", sql`${t.pieces} > 0`),
  check("purchase_paid_range", sql`${t.amount} > 0 and ${t.paid} between 0 and ${t.amount}`),
]).enableRLS();

/** Running costs such as rent. They are taken off the profit on the day they were paid. */
export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  /** A key of `expenseCategories` in src/lib/expenses.ts. */
  category: text("category").notNull(),
  amount: integer("amount").notNull(),
  spentOn: date("spent_on").notNull(),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.spentOn), check("expense_positive", sql`${t.amount} > 0`)]).enableRLS();

/* ---------- Catalogue ---------- */

export const departmentEnum = pgEnum("department", ["women", "men", "kids", "unisex"]);
export const conditionEnum = pgEnum("condition", ["new", "excellent", "good", "fair"]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  brand: text("brand"),
  categoryId: integer("category_id").notNull().references(() => categories.id),
  department: departmentEnum("department").notNull(),
  condition: conditionEnum("condition").notNull(),
  price: integer("price").notNull(),
  /** The earlier price. When it is above `price`, the product shows as on sale. */
  compareAtPrice: integer("compare_at_price"),
  /** What the shop paid for one piece. Only for the admin: null means not filled in yet. Never send it to the shop pages. */
  cost: integer("cost"),
  /** The cost is a guess, not what was really paid. Saving a cost in the admin clears this. */
  costEstimated: boolean("cost_estimated").notNull().default(false),
  /** Who the piece was bought from. Like the cost, only for the owner. */
  supplierId: integer("supplier_id").references(() => suppliers.id),
  images: jsonb("images").$type<string[]>().notNull().default([]),
  /** Which photo shows each colour, for example { "Navy": "/media/…" }. The photos are also in `images`. */
  colourImages: jsonb("colour_images").$type<Record<string, string>>().notNull().default({}),
  active: boolean("active").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  ratingAverage: real("rating_average").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.categoryId), index().on(t.supplierId), index().on(t.active, t.createdAt), check("price_positive", sql`${t.price} > 0`), check("cost_not_negative", sql`${t.cost} >= 0`)]);

export const variants = pgTable("variants", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  size: text("size").notNull().default("One size"),
  colour: text("colour").notNull().default(""),
  sku: text("sku").notNull().unique(),
  stock: integer("stock").notNull().default(0),
  archived: boolean("archived").notNull().default(false),
}, (t) => [
  uniqueIndex("variant_options").on(t.productId, t.size, t.colour),
  check("stock_not_negative", sql`${t.stock} >= 0`),
]);

export const stockMovements = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  variantId: integer("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: text("reason").notNull(),
  orderId: uuid("order_id"),
  userId: text("user_id"),
  createdAt: createdAt(),
}, (t) => [index().on(t.variantId, t.createdAt)]);

export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  data: bytea("data").notNull(),
  createdAt: createdAt(),
});

/* ---------- Cart and wish list ---------- */

export const carts = pgTable("carts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").unique().references(() => user.id, { onDelete: "cascade" }),
  promoCode: text("promo_code"),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const cartItems = pgTable("cart_items", {
  cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  variantId: integer("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  addedAt: at("added_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.cartId, t.variantId] }), check("quantity_positive", sql`${t.quantity} > 0`)]);

export const wishlistItems = pgTable("wishlist_items", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] })]);

/* ---------- Promotions ---------- */

export const promoTypeEnum = pgEnum("promo_type", ["percent", "fixed", "free_delivery"]);

export const promotions = pgTable("promotions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  type: promoTypeEnum("type").notNull(),
  value: integer("value").notNull().default(0),
  minSubtotal: integer("min_subtotal").notNull().default(0),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  startsAt: at("starts_at"),
  endsAt: at("ends_at"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const bannerKindEnum = pgEnum("banner_kind", ["bar", "popup"]);

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  kind: bannerKindEnum("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  linkLabel: text("link_label"),
  linkHref: text("link_href"),
  /** Pop-ups only: show an email box that signs the visitor up to the newsletter. */
  collectEmail: boolean("collect_email").notNull().default(false),
  startsAt: at("starts_at"),
  endsAt: at("ends_at"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

/* ---------- Orders and payments ---------- */

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment", "paid", "packed", "shipped", "delivered", "cancelled",
]);

export const orderChannelEnum = pgEnum("order_channel", ["online", "in_person"]);

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: serial("number").notNull().unique(),
  /** Unguessable part of the order link, so guests can follow an order without an account. */
  token: text("token").notNull().unique(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  /** In-person sales are typed in by an admin. They have no delivery, and often no name, email or phone. */
  channel: orderChannelEnum("channel").notNull().default("online"),
  status: orderStatusEnum("status").notNull().default("pending_payment"),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  otherPhone: text("other_phone").notNull().default(""),
  delivery: text("delivery").notNull(),
  address: text("address").notNull().default(""),
  notes: text("notes").notNull().default(""),
  subtotal: integer("subtotal").notNull(),
  discount: integer("discount").notNull().default(0),
  deliveryFee: integer("delivery_fee").notNull(),
  total: integer("total").notNull(),
  promoCode: text("promo_code"),
  courier: text("courier"),
  /** For the customer to call while the order is on the way. Like `phone`: 2547XXXXXXXX. */
  riderPhone: text("rider_phone"),
  /** Made by the shop, unless the courier gave its own. */
  trackingNumber: text("tracking_number"),
  /** Money was received that should go back to the customer. */
  refundDue: boolean("refund_due").notNull().default(false),
  confirmationSentAt: at("confirmation_sent_at"),
  paidAt: at("paid_at"),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId), index().on(t.status, t.expiresAt), index().on(t.paidAt)]);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  size: text("size").notNull(),
  colour: text("colour").notNull(),
  image: text("image"),
  price: integer("price").notNull(),
  /** The buying cost of one piece when it was sold, so later changes do not rewrite old profit. Null means unknown. */
  cost: integer("cost"),
  /** Copied from the product. The real cost replaces an estimate on past sales too. */
  costEstimated: boolean("cost_estimated").notNull().default(false),
  quantity: integer("quantity").notNull(),
}, (t) => [index().on(t.orderId), index().on(t.productId)]);

export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: orderStatusEnum("status").notNull(),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.orderId)]);

export const paymentProviderEnum = pgEnum("payment_provider", ["mpesa", "card", "demo", "cash"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "succeeded", "failed"]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  provider: paymentProviderEnum("provider").notNull(),
  /** The Paystack transaction reference, which is the id of this row, or the CheckoutRequestID from Safaricom. */
  reference: text("reference").notNull().unique(),
  status: paymentStatusEnum("status").notNull().default("pending"),
  amount: integer("amount").notNull(),
  receipt: text("receipt"),
  message: text("message"),
  checkedAt: at("checked_at"),
  /** When an admin gave this money back. */
  refundedAt: at("refunded_at"),
  createdAt: createdAt(),
}, (t) => [index().on(t.orderId), index().on(t.createdAt)]);

/* ---------- Reviews, newsletter, messages, audit ---------- */

export const reviewStatusEnum = pgEnum("review_status", ["pending", "published", "hidden"]);

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  body: text("body").notNull(),
  status: reviewStatusEnum("status").notNull().default("pending"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("one_review_per_customer").on(t.productId, t.userId),
  check("rating_range", sql`${t.rating} between 1 and 5`),
]);

/** Comments and questions about a product. A reply belongs to a review or to a first-level comment, and replies have no replies. */
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reviewId: integer("review_id").references(() => reviews.id, { onDelete: "cascade" }),
  parentId: integer("parent_id").references((): AnyPgColumn => comments.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  status: reviewStatusEnum("status").notNull().default("pending"),
  createdAt: createdAt(),
}, (t) => [
  index().on(t.productId, t.status), index().on(t.reviewId), index().on(t.parentId),
  check("one_parent", sql`${t.reviewId} is null or ${t.parentId} is null`),
]).enableRLS();

/** How a customer found the whole order: ordering, delivery and service. Only the shop sees it. One per order, by whoever has its link. */
export const orderRatings = pgTable("order_ratings", {
  orderId: uuid("order_id").primaryKey().references(() => orders.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  body: text("body").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index().on(t.createdAt), check("order_rating_range", sql`${t.rating} between 1 and 5`)]).enableRLS();

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  token: text("token").notNull().unique(),
  confirmedAt: at("confirmed_at"),
  unsubscribedAt: at("unsubscribed_at"),
  createdAt: createdAt(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  handled: boolean("handled").notNull().default(false),
  createdAt: createdAt(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  createdAt: createdAt(),
});
