import React, { useState } from "react";
import { ShoppingBag, Search, Plus, Minus, Trash2, CheckCircle2, Star, Package } from "lucide-react";
import { PRODUCTS } from "../../data/mockData";
import { useAppState } from "../../hooks/useAppState";
import { Order, Product } from "../../types";

export function StorePage() {
  const { cart, orders, addToCart, updateCartQty, removeFromCart, checkoutCart } = useAppState();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"shop" | "cart" | "orders">("shop");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const categories = ["All", "Books", "E-Books", "Templates", "Merchandise"];
  const filtered = PRODUCTS.filter((p) => {
    const matchCat = category === "All" || p.category === category;
    const matchQ = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const cartDetailed = cart
    .map((ci) => {
      const prod = PRODUCTS.find((p) => p.id === ci.productId);
      return prod ? { ...prod, quantity: ci.quantity } : null;
    })
    .filter(Boolean) as Array<Product & { quantity: number }>;

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartTotal = cartDetailed.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <div style={{ padding: "14px 16px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Dr. Joe Store</h1>
          <p style={{ fontSize: 12, color: "var(--ink-secondary)" }}>Books, templates & executive gear</p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            type="button"
            onClick={() => setView(view === "orders" ? "shop" : "orders")}
            className="lux-btn-outline"
            style={{ padding: "8px 10px", fontSize: 11.5 }}
          >
            <Package size={14} /> Orders
          </button>
          <button
            type="button"
            onClick={() => setView(view === "cart" ? "shop" : "cart")}
            className="lux-btn-primary"
            style={{ padding: "8px 11px", fontSize: 11.5 }}
          >
            <ShoppingBag size={14} color="#29b6f6" /> ({cartCount})
          </button>
        </div>
      </div>

      {view === "shop" && (
        <>
          <div style={{ position: "relative" }}>
            <Search size={15} style={{ position: "absolute", left: 12, top: 12, color: "var(--ink-muted)" }} />
            <input
              className="lux-input"
              style={{ paddingLeft: 36 }}
              placeholder="Search books, toolkits, templates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 99,
                  border: "1px solid var(--border-hairline)",
                  background: category === c ? "var(--bg-obsidian)" : "#fff",
                  color: category === c ? "#fff" : "var(--ink-secondary)",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {c}
              </button>
            ))}
          </div>

          {selectedProduct ? (
            <div className="lux-card" style={{ overflow: "hidden" }}>
              <img src={selectedProduct.imageUrl} alt={selectedProduct.name} style={{ width: "100%", height: 170, objectFit: "cover" }} />
              <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="lux-pill lux-pill-blue">{selectedProduct.category}</span>
                  <span style={{ fontSize: 18, fontWeight: 800 }}>${selectedProduct.price}</span>
                </div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{selectedProduct.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{selectedProduct.format}</div>
                <p style={{ fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>
                  {selectedProduct.description}
                </p>
                <ul style={{ paddingLeft: 16, fontSize: 12, lineHeight: 1.6 }}>
                  {selectedProduct.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  <button
                    type="button"
                    className="lux-btn-outline"
                    style={{ flex: 1 }}
                    onClick={() => setSelectedProduct(null)}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="lux-btn-blue"
                    style={{ flex: 2 }}
                    onClick={() => {
                      addToCart(selectedProduct.id);
                      setSelectedProduct(null);
                      setView("cart");
                    }}
                  >
                    Add to Cart · ${selectedProduct.price}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              {filtered.map((p) => (
                <div key={p.id} className="lux-card" style={{ padding: 12, display: "flex", gap: 12 }}>
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    onClick={() => setSelectedProduct(p)}
                    style={{ width: 84, height: 84, borderRadius: 12, objectFit: "cover", cursor: "pointer", flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div onClick={() => setSelectedProduct(p)} style={{ cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--blue-ink)" }}>{p.category}</span>
                        <span style={{ fontSize: 10.5, color: "var(--ink-muted)", display: "inline-flex", alignItems: "center", gap: 2 }}>
                          <Star size={11} color="#0284c7" fill="#0284c7" /> {p.rating}
                        </span>
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 2 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: "var(--ink-muted)" }}>{p.format}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
                      <span style={{ fontSize: 15, fontWeight: 800 }}>${p.price}</span>
                      <button
                        type="button"
                        className="lux-btn-primary"
                        style={{ padding: "6px 11px", fontSize: 11 }}
                        onClick={() => addToCart(p.id)}
                      >
                        <Plus size={12} /> Add
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === "cart" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {lastOrder && (
            <div className="lux-obsidian-card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#7dd3fc", fontWeight: 800, fontSize: 14 }}>
                <CheckCircle2 size={18} /> Order {lastOrder.id} Confirmed (Demo Checkout)
              </div>
              <p style={{ fontSize: 12, color: "#cbd5e1", marginTop: 6 }}>
                Total paid: ${lastOrder.total}. Your digital downloads & order receipt are saved in Order History.
              </p>
            </div>
          )}

          {cartDetailed.length === 0 ? (
            <div className="lux-card" style={{ padding: 24, textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Your cart is empty</div>
              <button type="button" className="lux-btn-blue" style={{ marginTop: 12 }} onClick={() => setView("shop")}>
                Browse Store
              </button>
            </div>
          ) : (
            <>
              {cartDetailed.map((item) => (
                <div key={item.id} className="lux-card" style={{ padding: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>{item.name}</div>
                    <div style={{ fontSize: 12, color: "var(--blue-ink)", fontWeight: 700 }}>${item.price * item.quantity}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button type="button" className="lux-btn-outline" style={{ padding: "5px 7px" }} onClick={() => updateCartQty(item.id, -1)}>
                      <Minus size={12} />
                    </button>
                    <span style={{ fontSize: 12.5, fontWeight: 800, minWidth: 18, textAlign: "center" }}>{item.quantity}</span>
                    <button type="button" className="lux-btn-outline" style={{ padding: "5px 7px" }} onClick={() => updateCartQty(item.id, 1)}>
                      <Plus size={12} />
                    </button>
                    <button type="button" onClick={() => removeFromCart(item.id)} style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", padding: 4 }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}

              <div className="lux-card" style={{ padding: 15 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, marginBottom: 10 }}>
                  <span>Total</span>
                  <span>${cartTotal}</span>
                </div>
                <button
                  type="button"
                  className="lux-btn-blue"
                  style={{ width: "100%" }}
                  onClick={() => {
                    const ord = checkoutCart();
                    if (ord) setLastOrder(ord);
                  }}
                >
                  Complete Simulated Checkout · ${cartTotal}
                </button>
                <div style={{ fontSize: 10.5, color: "var(--ink-muted)", textAlign: "center", marginTop: 6 }}>
                  Demo checkout simulation — no real card is charged.
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {view === "orders" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {orders.map((o) => (
            <div key={o.id} className="lux-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800 }}>
                <span>{o.id}</span>
                <span className="lux-pill lux-pill-success">{o.status}</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-muted)", marginTop: 2 }}>{o.date}</div>
              <div style={{ marginTop: 8, fontSize: 12 }}>
                {o.items.map((i, idx) => (
                  <div key={idx}>
                    {i.quantity}× {i.name} (${i.price * i.quantity})
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800 }}>Total: ${o.total}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
