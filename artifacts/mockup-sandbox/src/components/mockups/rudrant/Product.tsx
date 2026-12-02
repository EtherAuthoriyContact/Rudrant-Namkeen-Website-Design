import { useState } from "react";
import "./_shared/styles.css";
import { Footer, Header, InquiryDialog, ProductCard } from "./_shared/Chrome";
import { findProduct, products } from "./_shared/data";

export function Product() {
  const productName = new URLSearchParams(window.location.search).get("product") ?? "Masala gathiya";
  const product = findProduct(productName);
  const related = [
    ...products.filter((item) => item.name !== product.name && item.category === product.category),
    ...products.filter((item) => item.name !== product.name && item.category !== product.category),
  ].slice(0, 3);
  const [inquiry, setInquiry] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(product.gallery[0] ?? product.image);

  return (
    <main className="rudrant">
      <Header onInquiry={setInquiry} />
      <section className="r-page-hero">
        <div className="r-page-hero-inner">
          <div className="r-page-copy r-enter">
            <span className="r-eyebrow">The Rudrant range / {product.category}</span>
            <h1 className="r-page-title">{product.name}</h1>
            <p>A familiar name from the savoury snack shelf. For current details about this selection, ask Rudrant directly.</p>
            <button className="r-button r-button--light" onClick={() => setInquiry(product.name)}>Ask about this name <span aria-hidden="true">↗</span></button>
          </div>
          <div className="r-page-photo"><img src={product.image} alt={`Rudrant product photo for ${product.name}`} /></div>
        </div>
      </section>
      <section className="r-wrap r-product-layout">
        <div className="r-product-gallery">
          <div className="r-product-photo">
            <img src={activeImage} alt={`Rudrant product or packaging photo for ${product.name}`} />
            <span className="r-product-photo-note">Rudrant product photo</span>
          </div>
          {product.gallery.length > 1 && (
            <div className="r-product-thumbs" role="group" aria-label={`More photos of ${product.name}`}>
              {product.gallery.map((image, index) => (
                <button
                  key={image}
                  className={`r-product-thumb ${activeImage === image ? "is-selected" : ""}`}
                  type="button"
                  aria-label={`Show ${index === 0 ? "first" : `photo ${index + 1}`} of ${product.name}`}
                  aria-pressed={activeImage === image}
                  onClick={() => setActiveImage(image)}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="r-product-copy">
          <span className="r-eyebrow">A closer look · {product.category}</span>
          <h2 className="r-section-title">{product.name}</h2>
          <p>Explore the Rudrant product and packaging photos for {product.name}. For current product details, send us a WhatsApp enquiry.</p>
          <div className="r-product-facts">
            <div className="r-product-fact"><span>Category</span><span>{product.category}</span></div>
            <div className="r-product-fact"><span>Photos</span><span>{product.gallery.length} product {product.gallery.length === 1 ? "image" : "images"}</span></div>
            <div className="r-product-fact"><span>Enquiry</span><span>WhatsApp draft</span></div>
          </div>
          <button className="r-button" onClick={() => setInquiry(product.name)}>Prepare a question <span aria-hidden="true">↗</span></button>
        </div>
      </section>
      <section className="r-related">
        <div className="r-wrap">
          <div className="r-related-head">
            <div><span className="r-eyebrow">From the wider selection</span><h2 className="r-section-title">Keep browsing.</h2></div>
            <a className="r-text-link" href="/__mockup/preview/rudrant/Home#our-range">Back to the range <span>→</span></a>
          </div>
          <div className="r-related-grid">{related.map((item) => <ProductCard key={item.name} {...item} />)}</div>
        </div>
      </section>
      <Footer />
      <InquiryDialog open={inquiry !== null} product={inquiry ?? product.name} onClose={() => setInquiry(null)} />
    </main>
  );
}

export default Product;
