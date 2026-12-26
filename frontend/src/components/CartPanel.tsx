import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShoppingBag,
  AlertTriangle,
  Clock,
  Plus,
  Minus,
  Trash2,
  Users,
  CheckCircle2,
  Copy,
  Sparkles,
  XCircle,
  Lock,
  LogIn,
  UserPlus,
  Receipt,
  MapPin,
  X,
  Truck,
  History,
  ChevronRight,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Cart, Order, OrderPreview, UserProfile } from '../types';

interface CartPanelProps {
  user: UserProfile | null;
  cart: Cart | null;
  orders: Order[];
  onCartChange: (cart: Cart) => void;
  onOrderPlaced: (order: Order) => void;
  onOrderUpdated: (order: Order) => void;
  onOpenAuth: (mode: 'login' | 'signup', reason?: string) => void;
}

const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const STEP_LABELS: Record<string, string> = {
  PLACED: 'Order Placed',
  ACCEPTED: 'Kitchen Accepted',
  PREPARING: 'Chef Preparing',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
};

export function CartPanel({
  user,
  cart,
  orders,
  onCartChange,
  onOrderPlaced,
  onOrderUpdated,
  onOpenAuth,
}: CartPanelProps) {
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveryTab, setDeliveryTab] = useState<'live' | 'history'>('live');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highValueStep, setHighValueStep] = useState(false);
  const [groupLink, setGroupLink] = useState<{ code: string; share_url: string } | null>(null);
  const [copiedGroup, setCopiedGroup] = useState(false);

  // Guest Gate: Must Sign Up / Log In to order!
  if (!user) {
    return (
      <aside id="live-cart-panel" className="glass-panel rounded-3xl p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FF5A1F]/25 to-[#F5C451]/20 text-[#F5C451]">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="font-editorial mt-4 text-2xl font-bold text-[#FAF3E8]">
          Sign Up to Order
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[#C9B6A2]">
          Browse all 120 kitchens and 3,000 dishes freely. Create an account or log in to add dishes to your cart, chat with Genie, and track live deliveries.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={() => onOpenAuth('signup')}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110"
          >
            <UserPlus className="h-4 w-4" />
            Create Free Account
          </button>
          <button
            onClick={() => onOpenAuth('login')}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-[#FAF3E8] transition hover:border-[#F5C451]"
          >
            <LogIn className="h-4 w-4" />
            Log In
          </button>
        </div>
      </aside>
    );
  }

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));
  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) || activeOrders[0] || orders[0] || null;

  const openDeliveryModal = (orderId?: string, tab: 'live' | 'history' = 'live') => {
    if (orderId) setSelectedOrderId(orderId);
    setDeliveryTab(tab);
    setDeliveryModalOpen(true);
  };

  const handleQty = async (dishId: string, nextQty: number) => {
    setError(null);
    setPreview(null);
    setHighValueStep(false);
    try {
      const res = await api.updateCartQty(dishId, nextQty);
      onCartChange(res.cart);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleClear = async () => {
    setError(null);
    setPreview(null);
    setHighValueStep(false);
    const res = await api.clearCart();
    onCartChange(res.cart);
  };

  const handleOpenPreview = async () => {
    setLoading(true);
    setError(null);
    setHighValueStep(false);
    try {
      const p = await api.previewOrder();
      setPreview(p);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async (confirmHighValue = false) => {
    if (!preview) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.placeOrder(preview.confirmation_id, confirmHighValue);
      setPreview(null);
      setHighValueStep(false);
      onOrderPlaced(res.order);
      setSelectedOrderId(res.order.id);
      const freshCart = await api.getCart();
      onCartChange(freshCart);
    } catch (e: any) {
      if (e.payload?.code === 'HIGH_VALUE_CONFIRMATION_REQUIRED') {
        setHighValueStep(true);
      } else {
        setError(e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async () => {
    setError(null);
    try {
      const g = await api.createGroupOrder(cart?.restaurant?.id);
      setGroupLink({ code: g.code, share_url: g.share_url });
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDeleteGroup = async () => {
    if (!groupLink) return;
    setError(null);
    try {
      await api.deleteGroupOrder(groupLink.code);
    } catch {
      // Even if already removed on server, clear locally
    }
    setGroupLink(null);
    setCopiedGroup(false);
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    setError(null);
    try {
      const res = await api.cancelOrder(orderId);
      onOrderUpdated(res.order);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <>
      <aside className="flex flex-col gap-4">
        {/* Live Cart Panel */}
        <div id="live-cart-panel" className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4.5 w-4.5 text-[#FF5A1F]" />
              <h3 className="font-editorial text-xl font-semibold text-[#FAF3E8]">Your Order</h3>
            </div>
            {cart && !cart.empty && (
              <button
                onClick={handleClear}
                className="inline-flex items-center gap-1 text-xs text-[#A6927E] transition hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {!cart || cart.empty ? (
            <div className="mt-6 rounded-2xl border border-dashed border-white/10 bg-black/20 p-6 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-[#F5C451]/60" />
              <p className="mt-2 text-sm text-[#C9B6A2]">Your bag is empty.</p>
              <p className="mt-1 text-xs text-[#8D7B68]">
                Ask Genie or pick dishes from any of the 120 kitchens.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-[#FAF3E8]">{cart.restaurant?.name}</div>
                  <span className="inline-flex items-center gap-1 text-xs text-[#F5C451]">
                    <Clock className="h-3 w-3" /> ~{cart.eta_minutes}m
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#A6927E]">
                  {cart.restaurant?.city} · {cart.restaurant?.distance_km} km away
                </div>
              </div>

              <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {cart.items.map((item) => (
                  <div
                    key={item.dish_id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[#FAF3E8]">{item.name}</div>
                      <div className="text-[11px] text-[#A6927E]">
                        ₹{item.unit_price} × {item.quantity} ={' '}
                        <span className="font-semibold text-[#F5C451]">₹{item.line_total}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQty(item.dish_id, item.quantity - 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white hover:border-[#FF5A1F]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => handleQty(item.dish_id, item.quantity + 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white hover:border-[#FF5A1F]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#C9B6A2]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₹{cart.subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{cart.delivery_fee === 0 ? 'FREE' : `₹${cart.delivery_fee}`}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span>₹{cart.gst}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-[#FAF3E8]">
                  <span>Total</span>
                  <span className="text-[#F5C451]">₹{cart.total}</span>
                </div>
              </div>

              {/* Opens dedicated Preview Order & Billing Confirmation Modal */}
              <button
                disabled={loading}
                onClick={handleOpenPreview}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Receipt className="h-4 w-4" />
                {loading ? 'Loading Preview...' : 'Preview Order'}
              </button>
            </div>
          )}

          <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
            {!groupLink ? (
              <button
                onClick={handleCreateGroup}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] py-2 text-xs font-medium text-[#D8C7B4] transition hover:border-[#F5C451]/50 hover:text-white"
              >
                <Users className="h-3.5 w-3.5 text-[#F5C451]" />
                Order with Friends (Group Link)
              </button>
            ) : (
              <div className="rounded-xl border border-[#F5C451]/30 bg-black/40 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F5C451]">Group Code: {groupLink.code}</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(groupLink.share_url);
                        setCopiedGroup(true);
                        setTimeout(() => setCopiedGroup(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[#34D399] transition hover:brightness-110"
                    >
                      <Copy className="h-3 w-3" /> {copiedGroup ? 'Copied!' : 'Copy Link'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteGroup}
                      title="Cancel and remove group link"
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 transition hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" /> Cancel
                    </button>
                  </div>
                </div>
                <p className="mt-1 truncate text-[10px] text-[#A6927E]">{groupLink.share_url}</p>
              </div>
            )}

            {/* Always-accessible Live Delivery & Previous Orders Button */}
            <button
              onClick={() => openDeliveryModal(selectedOrder?.id, activeOrders.length > 0 ? 'live' : 'history')}
              className="flex w-full items-center justify-between rounded-full border border-[#F5C451]/30 bg-[#1B140E]/90 px-4 py-2.5 text-xs font-semibold text-[#FAF3E8] transition hover:border-[#F5C451] hover:bg-[#241B12]"
            >
              <span className="inline-flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 text-[#F5C451]" />
                Live Delivery &amp; Orders
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#F5C451]">
                {activeOrders.length > 0 ? `${activeOrders.length} Active` : `${orders.length} Total`}
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </div>

        {/* Compact Live Delivery Quick Card (Clicking opens full delivery details & cancel modal) */}
        {activeOrders.length > 0 && (
          <div className="glass-panel rounded-3xl p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#FAF3E8]">Active Delivery</h3>
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-[#34D399]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399] animate-pulse" />
                Live
              </span>
            </div>
            {activeOrders.slice(0, 2).map((order) => {
              const stepIdx = STEPS.indexOf(order.status as any);
              return (
                <button
                  key={order.id}
                  onClick={() => openDeliveryModal(order.id, 'live')}
                  className="mt-2 block w-full rounded-2xl border border-white/10 bg-black/35 p-3 text-left text-xs transition hover:border-[#F5C451]/60"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#FAF3E8]">{order.restaurant_name}</span>
                    <span className="rounded-full bg-[#FF5A1F]/20 px-2 py-0.5 text-[10px] font-bold text-[#FF8A4C]">
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#A6927E]">
                    <span>₹{order.total} · ETA ~{order.eta_minutes}m</span>
                    <span className="text-[#F5C451]">View Details →</span>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {STEPS.map((s, idx) => (
                      <div
                        key={s}
                        className={`h-1.5 flex-1 rounded-full ${
                          idx <= stepIdx ? 'bg-gradient-to-r from-[#FF5A1F] to-[#F5C451]' : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Preview Order & Billing Confirmation Popup Modal */}
      {preview && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="glass-panel relative w-full max-w-md overflow-hidden rounded-3xl p-6"
          >
            <button
              onClick={() => {
                setPreview(null);
                setHighValueStep(false);
              }}
              className="absolute right-4 top-4 rounded-full border border-white/15 bg-black/60 p-1.5 text-[#FAF3E8] hover:border-[#FF5A1F]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-[#F5C451]">
              <Receipt className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-widest">Order Preview &amp; Bill</span>
            </div>

            <h3 className="font-editorial mt-2 text-3xl font-bold text-[#FAF3E8]">
              {preview.restaurant?.name || cart?.restaurant?.name}
            </h3>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#A6927E]">
              <span className="inline-flex items-center gap-1 text-[#FAF3E8]">
                <MapPin className="h-3.5 w-3.5 text-[#FF5A1F]" />
                {user.address}
              </span>
              <span className="inline-flex items-center gap-1 text-[#F5C451]">
                <Clock className="h-3.5 w-3.5" /> ~{preview.eta_minutes} mins
              </span>
            </div>

            <div className="mt-4 max-h-48 space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-black/40 p-3.5 text-xs">
              {(preview.items || cart?.items || []).map((item: any) => (
                <div key={item.dish_id} className="flex items-center justify-between gap-2">
                  <div className="text-[#FAF3E8]">
                    <span className="font-semibold text-[#F5C451]">{item.quantity}×</span> {item.name}
                  </div>
                  <div className="font-semibold text-[#FAF3E8]">₹{item.line_total}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-[#C9B6A2]">
              <div className="flex justify-between">
                <span>Items Subtotal</span>
                <span>₹{preview.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span>{preview.delivery_fee === 0 ? 'FREE' : `₹${preview.delivery_fee}`}</span>
              </div>
              <div className="flex justify-between">
                <span>Taxes &amp; GST (5%)</span>
                <span>₹{preview.gst}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2.5 text-base font-bold text-[#FAF3E8]">
                <span>To Pay</span>
                <span className="text-[#F5C451]">₹{preview.total}</span>
              </div>
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/60 p-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              {highValueStep || preview.requires_double_confirmation ? (
                <>
                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-2.5 text-[11px] text-amber-200">
                    High-value order above ₹2,000 (<strong>₹{preview.total}</strong>). Please confirm once more to place your order.
                  </div>
                  <button
                    disabled={loading}
                    onClick={() => handlePlaceOrder(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-500 py-3 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-amber-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {loading ? 'Placing Order...' : `Final Confirm & Place Order · ₹${preview.total}`}
                  </button>
                </>
              ) : (
                <button
                  disabled={loading}
                  onClick={() => handlePlaceOrder(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#34D399] py-3 text-xs font-bold uppercase tracking-wider text-[#081A11] shadow-lg transition hover:brightness-110 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {loading ? 'Placing Order...' : `Confirm & Place Order · ₹${preview.total}`}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setHighValueStep(false);
                }}
                className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-[#C9B6A2] transition hover:text-white"
              >
                Go Back &amp; Edit Bag
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Full Live Delivery Details & Previous Orders Modal */}
      {deliveryModalOpen && (
        <div className="fixed inset-0 z-[135] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="glass-panel relative flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF5A1F]/20 text-[#F5C451]">
                  <Truck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-editorial text-2xl font-bold text-[#FAF3E8]">
                    Live Delivery &amp; Order History
                  </h3>
                  <p className="text-[11px] text-[#A6927E]">
                    Track real-time kitchen updates, cancel active orders, or inspect past meals
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDeliveryModalOpen(false)}
                className="rounded-full border border-white/15 bg-black/60 p-2 text-[#FAF3E8] hover:border-[#FF5A1F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-white/10 bg-black/25 px-6 py-3 text-xs">
              <button
                onClick={() => setDeliveryTab('live')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-semibold transition ${
                  deliveryTab === 'live'
                    ? 'bg-[#FF5A1F] text-white'
                    : 'border border-white/10 text-[#C9B6A2] hover:text-white'
                }`}
              >
                <Truck className="h-3.5 w-3.5" />
                Order Details
              </button>
              <button
                onClick={() => setDeliveryTab('history')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-semibold transition ${
                  deliveryTab === 'history'
                    ? 'bg-[#FF5A1F] text-white'
                    : 'border border-white/10 text-[#C9B6A2] hover:text-white'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                Previous Orders ({orders.length})
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 text-xs">
              {orders.length === 0 ? (
                <div className="py-12 text-center text-[#A6927E]">
                  No orders yet. Add dishes to your bag or ask Genie AI to place your first order!
                </div>
              ) : deliveryTab === 'live' && selectedOrder ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-4">
                    <div>
                      <div className="font-mono-code text-[11px] text-[#F5C451]">{selectedOrder.id}</div>
                      <h4 className="font-editorial mt-0.5 text-2xl font-bold text-[#FAF3E8]">
                        {selectedOrder.restaurant_name}
                      </h4>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#A6927E]">
                        <span className="inline-flex items-center gap-1 text-[#FAF3E8]">
                          <MapPin className="h-3 w-3 text-[#FF5A1F]" /> {user.address}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#F5C451]">
                          <Clock className="h-3 w-3" /> ETA ~{selectedOrder.eta_minutes} mins
                        </span>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        selectedOrder.status === 'CANCELLED'
                          ? 'bg-rose-500/20 text-rose-300'
                          : selectedOrder.status === 'DELIVERED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#FF5A1F]/20 text-[#FF8A4C]'
                      }`}
                    >
                      {selectedOrder.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Step-by-Step Live Timeline */}
                  {selectedOrder.status !== 'CANCELLED' && (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                      <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                        Delivery Progress
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {STEPS.map((s, idx) => {
                          const currentIdx = STEPS.indexOf(selectedOrder.status as any);
                          const done = idx <= currentIdx;
                          return (
                            <div key={s} className="space-y-1.5 text-center">
                              <div
                                className={`h-2 rounded-full transition-all duration-500 ${
                                  done
                                    ? 'bg-gradient-to-r from-[#FF5A1F] to-[#F5C451]'
                                    : 'bg-white/10'
                                }`}
                              />
                              <div
                                className={`text-[10px] font-medium ${
                                  done ? 'text-[#FAF3E8]' : 'text-[#8D7B68]'
                                }`}
                              >
                                {STEP_LABELS[s]}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Ordered Items & Billing */}
                  <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
                    <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                      Items &amp; Billing Summary
                    </div>
                    {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 && (
                      <div className="mb-3 space-y-1.5 border-b border-white/10 pb-3">
                        {selectedOrder.items.map((it: any, i: number) => (
                          <div key={i} className="flex justify-between text-[#FAF3E8]">
                            <span>
                              <strong className="text-[#F5C451]">{it.quantity}×</strong> {it.name}
                            </span>
                            <span>₹{it.line_total ?? it.unit_price * it.quantity}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1 text-[#C9B6A2]">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>₹{selectedOrder.subtotal}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delivery Fee</span>
                        <span>{selectedOrder.delivery_fee === 0 ? 'FREE' : `₹${selectedOrder.delivery_fee}`}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>GST (5%)</span>
                        <span>₹{selectedOrder.gst}</span>
                      </div>
                      <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-[#FAF3E8]">
                        <span>Total Paid</span>
                        <span className="text-[#F5C451]">₹{selectedOrder.total}</span>
                      </div>
                    </div>
                  </div>

                  {/* Cancel Order Action */}
                  {['PLACED', 'ACCEPTED', 'PREPARING'].includes(selectedOrder.status) && (
                    <button
                      disabled={cancellingId === selectedOrder.id}
                      onClick={() => handleCancelOrder(selectedOrder.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-rose-500/45 bg-rose-500/15 py-3 text-xs font-bold uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === selectedOrder.id ? 'Cancelling Order...' : 'Cancel This Order'}
                    </button>
                  )}
                </div>
              ) : (
                /* Previous Orders List */
                <div className="space-y-2.5">
                  {orders.map((order) => (
                    <button
                      key={order.id}
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setDeliveryTab('live');
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 p-3.5 text-left transition hover:border-[#F5C451]/60"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#FAF3E8]">{order.restaurant_name}</span>
                          <span className="font-mono-code text-[10px] text-[#A6927E]">{order.id}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#A6927E]">
                          ₹{order.total} · {Array.isArray(order.items) ? `${order.items.length} item(s)` : 'Order'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            order.status === 'CANCELLED'
                              ? 'bg-rose-500/20 text-rose-300'
                              : order.status === 'DELIVERED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-[#FF5A1F]/20 text-[#FF8A4C]'
                          }`}
                        >
                          {order.status.replace(/_/g, ' ')}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#A6927E]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}
