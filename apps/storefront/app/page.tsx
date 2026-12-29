"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import type { CatalogProduct } from "@sneaker-platform/types";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
const apiOrigin = new URL(apiUrl, typeof window === "undefined" ? "http://localhost:3000" : window.location.origin).origin;
const productImages = [
  "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1000&q=85",
] as const;
const heroImage = "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?auto=format&fit=crop&w=1800&q=90";

function formatPrice(priceCents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(priceCents / 100);
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path d="M3.5 10h13m0 0-5.5-5.5M16.5 10 11 15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function parseCatalogPayload(payload: unknown): CatalogProduct[] {
  if (!Array.isArray(payload)) throw new Error("Invalid catalog response");
  return payload.map((entry) => {
    if (!entry || typeof entry !== "object") throw new Error("Invalid catalog response");
    const product = entry as Partial<CatalogProduct>;
    if (
      typeof product.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(product.id) ||
      typeof product.name !== "string" || typeof product.category !== "string" ||
      typeof product.priceCents !== "number" || !Number.isSafeInteger(product.priceCents) || product.priceCents < 1 ||
      typeof product.badge !== "string" || typeof product.color !== "string" || typeof product.mark !== "string" ||
      typeof product.inStock !== "boolean" ||
      (product.imageUrl !== undefined && product.imageUrl !== null && (typeof product.imageUrl !== "string" || !product.imageUrl.startsWith("/media/")))
    ) throw new Error("Invalid catalog response");
    return product as CatalogProduct;
  });
}

export default function StorefrontHome() {
  const [sneakers, setSneakers] = useState<CatalogProduct[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<"loading" | "ready" | "error">("loading");
  const [bag, setBag] = useState<Record<string, number>>({});
  const [bagReady, setBagReady] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [checkoutStep, setCheckoutStep] = useState<"bag" | "details" | "checked">("bag");
  const [checkoutDetails, setCheckoutDetails] = useState({ name: "", email: "", address: "", city: "", postcode: "" });
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);
  const filteredSneakers = useMemo(
    () => sneakers.filter((sneaker) => `${sneaker.name} ${sneaker.category}`.toLowerCase().includes(query.toLowerCase())),
    [query, sneakers],
  );
  const bagCount = Object.values(bag).reduce((total, count) => total + count, 0);
  const bagSubtotal = sneakers.reduce((total, sneaker) => total + (sneaker.priceCents / 100) * (bag[sneaker.id] ?? 0), 0);
  const addToBag = (product: CatalogProduct) => {
    if (!product.inStock) return;
    setBag((items) => ({ ...items, [product.id]: Math.min((items[product.id] ?? 0) + 1, 99) }));
    setCheckoutStep("bag");
    setRecentlyAdded(product.id);
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiUrl}/products`, { signal: controller.signal, cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("The product catalog could not be loaded.");
        return response.json() as Promise<unknown>;
      })
      .then((payload) => {
        const products = parseCatalogPayload(payload);
        setSneakers(products);
        setCatalogStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalogStatus("error");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    try {
      const savedBag = window.localStorage.getItem("shusto-guest-bag");
      if (savedBag) {
        const parsed: unknown = JSON.parse(savedBag);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const validItems = Object.fromEntries(Object.entries(parsed).filter(([id, count]) => /^[a-z0-9-]{1,80}$/.test(id) && typeof count === "number" && Number.isInteger(count) && count > 0 && count <= 99));
          setBag(validItems as Record<string, number>);
        }
      }
    } catch {
      window.localStorage.removeItem("shusto-guest-bag");
    }
    setBagReady(true);
  }, []);

  useEffect(() => {
    if (catalogStatus !== "ready") return;
    const availableIds = new Set(sneakers.map((product) => product.id));
    setBag((items) => Object.fromEntries(Object.entries(items).filter(([id]) => availableIds.has(id))));
  }, [catalogStatus, sneakers]);

  useEffect(() => {
    if (!bagReady) return;
    try {
      window.localStorage.setItem("shusto-guest-bag", JSON.stringify(bag));
    } catch {
      // The bag remains usable for this visit if browser storage is unavailable.
    }
  }, [bag, bagReady]);

  useEffect(() => {
    if (!searchOpen && !bagOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setBagOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [searchOpen, bagOpen]);

  useEffect(() => {
    if (!recentlyAdded) return;
    const timeout = window.setTimeout(() => setRecentlyAdded(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [recentlyAdded]);

  const recentlyAddedProduct = sneakers.find((product) => product.id === recentlyAdded);

  return (
    <main className="shop-shell">
      <div className="announcement-bar">
        <span>Complimentary shipping on orders over $125</span>
        <span className="announcement-bar__right">Made for the long way home <span aria-hidden="true">↗</span></span>
      </div>

      <header className="shop-header">
        <a className="wordmark" href="#home" aria-label="Shusto home">shusto<span>.</span></a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#collection">Shop all</a>
          <a href="#collection">New arrivals</a>
          <a href="#story">Our approach</a>
        </nav>
        <div className="header-actions">
          <button className="header-link" type="button" onClick={() => setSearchOpen(true)}>Search</button>
          <button className="bag-link" type="button" onClick={() => { setCheckoutStep("bag"); setBagOpen(true); }}>Bag <span>{bagCount}</span></button>
        </div>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> The everyday, considered</p>
          <h1>Good things<br />take <em>you places.</em></h1>
          <p className="hero-description">Thoughtful sneakers for wherever the day decides to go. Designed with intention. Made to move with you.</p>
          <a className="button button--dark" href="#collection">Explore the collection <ArrowIcon /></a>
          <div className="hero-note"><span>01 / 03</span><span className="hero-note__line" /><span>Spring in motion</span></div>
        </div>
        <div className="hero-visual">
          <Image src={heroImage} alt="A close-up of a sneaker in a bright, modern studio" fill sizes="(max-width: 640px) 93vw, 55vw" preload className="hero-visual__photo" />
          <div className="hero-visual__sun" />
          <div className="hero-visual__label">SHUSTO / EVERYDAY<br />ISSUE NO. 04</div>
          <div className="hero-visual__caption"><span>FORM FOLLOWS FEELING</span><span>01 — CLOUDRUNNER</span></div>
        </div>
      </section>

      <section className="collection section-wrap" id="collection">
        <div className="section-heading"><div><p className="eyebrow">A small collection, made to go far</p><h2>Find your <em>everyday.</em></h2></div><a className="text-link" href="#collection">Shop all styles <ArrowIcon /></a></div>
        <div className="product-grid">
          {catalogStatus === "loading" && <p role="status">Loading the latest collection…</p>}
          {catalogStatus === "error" && <p role="alert">The live catalog is unavailable. Check that the API is running, then <button type="button" onClick={() => window.location.reload()}>try again</button>.</p>}
          {catalogStatus === "ready" && sneakers.length === 0 && <p>No products are available right now.</p>}
          {sneakers.map((sneaker, index) => (
            <article className="product-card" key={sneaker.id}>
              <div className="product-card__image">
                <span className="product-badge">{sneaker.badge}</span>
                <div className={`product-art product-art--${sneaker.color}`}>
                  <Image src={sneaker.imageUrl ? new URL(sneaker.imageUrl, apiOrigin).href : productImages[index % productImages.length]} alt={`${sneaker.name} sneaker`} fill sizes="(max-width: 640px) 86vw, (max-width: 900px) 29vw, 25vw" unoptimized={Boolean(sneaker.imageUrl)} className="product-art__photo" />
                  <span className="product-art__number" aria-hidden="true">{sneaker.mark}</span>
                </div>
                <button className={`product-add ${recentlyAdded === sneaker.id ? "product-add--added" : ""}`} type="button" disabled={!sneaker.inStock} aria-label={sneaker.inStock ? `Add ${sneaker.name} to bag` : `${sneaker.name} is sold out`} onClick={() => addToBag(sneaker)}><span aria-hidden="true">{recentlyAdded === sneaker.id ? "✓" : "+"}</span><span>{!sneaker.inStock ? "Sold out" : recentlyAdded === sneaker.id ? "Added" : "Add to bag"}</span></button>
              </div>
              <div className="product-info"><div><h3>{sneaker.name}</h3><p>{sneaker.category}</p></div><span className="product-price">{formatPrice(sneaker.priceCents)}</span></div>
            </article>
          ))}
        </div>
      </section>

      <section className="story section-wrap" id="story"><div className="story-mark" aria-hidden="true">s.</div><div><p className="eyebrow">Less, but better</p><h2>Made for the long way <em>home.</em></h2></div><a className="story-link" href="#home">Back to top <ArrowIcon /></a></section>
      <footer className="shop-footer"><a className="wordmark" href="#home">shusto<span>.</span></a><span>Thoughtful footwear for wherever life takes you.</span><span>© 2026 Shusto Studio</span></footer>

      {recentlyAddedProduct && <div className="shop-toast" role="status" key={recentlyAddedProduct.id}><span className="shop-toast__check">✓</span><span><strong>Added to your bag</strong><small>{recentlyAddedProduct.name} · Qty {bag[recentlyAddedProduct.id]}</small></span><button type="button" onClick={() => { setRecentlyAdded(null); setSearchOpen(false); setCheckoutStep("bag"); setBagOpen(true); }}>View bag</button></div>}

      {(searchOpen || bagOpen) && <div className={`shop-overlay ${bagOpen ? "shop-overlay--drawer" : ""}`} role="presentation" onClick={() => { setSearchOpen(false); setBagOpen(false); }}>
        <section className={`shop-dialog ${bagOpen ? "shop-dialog--bag" : ""}`} role="dialog" aria-modal="true" aria-label={searchOpen ? "Search the collection" : checkoutStep === "bag" ? "Shopping bag" : checkoutStep === "details" ? "Checkout delivery details" : "Checkout preview confirmation"} onClick={(event) => event.stopPropagation()}>
          <div className="shop-dialog__heading"><h2>{searchOpen ? "Find your everyday." : checkoutStep === "bag" ? "Your bag" : checkoutStep === "details" ? "Checkout" : "Checkout preview"}</h2><button type="button" className="dialog-close" onClick={() => { setSearchOpen(false); setBagOpen(false); }} aria-label="Close">×</button></div>
          {searchOpen ? <>
            <label className="search-field"><span className="sr-only">Search shoes</span><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search styles or activities" /></label>
            <div className="search-results">{filteredSneakers.length ? filteredSneakers.map((sneaker) => <button key={sneaker.id} type="button" onClick={() => { setSearchOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}><span>{sneaker.name}<small>{sneaker.category}</small></span><span>{formatPrice(sneaker.priceCents)} ↗</span></button>) : <p>No styles found. Try “runner” or “everyday”.</p>}</div>
          </> : <>
            {checkoutStep === "bag" && <>
            {bagCount ? <><div className="bag-items">{sneakers.filter((sneaker) => bag[sneaker.id]).map((sneaker) => <div className="bag-item" key={sneaker.id}><span className={`bag-item__art product-art--${sneaker.color}`} aria-hidden="true">{sneaker.mark}</span><span className="bag-item__details"><strong>{sneaker.name}</strong><small>{sneaker.category} · {formatPrice(sneaker.priceCents)}</small><span className="quantity-control"><button type="button" aria-label={`Decrease ${sneaker.name} quantity`} onClick={() => setBag((items) => { const next = { ...items }; if (next[sneaker.id] <= 1) delete next[sneaker.id]; else next[sneaker.id] -= 1; return next; })}>−</button><span>{bag[sneaker.id]}</span><button type="button" aria-label={`Increase ${sneaker.name} quantity`} disabled={bag[sneaker.id] >= 99 || !sneaker.inStock} onClick={() => setBag((items) => ({ ...items, [sneaker.id]: Math.min(items[sneaker.id] + 1, 99) }))}>+</button></span></span><span className="bag-item__total">{formatPrice(sneaker.priceCents * bag[sneaker.id])}</span></div>)}</div><div className="bag-subtotal"><span>Subtotal</span><strong>{formatPrice(Math.round(bagSubtotal * 100))}</strong></div><p className="bag-shipping">Shipping and taxes calculated at checkout.</p></> : <div className="empty-bag"><p>Your bag is taking a breather. Add a pair to get moving.</p><button type="button" className="empty-bag__browse" onClick={() => { setBagOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>Browse the collection <ArrowIcon /></button></div>}
            <button type="button" className="button button--dark bag-checkout" disabled={!bagCount || !bagReady} onClick={() => setCheckoutStep("details")}>{bagReady ? "Continue to checkout" : "Loading your bag…"} <ArrowIcon /></button>
            </>}
            {checkoutStep === "details" && <form className="checkout-form" onSubmit={(event) => { event.preventDefault(); setCheckoutStep("checked"); }}>
              <button className="checkout-back" type="button" onClick={() => setCheckoutStep("bag")}>← Back to bag</button>
              <p className="checkout-demo-note">Checkout preview · payment and order submission are not connected yet.</p>
              <h3>Delivery details</h3>
              <label>Full name<input required autoComplete="name" value={checkoutDetails.name} onChange={(event) => setCheckoutDetails((details) => ({ ...details, name: event.target.value }))} /></label>
              <label>Email address<input required type="email" autoComplete="email" value={checkoutDetails.email} onChange={(event) => setCheckoutDetails((details) => ({ ...details, email: event.target.value }))} /></label>
              <label>Street address<input required autoComplete="street-address" value={checkoutDetails.address} onChange={(event) => setCheckoutDetails((details) => ({ ...details, address: event.target.value }))} /></label>
              <div className="checkout-form__row"><label>City<input required autoComplete="address-level2" value={checkoutDetails.city} onChange={(event) => setCheckoutDetails((details) => ({ ...details, city: event.target.value }))} /></label><label>Postcode<input required autoComplete="postal-code" value={checkoutDetails.postcode} onChange={(event) => setCheckoutDetails((details) => ({ ...details, postcode: event.target.value }))} /></label></div>
              <div className="checkout-total"><span>Order subtotal · {bagCount} {bagCount === 1 ? "item" : "items"}</span><strong>${bagSubtotal.toFixed(2)}</strong></div>
              <button type="submit" className="button button--dark bag-checkout">Review checkout details <ArrowIcon /></button>
            </form>}
            {checkoutStep === "checked" && <div className="checkout-confirmation" role="status"><span className="checkout-confirmation__mark">✓</span><h3>Details look good, {checkoutDetails.name.split(" ")[0]}.</h3><p>Your delivery details were validated for this checkout preview. No order has been submitted and no payment was taken because the store is not connected to an order or payment service yet.</p><div className="checkout-total"><span>Bag subtotal</span><strong>${bagSubtotal.toFixed(2)}</strong></div><button type="button" className="button button--dark bag-checkout" onClick={() => setCheckoutStep("bag")}>Return to your bag</button></div>}
          </>}
        </section>
      </div>}
    </main>
  );
}