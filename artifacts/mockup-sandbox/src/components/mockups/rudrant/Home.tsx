import { useMemo, useState } from "react";
import "./_shared/styles.css";
import { Footer, Header, InquiryDialog, ProductCard } from "./_shared/Chrome";
import { categories, products } from "./_shared/data";

export function Home() {
  const [activeCategory, setActiveCategory] = useState("All snacks");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [inquiry, setInquiry] = useState<string | null>(null);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) =>
      (activeCategory === "All snacks" || product.category === activeCategory) &&
      (!term || `${product.name} ${product.category}`.toLowerCase().includes(term)),
    );
  }, [activeCategory, search]);

  return (
    <main className="rudrant">
      <Header onInquiry={setInquiry} />
      <section className="r-home-hero">
        <div className="r-home-photo" aria-hidden="true">
          <img src="/__mockup/images/rudrant-hero.jpg" alt="" />
        </div>
        <div className="r-home-copy r-enter">
          <span className="r-eyebrow">Rudrant Namkeen · A temporary identity</span>
          <h1>Good things<br />go <em>around.</em></h1>
          <p>Namkeen has a way of finding its place: beside a cup of chai, in the middle of the table, or passed to someone you love.</p>
          <div className="r-home-actions">
            <a className="r-button" href="#our-range">Find your favourite <span aria-hidden="true">↓</span></a>
            <button className="r-home-outline" onClick={() => setInquiry("Namkeen range")}>Ask us about namkeen <span aria-hidden="true">↗</span></button>
          </div>
          <span className="r-hero-footnote">A savoury pause, shared.</span>
        </div>
        <div className="r-hero-sticker"><span>For the<br />table<br />between us</span><i aria-hidden="true">R</i></div>
        <span className="r-visually-hidden">Illustrative snack photography.</span>
      </section>

      <section className="r-marquee" aria-label="Rudrant snack moments">
        <div>THE SNACK BOWL IN THE MIDDLE <span>·</span> A PAUSE BETWEEN THINGS <span>·</span> PASS IT AROUND <span>·</span></div>
      </section>

      <section className="r-category-section" id="categories">
        <div className="r-wrap">
          <div className="r-category-head">
            <div><span className="r-eyebrow">A map of the range</span><h2 className="r-section-title">Start with<br />what you know.</h2></div>
            <p className="r-section-intro">A few familiar corners of the namkeen shelf. Choose a category to see what’s in the Rudrant range.</p>
          </div>
          <div className="r-category-grid">
            {categories.map((category, index) => (
              <a key={category.name} href="#our-range" className={`r-category-tile r-category-${category.color} r-enter r-delay-${(index % 3) + 1}`} onClick={() => setActiveCategory(category.name)}>
                <span className="r-category-number">0{index + 1}</span>
              <span className="r-category-glyph" aria-hidden="true">{["G", "S", "M", "C", "D", "T", "S"][index]}</span>
                <strong>{category.name}</strong>
                <small>{category.note}</small>
                <span className="r-category-arrow" aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="r-range-section" id="our-range">
        <div className="r-wrap">
          <div className="r-range-head">
            <div><span className="r-eyebrow">The Rudrant selection</span><h2 className="r-section-title">A name for<br />every craving.</h2></div>
            <p className="r-section-intro">Browse the catalogue by name or category. Product imagery is illustrative; ask Rudrant for current product details.</p>
          </div>
          <div className="r-discovery">
            <label className="r-search">
              <span className="r-visually-hidden">Search snacks</span>
              <input value={search} onChange={(event) => { setSearch(event.target.value); setShowAll(false); }} placeholder="Search the range by name…" />
              <button type="button" aria-label="Search" onClick={() => document.querySelector<HTMLInputElement>(".r-search input")?.focus()}>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7"/><path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
              </button>
            </label>
            <div className="r-filter-bar" role="group" aria-label="Filter by category">
              {["All snacks", ...categories.map((item) => item.name)].map((category) => (
                <button key={category} className={`r-filter ${activeCategory === category ? "is-active" : ""}`} onClick={() => { setActiveCategory(category); setShowAll(false); }}>{category}</button>
              ))}
            </div>
          </div>
          <div className="r-product-grid">
            {visibleProducts.slice(0, showAll ? undefined : 8).map((product) => <ProductCard key={product.name} {...product} />)}
              {visibleProducts.length === 0 && <div className="r-empty"><strong>Nothing by that name in this range.</strong><p>Try a different search or choose another category.</p></div>}
          </div>
          {visibleProducts.length > 8 && (
            <div className="r-range-more">
              <span className="r-range-count">Showing {Math.min(8, visibleProducts.length)} of {visibleProducts.length} names</span>
              <button className="r-text-link r-show-more" onClick={() => setShowAll(true)}>See the full selection <span>↗</span></button>
            </div>
          )}
        </div>
      </section>

      <section className="r-table-story" id="about">
        <div className="r-story-photo"><img src="/__mockup/images/rudrant-snacks.jpg" alt="Illustrative assortment of crunchy namkeen" loading="lazy" /></div>
        <div className="r-story-copy">
          <span className="r-eyebrow">An everyday ritual</span>
          <h2>Set out a bowl.<br /><em>Stay awhile.</em></h2>
          <p>That small pause before the next thing. The bowl that makes its way around. Namkeen belongs to the unplanned moments that turn into time together.</p>
          <a className="r-text-link" href="#our-range">Explore the range <span>→</span></a>
        </div>
        <span className="r-story-stamp">RUDRANT<br />NAMKEEN<br />ILLUSTRATIVE</span>
      </section>

      <section className="r-family-strip">
        <div className="r-wrap r-family-inner">
          <div className="r-family-mark" aria-hidden="true">R</div>
          <div><span className="r-eyebrow">Questions about a favourite?</span><h2>Let’s talk namkeen.</h2><p>Make a local WhatsApp message preview to ask about the range.</p></div>
          <button className="r-button r-button--light" onClick={() => setInquiry("Namkeen range")}>Preview an enquiry <span aria-hidden="true">↗</span></button>
        </div>
      </section>
      <Footer />
      <InquiryDialog open={inquiry !== null} product={inquiry ?? "Namkeen range"} onClose={() => setInquiry(null)} />
    </main>
  );
}

export default Home;
