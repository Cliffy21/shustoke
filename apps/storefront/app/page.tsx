"use client";

import { useEffect, useMemo, useState } from "react";
import type { CatalogProduct } from "@sneaker-platform/types";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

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

function SneakerArtwork({ color, mark }: { color: string; mark: string }) {
  return (
    <div className={`product-art product-art--${color}`} aria-hidden="true">
      <span className="product-art__orbit" />
      <span className="product-art__number">{mark}</span>
      <svg className="product-art__shoe" viewBox="0 0 420 250" fill="none">
        <ellipse cx="214" cy="208" rx="164" ry="15" fill="#182019" fillOpacity=".12" />
        <path d="M67 158c21-3 47-18 65-42l26-35c8-11 20-16 33-14l39 7c17 3 30 14 39 29l27 45c7 12 20 20 33 23l24 5c12 3 20 14 18 26-2 12-12 20-24 20H90c-24 0-40-18-37-39 1-13 6-22 14-25Z" fill="url(#shoeUpper)" />
        <path d="m155 111 53 24 61 5 24 30c-28 1-56-1-83-8l-72-19 17-32Z" fill="url(#shoePanel)" />
        <path d="m163 107 53 28m-42-43 53 28m-42-43 53 28" stroke="url(#laces)" strokeWidth="7" strokeLinecap="round" />
        <path d="M62 175c43 12 79 21 117 25 57 7 110 6 169 4 14 0 25 8 26 19 1 11-8 20-21 20H88c-21 0-36-14-36-33 0-14 3-27 10-35Z" fill="url(#sole)" />
        <path d="M76 190c56 16 117 24 184 24 31 0 64-1 94-4" stroke="#fff" strokeOpacity=".72" strokeWidth="4" strokeLinecap="round" />
        <path d="M116 154c17 9 35 14 53 17m124-61 24 41" stroke="#fff" strokeOpacity=".68" strokeWidth="5" strokeLinecap="round" />
        <path d="m207 128 47 7-25 34-48-14 26-27Z" fill="#fff" fillOpacity=".23" />
      </svg>
    </div>
  );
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
        return response.json() as Promise<CatalogProduct[]>;
      })
      .then((products) => {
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
        <div className="hero-visual" role="img" aria-label="Sculptural cream and green sneaker against a warm studio backdrop">
          <div className="hero-visual__sun" />
          <div className="hero-visual__label">SHUSTO / EVERYDAY<br />ISSUE NO. 04</div>
          <div className="hero-shoe-wrap">
            <span className="hero-shoe-shadow" />
            <svg className="hero-shoe" viewBox="0 0 620 370" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="heroUpper" x1="160" y1="70" x2="480" y2="320" gradientUnits="userSpaceOnUse"><stop stopColor="#f3eddf"/><stop offset="1" stopColor="#cfc6b2"/></linearGradient>
                <linearGradient id="heroPanel" x1="230" y1="110" x2="330" y2="220" gradientUnits="userSpaceOnUse"><stop stopColor="#a5ae91"/><stop offset="1" stopColor="#65735b"/></linearGradient>
                <linearGradient id="heroSole" x1="160" y1="250" x2="470" y2="310" gradientUnits="userSpaceOnUse"><stop stopColor="#fffdf5"/><stop offset="1" stopColor="#e5dece"/></linearGradient>
              </defs>
              <ellipse cx="322" cy="302" rx="221" ry="23" fill="#766d5c" fillOpacity=".15"/>
              <path d="M94 224c27-3 62-27 86-59l35-48c11-15 28-22 46-19l53 9c23 4 41 19 54 40l37 61c10 17 27 28 45 32l33 7c17 4 28 19 25 36-3 16-17 27-34 27H126c-32 0-54-24-50-53 2-18 8-31 18-33Z" fill="url(#heroUpper)"/>
              <path d="m218 159 73 32 84 7 34 41c-39 1-77-2-114-12l-99-26 22-42Z" fill="url(#heroPanel)"/>
              <path d="m229 153 74 39m-59-60 74 39m-59-60 74 39" stroke="#e9e3d6" strokeWidth="9" strokeLinecap="round"/>
              <path d="M87 247c59 16 108 29 161 35 79 10 153 8 235 5 19 0 34 11 36 26 1 15-11 27-29 27H122c-29 0-50-19-50-45 0-19 4-37 15-48Z" fill="url(#heroSole)"/>
              <path d="M107 268c78 22 163 33 255 33 43 0 89-2 131-6" stroke="#fff" strokeOpacity=".8" strokeWidth="6" strokeLinecap="round"/>
              <path d="M163 218c24 12 49 19 74 23m171-145 34 58" stroke="#fff" strokeOpacity=".65" strokeWidth="7" strokeLinecap="round"/>
            </svg>
          </div>
          <div className="hero-visual__caption"><span>FORM FOLLOWS FEELING</span><span>01 — CLOUDRUNNER</span></div>
        </div>
      </section>

      <section className="collection section-wrap" id="collection">
        <div className="section-heading"><div><p className="eyebrow">A small collection, made to go far</p><h2>Find your <em>everyday.</em></h2></div><a className="text-link" href="#collection">Shop all styles <ArrowIcon /></a></div>
        <div className="product-grid">
          {catalogStatus === "loading" && <p role="status">Loading the latest collection…</p>}
          {catalogStatus === "error" && <p role="alert">The live catalog is unavailable. Check that the API is running, then <button type="button" onClick={() => window.location.reload()}>try again</button>.</p>}
          {catalogStatus === "ready" && sneakers.length === 0 && <p>No products are available right now.</p>}
          {sneakers.map((sneaker) => (
            <article className="product-card" key={sneaker.id}>
              <div className="product-card__image">
                <span className="product-badge">{sneaker.badge}</span>
                <SneakerArtwork color={sneaker.color} mark={sneaker.mark} />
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