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
  // New fields for reorder alerts – marked optional so it still works
  // even if the backend hasn’t been fully updated yet.
  reorderPoint?: number | null;
  lowStock?: boolean;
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
    null,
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
    [],
  );
  const [loadingRecent, setLoadingRecent] = useState(false);

  // Reorder-point editing (per productId)
  const [reorderDrafts, setReorderDrafts] = useState<Record<number, string>>({});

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

      // Seed the editable reorder point inputs from the backend values
      const drafts: Record<number, string> = {};
      for (const item of data) {
        if (item.reorderPoint !== undefined && item.reorderPoint !== null) {
          drafts[item.productId] = String(item.reorderPoint);
        } else {
          drafts[item.productId] = "";
        }
      }
      setReorderDrafts(drafts);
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
      const res = await fetch(`${API_BASE_URL}/inventory/product/${productId}`);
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
        `${API_BASE_URL}/inventory/recent-adjustments?limit=50`,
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
        `${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}`,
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
  async function handleAdjustSubmit(e: FormEvent) {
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

      setAdjustDelta(""); // keep location and reason since user might reuse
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
  async function handleQuickAdjustSubmit(e: FormEvent) {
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
          (item) => item.sku.toUpperCase() === sku.toUpperCase(),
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

  // Save a single product's reorder point
  async function handleSaveReorderPoint(productId: number) {
    const draft = (reorderDrafts[productId] ?? "").trim();

    const reorderPoint =
      draft === "" ? null : Number.parseInt(reorderDrafts[productId] ?? "", 10);

    if (draft !== "" && (reorderPoint === null || Number.isNaN(reorderPoint))) {
      window.alert("Reorder point must be a non-negative integer or blank.");
      return;
    }

    if (reorderPoint !== null && reorderPoint < 0) {
      window.alert("Reorder point cannot be negative.");
      return;
    }

    try {
      setError(null);

      const res = await fetch(`${API_BASE_URL}/inventory/reorder-point`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, reorderPoint }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to save reorder point (${res.status}): ${text}`);
      }

      await loadSummary(); // refresh thresholds + low-stock flags
    } catch (err) {
      console.error("Error saving reorder point", err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to save reorder point");
      }
    }
  }

  /* ---------- Derived values ---------- */

  const lowStockCount = summary.filter((item) => {
    const threshold =
      item.reorderPoint !== undefined ? item.reorderPoint : null;
    if (threshold === null || threshold === undefined) return false;
    const isLow =
      item.lowStock !== undefined
        ? item.lowStock
        : item.totalQuantity <= threshold;
    return isLow;
  }).length;

  /* ---------- Render ---------- */

  return (
    <div
      style={{
        padding: "1.5rem",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        backgroundColor: "#020617",
        color: "#e5e7eb",
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: "1rem",
        }}
      >
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>
          LuvBricks Inventory
        </h1>
        <span style={{ fontSize: "0.875rem", color: "#9ca3af" }}>
          Backend: {API_BASE_URL}
        </span>
      </header>

      {/* Global error */}
      {error && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            borderRadius: "0.75rem",
            backgroundColor: "#7f1d1d",
            color: "#fee2e2",
          }}
        >
          <strong style={{ marginRight: "0.5rem" }}>Error:</strong>
          {error}
        </div>
      )}

      {/* Low-stock alert banner */}
      {lowStockCount > 0 && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            borderRadius: "0.75rem",
            backgroundColor: "#451a03",
            color: "#fed7aa",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>
            ⚠️ {lowStockCount} product
            {lowStockCount === 1 ? "" : "s"} at or below reorder point.
          </span>
          <span style={{ fontSize: "0.8rem", opacity: 0.9 }}>
            Update thresholds in the table to tweak when alerts fire.
          </span>
        </div>
      )}

      {/* Two-column layout */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
          gap: "1.5rem",
          alignItems: "flex-start",
        }}
      >
        {/* LEFT COLUMN */}
        <div>
          {/* Inventory summary */}
          <section
            style={{
              marginBottom: "1.5rem",
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.1rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Inventory summary
            </h2>

            {loadingSummary ? (
              <div>Loading inventory…</div>
            ) : summary.length === 0 ? (
              <div>No products found.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.875rem",
                  }}
                >
                  <thead>
                    <tr style={{ textAlign: "left" }}>
                      <th style={{ padding: "0.35rem 0.5rem" }}>SKU</th>
                      <th style={{ padding: "0.35rem 0.5rem" }}>Name</th>
                      <th
                        style={{
                          padding: "0.35rem 0.5rem",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Total qty
                      </th>
                      <th
                        style={{
                          padding: "0.35rem 0.5rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Reorder point
                      </th>
                      <th style={{ padding: "0.35rem 0.5rem" }} />
                      <th
                        style={{
                          padding: "0.35rem 0.5rem",
                          textAlign: "center",
                        }}
                      >
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.map((item) => {
                      const threshold =
                        item.reorderPoint !== undefined
                          ? item.reorderPoint
                          : null;
                      const isLow =
                        threshold !== null && threshold !== undefined
                          ? item.lowStock ?? item.totalQuantity <= threshold
                          : false;
                      const isSelected =
                        selectedProduct?.productId === item.productId;
                      const draftValue =
                        reorderDrafts[item.productId] ?? "";

                      return (
                        <tr
                          key={item.productId}
                          onClick={() => {
                            void loadProduct(item.productId);
                          }}
                          style={{
                            cursor: "pointer",
                            backgroundColor: isSelected
                              ? "#0f172a"
                              : isLow
                              ? "#451a03"
                              : "transparent",
                          }}
                        >
                          <td style={{ padding: "0.35rem 0.5rem" }}>
                            <span
                              style={{
                                fontFamily: "monospace",
                                fontSize: "0.8rem",
                              }}
                            >
                              {item.sku}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "0.35rem 0.5rem",
                              maxWidth: "260px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.name}
                          </td>
                          <td
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "right",
                            }}
                          >
                            {item.totalQuantity}
                          </td>
                          <td style={{ padding: "0.35rem 0.5rem" }}>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={draftValue}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                setReorderDrafts((prev) => ({
                                  ...prev,
                                  [item.productId]: e.target.value,
                                }))
                              }
                              style={{
                                width: "4rem",
                                fontSize: "0.8rem",
                                padding: "0.15rem 0.25rem",
                                borderRadius: "0.375rem",
                                border: "1px solid #4b5563",
                                backgroundColor: "#020617",
                                color: "#e5e7eb",
                              }}
                            />
                          </td>
                          <td style={{ padding: "0.35rem 0.5rem" }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSaveReorderPoint(item.productId);
                              }}
                              style={{
                                fontSize: "0.75rem",
                                padding: "0.2rem 0.55rem",
                                borderRadius: "999px",
                                border: "none",
                                backgroundColor: "#22c55e",
                                color: "#022c22",
                                fontWeight: 600,
                              }}
                            >
                              Save
                            </button>
                          </td>
                          <td
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "center",
                            }}
                          >
                            {threshold == null ? (
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  color: "#9ca3af",
                                }}
                              >
                                No threshold
                              </span>
                            ) : isLow ? (
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  fontWeight: 600,
                                  color: "#fed7aa",
                                }}
                              >
                                Low
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: "0.75rem",
                                  color: "#bbf7d0",
                                }}
                              >
                                OK
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Manual adjustment for selected product */}
          <section
            style={{
              marginBottom: "1.5rem",
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Adjust selected product
            </h2>

            {!selectedProduct ? (
              <p>Select a product from the table above to adjust its stock.</p>
            ) : (
              <form onSubmit={handleAdjustSubmit}>
                <div
                  style={{
                    marginBottom: "0.5rem",
                    fontSize: "0.9rem",
                  }}
                >
                  <strong>{selectedProduct.sku}</strong> —{" "}
                  {selectedProduct.name}
                </div>

                <div style={{ marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                  <label>
                    Location code:
                    <input
                      value={adjustLocationCode}
                      onChange={(e) => setAdjustLocationCode(e.target.value)}
                      style={{
                        marginLeft: "0.5rem",
                        width: "8rem",
                        padding: "0.25rem 0.4rem",
                        borderRadius: "0.375rem",
                        border: "1px solid #4b5563",
                        backgroundColor: "#020617",
                        color: "#e5e7eb",
                      }}
                    />
                  </label>
                </div>

                <div style={{ marginBottom: "0.5rem", fontSize: "0.85rem" }}>
                  <label>
                    Delta:
                    <input
                      value={adjustDelta}
                      onChange={(e) => setAdjustDelta(e.target.value)}
                      style={{
                        marginLeft: "0.5rem",
                        width: "6rem",
                        padding: "0.25rem 0.4rem",
                        borderRadius: "0.375rem",
                        border: "1px solid #4b5563",
                        backgroundColor: "#020617",
                        color: "#e5e7eb",
                      }}
                    />{" "}
                    <span style={{ color: "#9ca3af" }}>(e.g. 5 or -2)</span>
                  </label>
                </div>

                <div style={{ marginBottom: "0.75rem", fontSize: "0.85rem" }}>
                  <label>
                    Reason:
                    <input
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      style={{
                        marginLeft: "0.5rem",
                        width: "70%",
                        padding: "0.25rem 0.4rem",
                        borderRadius: "0.375rem",
                        border: "1px solid #4b5563",
                        backgroundColor: "#020617",
                        color: "#e5e7eb",
                      }}
                      placeholder="e.g. cycle count correction"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  style={{
                    padding: "0.4rem 0.9rem",
                    borderRadius: "999px",
                    border: "none",
                    backgroundColor: "#38bdf8",
                    color: "#0b1120",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                  }}
                >
                  Apply adjustment
                </button>
              </form>
            )}
          </section>

          {/* Quick adjust / order pick by SKU */}
          <section
            style={{
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Quick adjust / pick by SKU
            </h2>

            <form onSubmit={handleQuickAdjustSubmit}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem 0.75rem",
                  fontSize: "0.85rem",
                  marginBottom: "0.75rem",
                }}
              >
                <label>
                  SKU:
                  <input
                    value={quickSku}
                    onChange={(e) => setQuickSku(e.target.value)}
                    style={{
                      marginLeft: "0.5rem",
                      width: "8rem",
                      padding: "0.25rem 0.4rem",
                      borderRadius: "0.375rem",
                      border: "1px solid #4b5563",
                      backgroundColor: "#020617",
                      color: "#e5e7eb",
                    }}
                  />
                </label>

                <label>
                  Location:
                  <input
                    value={quickLocationCode}
                    onChange={(e) => setQuickLocationCode(e.target.value)}
                    style={{
                      marginLeft: "0.5rem",
                      width: "8rem",
                      padding: "0.25rem 0.4rem",
                      borderRadius: "0.375rem",
                      border: "1px solid #4b5563",
                      backgroundColor: "#020617",
                      color: "#e5e7eb",
                    }}
                  />
                </label>

                <label>
                  Delta / Qty:
                  <input
                    value={quickDelta}
                    onChange={(e) => setQuickDelta(e.target.value)}
                    style={{
                      marginLeft: "0.5rem",
                      width: "6rem",
                      padding: "0.25rem 0.4rem",
                      borderRadius: "0.375rem",
                      border: "1px solid #4b5563",
                      backgroundColor: "#020617",
                      color: "#e5e7eb",
                    }}
                  />
                </label>

                <span style={{ color: "#9ca3af" }}>
                  For order picking you can enter 2 (or -2) for qty.
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem 0.75rem",
                  fontSize: "0.85rem",
                  marginBottom: "0.75rem",
                }}
              >
                <label>
                  Order # (optional):
                  <input
                    value={quickOrderId}
                    onChange={(e) => setQuickOrderId(e.target.value)}
                    style={{
                      marginLeft: "0.5rem",
                      width: "8rem",
                      padding: "0.25rem 0.4rem",
                      borderRadius: "0.375rem",
                      border: "1px solid #4b5563",
                      backgroundColor: "#020617",
                      color: "#e5e7eb",
                    }}
                    placeholder="e.g. 1001"
                  />
                </label>

                <label style={{ flex: 1, minWidth: "200px" }}>
                  Note:
                  <input
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    style={{
                      marginLeft: "0.5rem",
                      width: "100%",
                      padding: "0.25rem 0.4rem",
                      borderRadius: "0.375rem",
                      border: "1px solid #4b5563",
                      backgroundColor: "#020617",
                      color: "#e5e7eb",
                    }}
                    placeholder="Reason or picker note"
                  />
                </label>
              </div>

              <button
                type="submit"
                style={{
                  padding: "0.4rem 0.9rem",
                  borderRadius: "999px",
                  border: "none",
                  backgroundColor: "#22c55e",
                  color: "#022c22",
                  fontWeight: 600,
                  fontSize: "0.85rem",
                }}
              >
                {quickOrderId.trim()
                  ? "Pick for order & adjust stock"
                  : "Quick adjust stock"}
              </button>
            </form>
          </section>

          {/* Pending orders list */}
          <section
            style={{
              marginTop: "1.5rem",
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Pending orders
            </h2>

            {loadingOrders ? (
              <div>Loading pending orders…</div>
            ) : pendingOrders.length === 0 ? (
              <div>No pending orders.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.875rem",
                  }}
                >
                  <thead>
                    <tr>
                      <th style={{ padding: "0.35rem 0.5rem", textAlign: "left" }}>
                        Order #
                      </th>
                      <th style={{ padding: "0.35rem 0.5rem", textAlign: "left" }}>
                        Status
                      </th>
                      <th style={{ padding: "0.35rem 0.5rem", textAlign: "right" }}>
                        Items
                      </th>
                      <th style={{ padding: "0.35rem 0.5rem", textAlign: "right" }}>
                        Picked
                      </th>
                      <th style={{ padding: "0.35rem 0.5rem", textAlign: "right" }}>
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingOrders.map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => {
                          setSelectedOrder(null);
                          void loadOrderByNumber(o.orderNumber);
                        }}
                        style={{
                          cursor: "pointer",
                          backgroundColor:
                            selectedOrder?.orderNumber === o.orderNumber
                              ? "#0f172a"
                              : "transparent",
                        }}
                      >
                        <td style={{ padding: "0.35rem 0.5rem" }}>
                          {o.orderNumber}
                        </td>
                        <td style={{ padding: "0.35rem 0.5rem" }}>{o.status}</td>
                        <td
                          style={{
                            padding: "0.35rem 0.5rem",
                            textAlign: "right",
                          }}
                        >
                          {o.itemsCount}
                        </td>
                        <td
                          style={{
                            padding: "0.35rem 0.5rem",
                            textAlign: "right",
                          }}
                        >
                          {o.pickedCount}
                        </td>
                        <td
                          style={{
                            padding: "0.35rem 0.5rem",
                            textAlign: "right",
                          }}
                        >
                          ${(o.totalCents / 100).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div>
          {/* Selected product locations */}
          <section
            style={{
              marginBottom: "1.5rem",
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Product locations
            </h2>

            {loadingProduct ? (
              <div>Loading product inventory…</div>
            ) : !selectedProduct ? (
              <div>Select a product on the left to view its locations.</div>
            ) : selectedProduct.locations.length === 0 ? (
              <div>No stock items found for this product.</div>
            ) : (
              <>
                <div
                  style={{
                    marginBottom: "0.5rem",
                    fontSize: "0.9rem",
                  }}
                >
                  <strong>{selectedProduct.sku}</strong> —{" "}
                  {selectedProduct.name} ·{" "}
                  <span style={{ color: "#9ca3af" }}>
                    Total qty: {selectedProduct.totalQuantity}
                  </span>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "0.875rem",
                    }}
                  >
                    <thead>
                      <tr>
                        <th
                          style={{ padding: "0.35rem 0.5rem", textAlign: "left" }}
                        >
                          Location
                        </th>
                        <th
                          style={{ padding: "0.35rem 0.5rem", textAlign: "left" }}
                        >
                          Label
                        </th>
                        <th
                          style={{ padding: "0.35rem 0.5rem", textAlign: "right" }}
                        >
                          Qty
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedProduct.locations.map((loc) => (
                        <tr key={loc.stockItemId}>
                          <td style={{ padding: "0.35rem 0.5rem" }}>
                            {loc.code}
                          </td>
                          <td style={{ padding: "0.35rem 0.5rem" }}>
                            {loc.label ?? ""}
                          </td>
                          <td
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "right",
                            }}
                          >
                            {loc.quantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Order details */}
          <section
            style={{
              marginBottom: "1.5rem",
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Order details
            </h2>

            {loadingOrderDetail ? (
              <div>Loading order…</div>
            ) : !selectedOrder ? (
              <div>Select an order in the &quot;Pending orders&quot; list.</div>
            ) : (
              <>
                <div
                  style={{
                    marginBottom: "0.5rem",
                    fontSize: "0.9rem",
                  }}
                >
                  <div>
                    <strong>Order #:</strong> {selectedOrder.orderNumber}
                  </div>
                  <div>
                    <strong>Status:</strong> {selectedOrder.status}
                  </div>
                  <div>
                    <strong>Placed:</strong>{" "}
                    {selectedOrder.placedAt
                      ? new Date(
                          selectedOrder.placedAt,
                        ).toLocaleString()
                      : "—"}
                  </div>
                </div>

                <h3
                  style={{
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    marginTop: "0.75rem",
                    marginBottom: "0.25rem",
                  }}
                >
                  Items
                </h3>

                {selectedOrder.items.length === 0 ? (
                  <div>No items on this order.</div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "0.875rem",
                      }}
                    >
                      <thead>
                        <tr>
                          <th
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "left",
                            }}
                          >
                            SKU
                          </th>
                          <th
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "left",
                            }}
                          >
                            Name
                          </th>
                          <th
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "right",
                            }}
                          >
                            Ordered
                          </th>
                          <th
                            style={{
                              padding: "0.35rem 0.5rem",
                              textAlign: "right",
                            }}
                          >
                            Picked
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedOrder.items.map((item) => (
                          <tr key={item.id}>
                            <td style={{ padding: "0.35rem 0.5rem" }}>
                              {item.sku}
                            </td>
                            <td style={{ padding: "0.35rem 0.5rem" }}>
                              {item.name}
                            </td>
                            <td
                              style={{
                                padding: "0.35rem 0.5rem",
                                textAlign: "right",
                              }}
                            >
                              {item.quantityOrdered}
                            </td>
                            <td
                              style={{
                                padding: "0.35rem 0.5rem",
                                textAlign: "right",
                              }}
                            >
                              {item.quantityPicked}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <h3
                  style={{
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    marginTop: "0.75rem",
                    marginBottom: "0.25rem",
                  }}
                >
                  Order adjustments
                </h3>

                {selectedOrder.adjustments.length === 0 ? (
                  <div>No inventory adjustments linked to this order yet.</div>
                ) : (
                  <ul
                    style={{
                      listStyle: "disc",
                      paddingLeft: "1.25rem",
                      fontSize: "0.85rem",
                    }}
                  >
                    {selectedOrder.adjustments.map((adj) => (
                      <li key={adj.id}>
                        {new Date(adj.createdAt).toLocaleTimeString()} –{" "}
                        {adj.delta > 0 ? `+${adj.delta}` : adj.delta} at{" "}
                        {adj.locationCode ?? "unknown"} ({adj.sku}) –{" "}
                        {adj.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          {/* Recent adjustments feed */}
          <section
            style={{
              padding: "1rem",
              borderRadius: "0.75rem",
              backgroundColor: "#020617",
              boxShadow: "0 1px 2px rgb(15 23 42 / 0.6)",
              border: "1px solid #1f2937",
            }}
          >
            <h2
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                marginBottom: "0.75rem",
              }}
            >
              Recent adjustments
            </h2>

            {loadingRecent ? (
              <div>Loading recent adjustments…</div>
            ) : recentAdjustments.length === 0 ? (
              <div>No adjustments recorded yet.</div>
            ) : (
              <ul
                style={{
                  listStyle: "disc",
                  paddingLeft: "1.25rem",
                  fontSize: "0.85rem",
                  maxHeight: "260px",
                  overflowY: "auto",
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
          </section>
        </div>
      </div>
    </div>
  );
}

export default App;
