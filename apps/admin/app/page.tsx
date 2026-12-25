"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { AdminProduct } from "@sneaker-platform/types";
import type { FormEvent } from "react";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

type InventoryItem = AdminProduct & { status: "In stock" | "Low stock" | "Sold out"; tone: "good" | "low" | "out"; price: string };

function parseInventory(payload: unknown): InventoryItem[] {
  if (!Array.isArray(payload)) throw new Error("Invalid product response");
  return payload.map((entry: unknown) => {
    if (!entry || typeof entry !== "object") throw new Error("Invalid product response");
    const product = entry as AdminProduct;
    if (typeof product.id !== "string" || typeof product.name !== "string" || typeof product.sku !== "string" || typeof product.category !== "string" || typeof product.stock !== "number" || !Number.isSafeInteger(product.stock) || typeof product.priceCents !== "number" || typeof product.active !== "boolean") {
      throw new Error("Invalid product response");
    }
    return { ...product, status: product.stock === 0 ? "Sold out" : product.stock < 10 ? "Low stock" : "In stock", tone: product.stock === 0 ? "out" : product.stock < 10 ? "low" : "good", price: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(product.priceCents / 100) };
  });
}

async function fetchAdminInventory(token: string): Promise<InventoryItem[]> {
  const response = await fetch(`${apiUrl}/admin/products`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 503 ? "Admin authentication is not configured or was rejected." : "The inventory service could not be reached.");
  return parseInventory(await response.json());
}

const bars = [26, 38, 31, 51, 42, 63, 47, 69, 54, 77, 62, 89, 72, 100, 79, 91, 67, 83, 58, 76, 65, 92, 73, 86];
const salesReport: Record<string, Array<{ product: string; units: number; revenue: number; tone: string }>> = {
  "7": [{ product: "Cloudrunner 02", units: 21, revenue: 3108, tone: "sage" }, { product: "Studio High", units: 15, revenue: 2580, tone: "sand" }, { product: "Terrain One", units: 10, revenue: 1560, tone: "blue" }],
  "30": [{ product: "Cloudrunner 02", units: 86, revenue: 12728, tone: "sage" }, { product: "Studio High", units: 59, revenue: 10148, tone: "sand" }, { product: "Terrain One", units: 39, revenue: 6084, tone: "blue" }],
  "90": [{ product: "Cloudrunner 02", units: 231, revenue: 34188, tone: "sage" }, { product: "Studio High", units: 154, revenue: 26488, tone: "sand" }, { product: "Terrain One", units: 103, revenue: 16068, tone: "blue" }],
};
const assetCategories = ["Running", "Lifestyle", "Everyday"] as const;
type AssetCategory = (typeof assetCategories)[number];
type StoredAsset = { id: string; name: string; product: string; category: AssetCategory; createdAt: string; blob: Blob };
type ProductAsset = StoredAsset & { previewUrl: string };

function openAssetDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open("shusto-admin-assets", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("images")) request.result.createObjectStore("images", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the local image library."));
  });
}

async function readStoredAssets(): Promise<StoredAsset[]> {
  const database = await openAssetDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction("images", "readonly").objectStore("images").getAll() as IDBRequest<StoredAsset[]>;
    request.onsuccess = () => { database.close(); resolve(request.result); };
    request.onerror = () => { database.close(); reject(request.error ?? new Error("Could not read the image library.")); };
  });
}

async function writeStoredAsset(asset: StoredAsset): Promise<void> {
  const database = await openAssetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("images", "readwrite");
    transaction.objectStore("images").put(asset);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Could not save this image.")); };
  });
}

async function removeStoredAsset(id: string): Promise<void> {
  const database = await openAssetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("images", "readwrite");
    transaction.objectStore("images").delete(id);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Could not remove this image.")); };
  });
}

function Icon({ name }: { name: "grid" | "box" | "orders" | "chart" | "settings" | "search" | "bell" | "arrow" | "image" }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v9"/></>,
    orders: <><path d="M5 4h14l1 17H4L5 4Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></>,
    chart: <><path d="M4 19V5m0 14h17"/><path d="m7 15 4-4 3 2 6-7"/><path d="M16 6h4v4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Zm-8 12h4"/></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
  };

  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function AdministrationHome() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [dateRange, setDateRange] = useState("30");
  const [metric, setMetric] = useState("Revenue");
  const [activityMenuOpen, setActivityMenuOpen] = useState(false);
  const [expandedSku, setExpandedSku] = useState<string | null>(null);
  const [assets, setAssets] = useState<ProductAsset[]>([]);
  const [assetFilter, setAssetFilter] = useState<"All" | AssetCategory>("All");
  const [assetCategory, setAssetCategory] = useState<AssetCategory>("Running");
  const [assetProduct, setAssetProduct] = useState("Cloudrunner 02");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [assetStatus, setAssetStatus] = useState<"loading" | "ready" | "error">("loading");
  const [assetMessage, setAssetMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [apiToken, setApiToken] = useState("");
  const [tokenDraft, setTokenDraft] = useState("");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [inventoryStatus, setInventoryStatus] = useState<"disconnected" | "loading" | "ready" | "error">("disconnected");
  const [inventoryMessage, setInventoryMessage] = useState("");
  const previewUrls = useRef<string[]>([]);
  const filteredInventory = useMemo(
    () => inventory.filter((item) => `${item.name} ${item.sku} ${item.category} ${item.status}`.toLowerCase().includes(searchTerm.toLowerCase())),
    [inventory, searchTerm],
  );
  const visibleBars = dateRange === "7" ? bars.slice(-7) : dateRange === "90" ? [...bars, ...bars.slice(-6)] : bars;
  const filteredAssets = assets.filter((asset) => assetFilter === "All" || asset.category === assetFilter);

  const refreshAssets = async () => {
    const storedAssets = await readStoredAssets();
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    const nextAssets = storedAssets
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((asset) => ({ ...asset, previewUrl: URL.createObjectURL(asset.blob) }));
    previewUrls.current = nextAssets.map((asset) => asset.previewUrl);
    setAssets(nextAssets);
    setAssetStatus("ready");
  };

  const handleFiles = (files: FileList | File[]) => {
    const images = Array.from(files).filter((file) => file.type.startsWith("image/") && file.size <= 10 * 1024 * 1024);
    const rejectedCount = files.length - images.length;
    setSelectedFiles((current) => [...current, ...images]);
    setAssetMessage(rejectedCount ? `${rejectedCount} file(s) skipped. Choose image files up to 10 MB each.` : images.length ? `${images.length} image${images.length === 1 ? "" : "s"} ready to upload.` : "Choose image files up to 10 MB each.");
  };

  const uploadSelectedFiles = async () => {
    if (!selectedFiles.length || isUploading) return;
    setIsUploading(true);
    setAssetMessage("Saving images to this browser…");
    try {
      for (const file of selectedFiles) {
        const record: StoredAsset = {
          id: crypto.randomUUID(),
          name: file.name,
          product: assetProduct,
          category: assetCategory,
          createdAt: new Date().toISOString(),
          blob: file,
        };
        await writeStoredAsset(record);
      }
      const count = selectedFiles.length;
      setSelectedFiles([]);
      await refreshAssets();
      setAssetMessage(`${count} image${count === 1 ? "" : "s"} uploaded and saved in this browser.`);
    } catch {
      setAssetMessage("Could not save the images. Check available browser storage and try again.");
      setAssetStatus("error");
    } finally {
      setIsUploading(false);
    }
  };

  const deleteAsset = async (id: string) => {
    try {
      await removeStoredAsset(id);
      await refreshAssets();
      setAssetMessage("Image removed from the library.");
    } catch {
      setAssetMessage("Could not remove this image. Please try again.");
    }
  };

  const connectAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submittedToken = tokenDraft.trim() || apiToken;
    if (submittedToken.length < 32) {
      setInventoryStatus("error");
      setInventoryMessage("Enter the configured admin token (at least 32 characters).");
      return;
    }
    setInventoryStatus("loading");
    setInventoryMessage("Connecting to the protected inventory API…");
    try {
      const products = await fetchAdminInventory(submittedToken);
      window.sessionStorage.setItem("shusto-admin-api-token", submittedToken);
      setApiToken(submittedToken);
      setTokenDraft("");
      setInventory(products);
      setInventoryStatus("ready");
      setInventoryMessage("Connected. Inventory changes are shared with the storefront.");
    } catch (error) {
      window.sessionStorage.removeItem("shusto-admin-api-token");
      setApiToken("");
      setTokenDraft("");
      setInventoryStatus("error");
      setInventoryMessage(error instanceof Error ? error.message : "Could not connect to the inventory API.");
    }
  };

  const updateStock = async (productId: string, stock: number) => {
    if (!apiToken || !Number.isSafeInteger(stock) || stock < 0 || stock > 1_000_000) return;
    try {
      const response = await fetch(`${apiUrl}/admin/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ stock }),
      });
      if (!response.ok) throw new Error("The API rejected this inventory update.");
      const [updated] = parseInventory([await response.json()]);
      setInventory((products) => products.map((product) => product.id === updated.id ? updated : product));
      setInventoryMessage(`${updated.name} stock updated. The storefront now reflects ${updated.stock} pairs.`);
    } catch (error) {
      setInventoryMessage(error instanceof Error ? error.message : "Could not update inventory.");
    }
  };

  useEffect(() => {
    if (!searchOpen && !notificationsOpen && !activityMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setSearchTerm("");
        setNotificationsOpen(false);
        setActivityMenuOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [searchOpen, notificationsOpen, activityMenuOpen]);

  useEffect(() => {
    void refreshAssets().catch(() => setAssetStatus("error"));
    return () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    const savedToken = window.sessionStorage.getItem("shusto-admin-api-token");
    if (!savedToken) return;
    setInventoryStatus("loading");
    void fetchAdminInventory(savedToken).then((products) => {
      setApiToken(savedToken);
      setInventory(products);
      setInventoryStatus("ready");
    }).catch((error: unknown) => {
      window.sessionStorage.removeItem("shusto-admin-api-token");
      setInventoryStatus("error");
      setInventoryMessage(error instanceof Error ? error.message : "Could not connect to the inventory API.");
    });
  }, []);

  return (
    <main className="admin-shell">
      <aside className="sidebar">
        <a className="admin-brand" href="#overview">shusto<span>.</span><small>STUDIO</small></a>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="Administration navigation">
          <a className="sidebar-nav__link sidebar-nav__link--active" href="#overview"><Icon name="grid" /> Overview</a>
          <a className="sidebar-nav__link" href="#inventory"><Icon name="box" /> Products <span className="nav-count">{inventory.length}</span></a>
          <a className="sidebar-nav__link" href="#orders"><Icon name="orders" /> Orders <span className="nav-count nav-count--accent">6</span></a>
          <a className="sidebar-nav__link" href="#analytics"><Icon name="chart" /> Analytics</a>
          <a className="sidebar-nav__link" href="#sales-report"><Icon name="chart" /> Best sellers</a>
          <a className="sidebar-nav__link" href="#assets"><Icon name="image" /> Product images <span className="nav-count">{assets.length}</span></a>
        </nav>
        <nav className="mobile-nav" aria-label="Quick administration navigation"><a href="#overview">Overview</a><a href="#inventory">Products</a><a href="#orders">Orders</a><a href="#analytics">Analytics</a><a href="#sales-report">Best sellers</a><a href="#assets">Images</a><a href="#settings">Settings</a></nav>
        <div className="sidebar-bottom">
          <a className="sidebar-nav__link" href="#settings"><Icon name="settings" /> Settings</a>
          <div className="profile-card"><div className="profile-avatar">JD</div><div><strong>Jamie Davis</strong><span>Store administrator</span></div><a className="profile-menu" href="#settings" aria-label="Open profile settings">···</a></div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Overview</strong></div><div className="topbar-actions">{searchOpen && <><input className="topbar-search" aria-label="Search inventory" autoFocus placeholder="Search inventory…" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />{searchTerm && <span className="search-count" aria-live="polite">{filteredInventory.length}</span>}</>}<button className={`icon-button ${searchOpen ? "icon-button--active" : ""}`} type="button" aria-label={searchOpen ? "Close search" : "Search inventory"} aria-expanded={searchOpen} onClick={() => { setSearchOpen((open) => !open); if (searchOpen) setSearchTerm(""); }}><Icon name="search" /></button><div className="notification-wrap"><button className="icon-button notification-button" type="button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Icon name="bell" />{hasUnread && <i />}</button>{notificationsOpen && <div className="notification-popover"><strong>Notifications</strong><p>{hasUnread ? "3 updates need your attention." : "You’re all caught up."}</p><a href="#inventory" onClick={() => { setNotificationsOpen(false); setHasUnread(false); }}>Review low stock <Icon name="arrow" /></a><button type="button" onClick={() => setHasUnread(false)}>Mark all as read</button></div>}</div><span className="topbar-date">Thursday, April 16</span></div></header>

        <div className="dashboard-content" id="overview">
          <section className="welcome-row"><div><p className="dashboard-kicker">THURSDAY, APRIL 16, 2026</p><h1>Good morning, Jamie <span>✳</span></h1><p className="welcome-copy">Catalog and inventory are live. Sales, orders, and analytics below are sample data.</p></div><label className="select-wrap"><span className="sr-only">Dashboard date range</span><select className="date-filter" value={dateRange} onChange={(event) => setDateRange(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label></section>

          <section className="metric-grid" aria-label="Store performance overview">
            <article className="metric-card"><div className="metric-top"><span>Total sales</span><span className="metric-icon metric-icon--sage">↗</span></div><strong>$24,680<span>.00</span></strong><div className="metric-foot"><span className="trend-positive">↗ 12.8%</span><span> vs. previous period</span></div><div className="mini-sparkline mini-sparkline--sales"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Orders</span><span className="metric-icon metric-icon--sand">▤</span></div><strong>184</strong><div className="metric-foot"><span className="trend-positive">↗ 8.2%</span><span> vs. previous period</span></div><div className="mini-sparkline mini-sparkline--orders"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
            <article className="metric-card"><div className="metric-top"><span>Average order value</span><span className="metric-icon metric-icon--blue">◎</span></div><strong>$134<span>.13</span></strong><div className="metric-foot"><span className="trend-positive">↗ 3.4%</span><span> vs. previous period</span></div><div className="metric-meta">Steady growth this month</div></article>
            <article className="metric-card"><div className="metric-top"><span>Products in stock</span><span className="metric-icon metric-icon--rose">◇</span></div><strong>172<span className="metric-total"> / 186</span></strong><div className="metric-foot"><span className="trend-warning">14 items</span><span> need attention</span></div><div className="stock-progress"><span /></div></article>
          </section>

          <section className="insights-grid" id="analytics">
            <article className="panel sales-panel"><div className="panel-heading"><div><h2>{metric === "Revenue" ? "Sales overview" : "Orders overview"}</h2><p>{metric === "Revenue" ? "Your revenue performance over time" : "Your order volume over time"}</p></div><label className="select-wrap"><span className="sr-only">Chart metric</span><select className="select-button" value={metric} onChange={(event) => setMetric(event.target.value)}><option>Revenue</option><option>Orders</option></select></label></div><div className="chart-summary"><strong>{metric === "Revenue" ? "$24,680" : "184 orders"}</strong><span className="trend-positive">↗ {metric === "Revenue" ? "12.8%" : "8.2%"}</span><span className="chart-summary__caption">compared to previous {dateRange} days</span></div><div className="chart"><div className="chart-y-labels"><span>{metric === "Revenue" ? "$8k" : "80"}</span><span>{metric === "Revenue" ? "$6k" : "60"}</span><span>{metric === "Revenue" ? "$4k" : "40"}</span><span>{metric === "Revenue" ? "$2k" : "20"}</span><span>0</span></div><div className="chart-plot"><div className="chart-gridlines"><i /><i /><i /><i /><i /></div><div className="chart-bars">{visibleBars.map((height, index) => <span className={index === Math.floor(visibleBars.length * .58) ? "chart-bar chart-bar--highlight" : "chart-bar"} style={{ height: `${height}%` }} key={`${dateRange}-${height}-${index}`} title={`${metric}: ${height}`} />)}</div><div className="chart-x-labels"><span>{dateRange === "7" ? "Apr 10" : "Mar 18"}</span><span>{dateRange === "90" ? "Feb 2" : "Mar 24"}</span><span>{dateRange === "90" ? "Feb 20" : "Mar 30"}</span><span>{dateRange === "7" ? "Apr 12" : "Apr 5"}</span><span>{dateRange === "90" ? "Mar 20" : "Apr 11"}</span><span>Apr 16</span></div></div></div></article>
            <article className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>The latest from your store</p></div><div className="activity-options"><button className="more-button" type="button" aria-label="More activity options" aria-expanded={activityMenuOpen} onClick={() => setActivityMenuOpen((open) => !open)}>···</button>{activityMenuOpen && <div className="small-menu"><a href="#orders" onClick={() => setActivityMenuOpen(false)}>View orders</a><a href="#inventory" onClick={() => setActivityMenuOpen(false)}>Check inventory</a></div>}</div></div><div className="activity-list"><div className="activity-item"><span className="activity-avatar activity-avatar--green">AM</span><div><p><strong>Alex Morgan</strong> placed an order</p><span>Order #SH-2084 · 2 items</span></div><time>12 min</time></div><div className="activity-item"><span className="activity-avatar activity-avatar--peach">SK</span><div><p><strong>Sam Kim</strong> placed an order</p><span>Order #SH-2083 · 1 item</span></div><time>48 min</time></div><div className="activity-item"><span className="activity-avatar activity-avatar--blue">JR</span><div><p><strong>Jordan Reed</strong> left a review</p><span>Cloudrunner 02 · 5 stars</span></div><time>2 hrs</time></div><div className="activity-item"><span className="activity-avatar activity-avatar--lavender">+</span><div><p><strong>New product</strong> added to catalog</p><span>Studio High · Olive</span></div><time>4 hrs</time></div></div><a className="panel-footer-link" href="#orders">View all activity <Icon name="arrow" /></a></article>
          </section>

          <section className="panel sales-report" id="sales-report"><div className="panel-heading"><div><h2>Best-selling shoes</h2><p>Models ranked by pairs sold · last {dateRange} days</p></div><span className="report-sample-badge">Sample data</span></div><div className="sales-report__rows">{salesReport[dateRange].map((item, index) => <article className="sales-rank" key={item.product}><span className="sales-rank__number">0{index + 1}</span><div className="sales-rank__main"><div className="sales-rank__details"><strong>{item.product}</strong><span>{item.units} pairs · ${item.revenue.toLocaleString()} revenue</span></div><div className="sales-rank__track"><span className={`sales-rank__bar sales-rank__bar--${item.tone}`} style={{ width: `${(item.units / salesReport[dateRange][0].units) * 100}%` }} /></div></div><span className="sales-rank__units">{item.units}</span></article>)}</div><p className="report-disclaimer">This is example report data for the dashboard preview. Connect order records to show live sales rankings.</p></section>

          <section className="panel inventory-panel" id="inventory">
            <div className="panel-heading inventory-heading"><div><h2>Inventory snapshot</h2><p>{searchTerm ? `${filteredInventory.length} matching products` : "Live catalog and stock levels"}</p></div><span className="report-sample-badge">{inventoryStatus === "ready" ? "Live API" : "API connection required"}</span></div>
            <form className="inventory-connection" onSubmit={connectAdmin}>
              <label htmlFor="admin-api-token">Admin API token</label>
              <input id="admin-api-token" type="password" autoComplete="off" value={tokenDraft} onChange={(event) => setTokenDraft(event.target.value)} placeholder={apiToken ? "Connected in this tab; leave blank to refresh" : "Paste the configured ADMIN_API_TOKEN"} required={!apiToken} minLength={apiToken ? undefined : 32} />
              <button type="submit" disabled={inventoryStatus === "loading"}>{inventoryStatus === "loading" ? "Connecting…" : apiToken ? "Refresh inventory" : "Connect securely"}</button>
              {apiToken && <button type="button" onClick={() => { window.sessionStorage.removeItem("shusto-admin-api-token"); setApiToken(""); setTokenDraft(""); setInventory([]); setInventoryStatus("disconnected"); setInventoryMessage("Disconnected from the admin API."); }}>Disconnect</button>}
            </form>
            <p className="inventory-feedback" role="status">{inventoryMessage || (inventoryStatus === "disconnected" ? "Inventory writes are disabled until the API token is configured and verified." : "")}</p>
            <div className="inventory-table-wrap"><table className="inventory-table"><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>IN STOCK</th><th>STATUS</th><th>PRICE</th><th /></tr></thead><tbody>{filteredInventory.map((item, index) => <Fragment key={item.sku}><tr><td><div className="table-product"><span className={`product-swatch product-swatch--${index + 1}`}>✳</span><span><strong>{item.name}</strong><small>{item.sku}</small></span></div></td><td>{item.category}</td><td><div className="stock-editor" role="group" aria-label={`${item.name} inventory controls`}><button type="button" aria-label={`Decrease ${item.name} stock`} disabled={!apiToken || item.stock === 0} onClick={() => void updateStock(item.id, item.stock - 1)}>−</button><strong>{item.stock}</strong><button type="button" aria-label={`Increase ${item.name} stock`} disabled={!apiToken || item.stock >= 1_000_000} onClick={() => void updateStock(item.id, item.stock + 1)}>+</button><span>pairs</span></div></td><td><span className={`status-pill status-pill--${item.tone}`}><i />{item.status}</span></td><td className="table-price">{item.price}</td><td className="table-more"><button className="row-action" type="button" aria-label={`View ${item.name} details`} aria-expanded={expandedSku === item.sku} onClick={() => setExpandedSku((sku) => sku === item.sku ? null : item.sku)}>···</button></td></tr>{expandedSku === item.sku && <tr className="inventory-detail-row"><td colSpan={6}><strong>{item.name}</strong> · SKU {item.sku} · {item.stock ? `${item.stock} pairs available` : "Restock required"}. Category: {item.category}.</td></tr>}</Fragment>)}</tbody></table>
              {inventoryStatus === "loading" && <p className="empty-inventory" role="status">Loading live inventory…</p>}
              {inventoryStatus === "error" && <p className="empty-inventory" role="alert">{inventoryMessage || "The inventory API could not be reached."}</p>}
              {inventoryStatus === "disconnected" && <p className="empty-inventory">Connect to the protected inventory API to manage products.</p>}
              {inventoryStatus === "ready" && filteredInventory.length === 0 && <p className="empty-inventory">{searchTerm ? `No products match “${searchTerm}”.` : "No products are available."}</p>}
            </div>
            <a className="mobile-inventory-link" href="#inventory">View {inventory.length} products <Icon name="arrow" /></a>
          </section>

          <section className="panel asset-panel" id="assets">
            <div className="panel-heading asset-heading"><div><h2>Product image library</h2><p>Upload and organize local product photography by shoe and category.</p></div><span className="asset-count">{assets.length} {assets.length === 1 ? "image" : "images"}</span></div>
            <div className="asset-upload-controls">
              <label className="asset-select-label">Shoe<select value={assetProduct} onChange={(event) => { const selectedProduct = inventory.find((item) => item.name === event.target.value); setAssetProduct(event.target.value); if (selectedProduct && assetCategories.includes(selectedProduct.category as AssetCategory)) setAssetCategory(selectedProduct.category as AssetCategory); }}><option value="Cloudrunner 02">Cloudrunner 02</option>{inventory.filter((item) => item.name !== "Cloudrunner 02").map((product) => <option key={product.id} value={product.name}>{product.name}</option>)}</select></label>
              <label className="asset-select-label">Category<select value={assetCategory} onChange={(event) => setAssetCategory(event.target.value as AssetCategory)}>{assetCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
              <label className="asset-dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleFiles(event.dataTransfer.files); }}>
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => { if (event.target.files) handleFiles(event.target.files); event.target.value = ""; }} />
                <span className="asset-dropzone__icon"><Icon name="image" /></span><span><strong>Choose images</strong><small>or drag and drop · PNG, JPEG, WebP · 10 MB max</small></span>
              </label>
              <button className="asset-upload-button" type="button" disabled={isUploading} onClick={() => { if (!selectedFiles.length) { document.querySelector<HTMLInputElement>(".asset-dropzone input")?.click(); return; } void uploadSelectedFiles(); }}>{isUploading ? "Uploading…" : selectedFiles.length ? `Upload ${selectedFiles.length} image${selectedFiles.length === 1 ? "" : "s"}` : "Choose images to upload"}</button>
            </div>
            {assetMessage && <p className="asset-feedback" role="status">{assetMessage}</p>}
            <div className="asset-gallery-heading"><div className="asset-filter-tabs" role="group" aria-label="Filter images by category">{(["All", ...assetCategories] as const).map((category) => <button key={category} className={assetFilter === category ? "asset-filter--active" : ""} type="button" aria-pressed={assetFilter === category} onClick={() => setAssetFilter(category)}>{category}</button>)}</div><span>Saved in this browser only</span></div>
            {assetStatus === "loading" ? <div className="asset-empty">Loading your image library…</div> : assetStatus === "error" && !assets.length ? <div className="asset-empty asset-empty--error">Image library storage is unavailable. Try a current browser with site storage enabled.</div> : filteredAssets.length ? <div className="asset-grid">{filteredAssets.map((asset) => <article className="asset-card" key={asset.id}><div className="asset-card__image"><Image src={asset.previewUrl} alt={`${asset.product} product photo`} width={480} height={360} unoptimized loading="lazy" /><button type="button" aria-label={`Remove ${asset.name}`} onClick={() => void deleteAsset(asset.id)}>×</button></div><div className="asset-card__details"><strong title={asset.name}>{asset.name}</strong><span>{asset.product}</span><small>{asset.category} · {new Date(asset.createdAt).toLocaleDateString()}</small></div></article>)}</div> : <div className="asset-empty">{assetFilter === "All" ? "Your local image library is empty. Choose images above to add product photos." : `No ${assetFilter.toLowerCase()} images yet.`}</div>}
            <p className="asset-storage-note">Image uploads stay in this browser on this device and are not yet shared with the storefront.</p>
          </section>

          <section className="panel lower-panel" id="orders"><div className="panel-heading"><div><h2>Recent orders</h2><p>Preview records only · order API not connected</p></div><span className="report-sample-badge">Sample data</span></div><div className="order-list"><div><span><strong>#SH-2084</strong><small>Alex Morgan · 2 items</small></span><span>Today · $296.00</span><b>Unfulfilled</b></div><div><span><strong>#SH-2083</strong><small>Sam Kim · 1 item</small></span><span>Today · $172.00</span><b>Processing</b></div><div><span><strong>#SH-2082</strong><small>Taylor Brooks · 1 item</small></span><span>Yesterday · $148.00</span><b>Shipped</b></div></div></section>
          <section className="panel lower-panel settings-panel" id="settings"><div className="panel-heading"><div><h2>Store settings</h2><p>Preview controls only; settings are not persisted.</p></div></div><div className="settings-row"><span><strong>Low-stock alerts</strong><small>Get notified when a product has fewer than 10 pairs.</small></span><label className="toggle-control"><input type="checkbox" defaultChecked /><span /></label></div><div className="settings-row"><span><strong>Daily sales summary</strong><small>Receive a daily email summary of store activity.</small></span><label className="toggle-control"><input type="checkbox" /><span /></label></div></section>
          <footer className="admin-footer"><span>SHUSTO STUDIO · ADMINISTRATION</span><span>Made with intention <b>✳</b></span></footer>
        </div>
      </div>
    </main>
  );
}