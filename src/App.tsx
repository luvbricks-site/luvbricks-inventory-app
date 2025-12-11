// src/App.tsx
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./App.css";

const API_BASE_URL = "http://localhost:4000";

/* ---------- Types ---------- */

type InventorySummaryItem = {
  productId: number;
  sku: string;
  name: string;
  totalQuantity: number;
};

type ProductLocation = {
  stockItemId: number;
  locationId: number;
  code: string;
  label: string | null;
  quantity: number;
};

type ProductInventory = {
  productId: number;
  sku: string;
  name: string;
  locations: ProductLocation[];
  totalQuantity: number;
};

type RecentAdjustment = {
  id: number;
  createdAt: string;
  sku: string;
  productName: string;
  locationCode: string | null;
  delta: number;
  reason: string;
};

type PendingOrderSummary = {
  id: number;
  orderNumber: string;
  status: string;
  placedAt: string | null;
  totalCents: number;
  itemsCount: number;
  pickedCount: number;
};

type OrderItemDetail = {
  id: number;
  sku: string;
  name: string;
  quantityOrdered: number;
  quantityPicked: number;
};

type OrderAdjustment = {
  id: number;
  createdAt: string;
  sku: string;
  productName: string;
  locationCode: string | null;
  delta: number;
  reason: string;
};

type OrderDetail = {
  id: number;
  orderNumber: string;
  status: string;
  placedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDetail[];
  adjustments: OrderAdjustment[];
};

/* ---------- Component ---------- */

function App() {
  // Summary + selected product
  const [summary, setSummary] = useState<InventorySummaryItem[]>([]);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<ProductInventory | null>(
    null
  );
  const [loadingProduct, setLoadingProduct] = useState(false);

  // Global error banner
  const [error, setError] = useState<string | null>(null);

  // Manual adjust form (for selected product)
  const [adjustDelta, setAdjustDelta] = useState("");
  const [adjustLocationCode, setAdjustLocationCode] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  // Quick adjust / order picking state (by SKU)
  const [quickSku, setQuickSku] = useState("");
  const [quickLocationCode, setQuickLocationCode] = useState("");
  const [quickDelta, setQuickDelta] = useState("");
  const [quickOrderId, setQuickOrderId] = useState("");
  const [quickNote, setQuickNote] = useState("");

  // Pending orders + selected order details
  const [pendingOrders, setPendingOrders] = useState<PendingOrderSummary[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [loadingOrderDetail, setLoadingOrderDetail] = useState(false);

  // Recent adjustments
  const [recentAdjustments, setRecentAdjustments] = useState<RecentAdjustment[]>(
    []
  );
  const [loadingRecent, setLoadingRecent] = useState(false);

  /* ---------- Data loaders ---------- */

  async function loadSummary() {
    try {
      setLoadingSummary(true);
      const res = await fetch(`${API_BASE_URL}/inventory/summary`);
      if (!res.ok) {
        throw new Error(`Failed to load summary (${res.status})`);
      }
      const data: InventorySummaryItem[] = await res.json();
      setSummary(data);
    } catch (err) {
      console.error("Error loading summary", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load summary");
      }
    } finally {
      setLoadingSummary(false);
    }
  }

  async function loadProduct(productId: number) {
    try {
      setLoadingProduct(true);
      setError(null);
      const res = await fetch(
        `${API_BASE_URL}/inventory/product/${productId}`
      );
      if (!res.ok) {
        throw new Error(`Failed to load product (${res.status})`);
      }
      const data: ProductInventory = await res.json();
      setSelectedProduct(data);
    } catch (err) {
      console.error("Error loading product", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load product");
      }
    } finally {
      setLoadingProduct(false);
    }
  }

  async function loadRecentAdjustments() {
  try {
    setLoadingRecent(true);
    const res = await fetch(
      `${API_BASE_URL}/inventory/recent-adjustments?limit=50`
    );

    // If the backend route doesn't exist yet, just treat it as
    // "no adjustments" and don't show a global error.
    if (res.status === 404) {
      setRecentAdjustments([]);
    } else if (!res.ok) {
      throw new Error(`Failed to load adjustments (${res.status})`);
    } else {
      const data: RecentAdjustment[] = await res.json();
      setRecentAdjustments(data);
    }
  } catch (err) {
    console.error("Error loading recent adjustments", err);
    if (err instanceof Error) {
      setError(err.message);
    } else {
      setError("Failed to load recent adjustments");
    }
  } finally {
    setLoadingRecent(false);
  }
}


  async function loadPendingOrders() {
    try {
      setLoadingOrders(true);
      const res = await fetch(`${API_BASE_URL}/orders/pending`);
      if (!res.ok) {
        throw new Error(`Failed to load orders (${res.status})`);
      }
      const data: PendingOrderSummary[] = await res.json();
      setPendingOrders(data);
    } catch (err) {
      console.error("Error loading pending orders", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load pending orders");
      }
    } finally {
      setLoadingOrders(false);
    }
  }

  async function loadOrderByNumber(orderNumber: string) {
    try {
      setLoadingOrderDetail(true);
      const res = await fetch(
        `${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}`
      );
      if (!res.ok) {
        throw new Error(`Failed to load order (${res.status})`);
      }
      const data: OrderDetail = await res.json();
      setSelectedOrder(data);
    } catch (err) {
      console.error("Error loading order detail", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load order");
      }
    } finally {
      setLoadingOrderDetail(false);
    }
  }

  /* ---------- Effects ---------- */

  // Initial load
  useEffect(() => {
    (async () => {
      await loadSummary();
      await loadRecentAdjustments();
      await loadPendingOrders();
    })();
  }, []);

  // Auto-refresh orders + recent adjustments (and selected order) every 5s
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void loadPendingOrders();
      void loadRecentAdjustments();
      if (selectedOrder) {
        void loadOrderByNumber(selectedOrder.orderNumber);
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [selectedOrder]);

  /* ---------- Handlers ---------- */

  // Manual adjustment for selected product
  async function handleAdjustSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedProduct) {
      window.alert("Select a product first.");
      return;
    }

    const deltaInt = Number.parseInt(adjustDelta, 10);
    if (Number.isNaN(deltaInt) || deltaInt === 0) {
      window.alert("Delta must be a non-zero integer.");
      return;
    }

    const locationCode = adjustLocationCode.trim();
    if (!locationCode) {
      window.alert("Location code is required.");
      return;
    }

    const body = {
      productId: selectedProduct.productId,
      locationCode,
      delta: deltaInt,
      reason: adjustReason.trim() || "Manual adjustment",
    };

    try {
      setError(null);
      const res = await fetch(`${API_BASE_URL}/inventory/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Adjust failed (${res.status}): ${text}`);
      }

      // Refresh summary + product + recent adjustments
      await loadSummary();
      await loadProduct(selectedProduct.productId);
      await loadRecentAdjustments();

      setAdjustDelta("");
      // keep location and reason since user might reuse
    } catch (err) {
      console.error("Error posting adjustment", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to apply adjustment");
      }
    }
  }

  // Quick adjust by SKU and order picking
  async function handleQuickAdjustSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const sku = quickSku.trim();
    const locationCode = quickLocationCode.trim();
    const orderNumber = quickOrderId.trim();
    const note = quickNote.trim();

    if (!sku) {
      window.alert("SKU is required.");
      return;
    }
    if (!locationCode) {
      window.alert("Location code is required.");
      return;
    }

    const deltaInt = Number.parseInt(quickDelta, 10);
    if (Number.isNaN(deltaInt) || deltaInt === 0) {
      window.alert("Delta / quantity must be a non-zero integer.");
      return;
    }

    setError(null);

    try {
      if (orderNumber) {
        // ORDER PICK FLOW: send to /orders/pick
        const quantity = Math.abs(deltaInt);
        const body = {
          orderNumber,
          sku,
          locationCode,
          quantity,
          note: note || "Picked via quick SKU panel",
        };

        const res = await fetch(`${API_BASE_URL}/orders/pick`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Order pick failed (${res.status}): ${text}`);
        }

        // refresh related stuff
        await loadSummary();
        await loadRecentAdjustments();
        await loadPendingOrders();
        if (selectedOrder && selectedOrder.orderNumber === orderNumber) {
          await loadOrderByNumber(orderNumber);
        }
      } else {
        // SIMPLE QUICK ADJUST FLOW: look up product from summary by SKU
        const match = summary.find(
          (item) => item.sku.toUpperCase() === sku.toUpperCase()
        );
        if (!match) {
          window.alert("SKU not found in current inventory summary.");
          return;
        }

        const body = {
          productId: match.productId,
          locationCode,
          delta: deltaInt,
          reason: note || "Quick adjust by SKU",
        };

        const res = await fetch(`${API_BASE_URL}/inventory/adjust`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Quick adjust failed (${res.status}): ${text}`);
        }

        await loadSummary();
        await loadRecentAdjustments();
        if (selectedProduct && selectedProduct.productId === match.productId) {
          await loadProduct(selectedProduct.productId);
        }
      }

      // keep inputs except maybe delta (common to change)
      setQuickDelta("");
    } catch (err) {
      console.error("Error in quick adjust / pick", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Quick adjust / pick failed");
      }
    }
  }

  /* ---------- Render ---------- */

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* Left column */}
      <div
        style={{
          flex: "0 0 40%",
          borderRight: "1px solid #ddd",
          padding: "1rem 1.25rem",
        }}
      >
        <h1 style={{ marginTop: 0, marginBottom: "0.25rem" }}>
          LuvBricks Inventory
        </h1>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "#666" }}>
          Backend: {API_BASE_URL}
        </p>

        {error && (
          <p style={{ color: "red", marginTop: "0.5rem" }}>Error: {error}</p>
        )}

        <h2 style={{ marginTop: "1.25rem" }}>Inventory summary</h2>
        {loadingSummary ? (
          <p>Loading inventory…</p>
        ) : summary.length === 0 ? (
          <p style={{ fontStyle: "italic" }}>No products found.</p>
        ) : (
          <table
            style={{
              width: "100%",
              fontSize: "0.9rem",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>SKU</th>
                <th style={{ textAlign: "left" }}>Name</th>
                <th style={{ textAlign: "right" }}>Total Qty</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((item) => (
                <tr
                  key={item.productId}
                  style={{
                    cursor: "pointer",
                    backgroundColor:
                      selectedProduct &&
                      selectedProduct.productId === item.productId
                        ? "#eef2ff"
                        : "transparent",
                  }}
                  onClick={() => {
                    void loadProduct(item.productId);
                  }}
                >
                  <td>{item.sku}</td>
                  <td>{item.name}</td>
                  <td style={{ textAlign: "right" }}>{item.totalQuantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Manual adjustment for selected product */}
        <h2 style={{ marginTop: "1.5rem" }}>Adjust selected product</h2>
        {!selectedProduct ? (
          <p style={{ fontStyle: "italic" }}>
            Select a product from the table above to adjust its stock.
          </p>
        ) : (
          <form onSubmit={handleAdjustSubmit}>
            <p style={{ marginTop: 0 }}>
              <strong>{selectedProduct.sku}</strong> — {selectedProduct.name}
            </p>
            <div style={{ marginBottom: "0.5rem" }}>
              <label>
                Location code:
                <input
                  type="text"
                  value={adjustLocationCode}
                  onChange={(e) => setAdjustLocationCode(e.target.value)}
                  style={{ marginLeft: "0.5rem", width: "8rem" }}
                />
              </label>
            </div>
            <div style={{ marginBottom: "0.5rem" }}>
              <label>
                Delta:
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  style={{ marginLeft: "0.5rem", width: "6rem" }}
                />
              </label>
              <span style={{ marginLeft: "0.5rem", fontSize: "0.8rem" }}>
                (e.g. 5 or -2)
              </span>
            </div>
            <div style={{ marginBottom: "0.5rem" }}>
              <label>
                Reason:
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  style={{ marginLeft: "0.5rem", width: "70%" }}
                  placeholder="e.g. cycle count correction"
                />
              </label>
            </div>
            <button type="submit">Apply adjustment</button>
          </form>
        )}

        {/* Quick adjust / order pick by SKU */}
        <h2 style={{ marginTop: "1.75rem" }}>Quick adjust / pick by SKU</h2>
        <form onSubmit={handleQuickAdjustSubmit}>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              SKU:
              <input
                type="text"
                value={quickSku}
                onChange={(e) => setQuickSku(e.target.value)}
                style={{ marginLeft: "0.5rem", width: "8rem" }}
              />
            </label>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Location:
              <input
                type="text"
                value={quickLocationCode}
                onChange={(e) => setQuickLocationCode(e.target.value)}
                style={{ marginLeft: "0.5rem", width: "8rem" }}
              />
            </label>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Delta / Qty:
              <input
                type="number"
                value={quickDelta}
                onChange={(e) => setQuickDelta(e.target.value)}
                style={{ marginLeft: "0.5rem", width: "6rem" }}
              />
            </label>
            <span style={{ marginLeft: "0.5rem", fontSize: "0.8rem" }}>
              For order picking you can enter 2 (or -2) for qty.
            </span>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Order # (optional):
              <input
                type="text"
                value={quickOrderId}
                onChange={(e) => setQuickOrderId(e.target.value)}
                style={{ marginLeft: "0.5rem", width: "8rem" }}
                placeholder="e.g. 1001"
              />
            </label>
          </div>
          <div style={{ marginBottom: "0.75rem" }}>
            <label>
              Note:
              <input
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                style={{ marginLeft: "0.5rem", width: "70%" }}
                placeholder="Reason or picker note"
              />
            </label>
          </div>
          <button type="submit">
            {quickOrderId.trim()
              ? "Pick for order & adjust stock"
              : "Quick adjust stock"}
          </button>
        </form>

        {/* Pending orders list */}
        <h2 style={{ marginTop: "1.75rem" }}>Pending orders</h2>
        {loadingOrders ? (
          <p>Loading pending orders…</p>
        ) : pendingOrders.length === 0 ? (
          <p style={{ fontStyle: "italic" }}>No pending orders.</p>
        ) : (
          <table
            style={{
              width: "100%",
              fontSize: "0.9rem",
              marginTop: "0.25rem",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>Order #</th>
                <th style={{ textAlign: "left" }}>Status</th>
                <th style={{ textAlign: "right" }}>Items</th>
                <th style={{ textAlign: "right" }}>Picked</th>
                <th style={{ textAlign: "right" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {pendingOrders.map((o) => (
                <tr
                  key={o.id}
                  style={{
                    cursor: "pointer",
                    backgroundColor:
                      selectedOrder && selectedOrder.id === o.id
                        ? "#eef2ff"
                        : "transparent",
                  }}
                  onClick={() => {
                    void loadOrderByNumber(o.orderNumber);
                  }}
                >
                  <td>{o.orderNumber}</td>
                  <td>{o.status}</td>
                  <td style={{ textAlign: "right" }}>{o.itemsCount}</td>
                  <td style={{ textAlign: "right" }}>{o.pickedCount}</td>
                  <td style={{ textAlign: "right" }}>
                    ${(o.totalCents / 100).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Right column */}
      <div
        style={{
          flex: "1 1 auto",
          padding: "1rem 1.25rem",
          overflowY: "auto",
        }}
      >
        {/* Selected product locations */}
        <h2 style={{ marginTop: 0 }}>Product locations</h2>
        {loadingProduct ? (
          <p>Loading product inventory…</p>
        ) : !selectedProduct ? (
          <p style={{ fontStyle: "italic" }}>
            Select a product on the left to view its locations.
          </p>
        ) : selectedProduct.locations.length === 0 ? (
          <p>No stock items found for this product.</p>
        ) : (
          <>
            <p>
              <strong>
                {selectedProduct.sku} — {selectedProduct.name}
              </strong>
              <span style={{ marginLeft: "0.75rem" }}>
                Total qty: {selectedProduct.totalQuantity}
              </span>
            </p>
            <table
              style={{
                width: "100%",
                fontSize: "0.9rem",
                borderCollapse: "collapse",
              }}
            >
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Location</th>
                  <th style={{ textAlign: "left" }}>Label</th>
                  <th style={{ textAlign: "right" }}>Qty</th>
                </tr>
              </thead>
              <tbody>
                {selectedProduct.locations.map((loc) => (
                  <tr key={loc.stockItemId}>
                    <td>{loc.code}</td>
                    <td>{loc.label ?? ""}</td>
                    <td style={{ textAlign: "right" }}>{loc.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* Order details */}
        <h2 style={{ marginTop: "2rem" }}>Order details</h2>
        {loadingOrderDetail ? (
          <p>Loading order…</p>
        ) : !selectedOrder ? (
          <p style={{ fontStyle: "italic" }}>
            Select an order in the "Pending orders" list to view details.
          </p>
        ) : (
          <div style={{ marginTop: "0.5rem" }}>
            <p>
              <strong>Order #:</strong> {selectedOrder.orderNumber}
              <span style={{ marginLeft: "0.75rem" }}>
                <strong>Status:</strong> {selectedOrder.status}
              </span>
            </p>
            <p style={{ fontSize: "0.85rem", color: "#555" }}>
              Placed:{" "}
              {selectedOrder.placedAt
                ? new Date(selectedOrder.placedAt).toLocaleString()
                : "—"}
            </p>

            <h3 style={{ marginTop: "0.5rem" }}>Items</h3>
            {selectedOrder.items.length === 0 ? (
              <p style={{ fontStyle: "italic" }}>No items on this order.</p>
            ) : (
              <table
                style={{
                  width: "100%",
                  fontSize: "0.9rem",
                  borderCollapse: "collapse",
                }}
              >
                <thead>
                  <tr>
                    <th style={{ textAlign: "left" }}>SKU</th>
                    <th style={{ textAlign: "left" }}>Name</th>
                    <th style={{ textAlign: "right" }}>Ordered</th>
                    <th style={{ textAlign: "right" }}>Picked</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.sku}</td>
                      <td>{item.name}</td>
                      <td style={{ textAlign: "right" }}>
                        {item.quantityOrdered}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {item.quantityPicked}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h3 style={{ marginTop: "1rem" }}>Order adjustments</h3>
            {selectedOrder.adjustments.length === 0 ? (
              <p style={{ fontStyle: "italic" }}>
                No inventory adjustments linked to this order yet.
              </p>
            ) : (
              <ul
                style={{
                  maxHeight: "160px",
                  overflowY: "auto",
                  paddingLeft: "1.1rem",
                  fontSize: "0.85rem",
                }}
              >
                {selectedOrder.adjustments.map((adj) => (
                  <li key={adj.id}>
                    {new Date(adj.createdAt).toLocaleTimeString()} –{" "}
                    {adj.delta > 0 ? `+${adj.delta}` : adj.delta} at{" "}
                    {adj.locationCode ?? "unknown"} ({adj.sku}) – {adj.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Recent adjustments feed */}
        <h2 style={{ marginTop: "2rem" }}>Recent adjustments</h2>
        {loadingRecent ? (
          <p>Loading recent adjustments…</p>
        ) : recentAdjustments.length === 0 ? (
          <p style={{ fontStyle: "italic" }}>No adjustments recorded yet.</p>
        ) : (
          <ul
            style={{
              maxHeight: "200px",
              overflowY: "auto",
              paddingLeft: "1.1rem",
              fontSize: "0.85rem",
            }}
          >
            {recentAdjustments.map((adj) => (
              <li key={adj.id}>
                {new Date(adj.createdAt).toLocaleTimeString()} –{" "}
                {adj.delta > 0 ? `+${adj.delta}` : adj.delta} {adj.sku} at{" "}
                {adj.locationCode ?? "unknown"} – {adj.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default App;
