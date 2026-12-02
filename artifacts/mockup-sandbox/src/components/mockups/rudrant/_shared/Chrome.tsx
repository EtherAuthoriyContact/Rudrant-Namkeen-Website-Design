import { useEffect, useState } from "react";
import { categories } from "./data";
import { getWhatsAppLink } from "./whatsapp";

type InquiryProps = { open: boolean; product: string; onClose: () => void };

export function Brand() {
  return (
    <a className="r-brand" href="/__mockup/preview/rudrant/Home" aria-label="Rudrant home">
      <span className="r-brand-word">rudrant</span>
      <span className="r-brand-note">Namkeen · A little crunch, always</span>
    </a>
  );
}

export function Header({ onInquiry }: { onInquiry: (product: string) => void }) {
  return (
    <>
      <div className="r-topline">A considered take on familiar namkeen</div>
      <header className="r-header">
        <Brand />
        <nav className="r-nav" aria-label="Main menu">
          <a href="/__mockup/preview/rudrant/Home#our-range">Our range</a>
          <a href="/__mockup/preview/rudrant/Home#categories">Categories</a>
          <a href="/__mockup/preview/rudrant/Home#about">Our table</a>
        </nav>
        <button className="r-header-action" onClick={() => onInquiry("Namkeen range")}>
          Ask Rudrant <span aria-hidden="true">↗</span>
        </button>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="r-footer">
      <div className="r-footer-main">
        <div>
          <Brand />
          <p className="r-footer-copy">A temporary visual identity for familiar savoury snacks, gathered around the table.</p>
        </div>
        <div className="r-footer-links">
          <a href="/__mockup/preview/rudrant/Home#our-range">Explore snacks</a>
          <a href="/__mockup/preview/rudrant/Home#categories">Browse categories</a>
          <a href="/__mockup/preview/rudrant/Product?product=Masala%20gathiya">Masala gathiya</a>
        </div>
      </div>
      <div className="r-footer-bottom">
          <span>Rudrant Namkeen · Temporary wordmark for this preview</span>
          <span className="r-photo-note">Product and packaging photos supplied by Rudrant.</span>
      </div>
    </footer>
  );
}

export function InquiryDialog({ open, product, onClose }: InquiryProps) {
  const [copied, setCopied] = useState(false);
  const message = `Hello Rudrant, I would like to enquire about ${product}. Could you please share the current details?`;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  useEffect(() => { if (!open) setCopied(false); }, [open]);
  if (!open) return null;
  const whatsappLink = getWhatsAppLink(message);
  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="r-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="r-dialog" role="dialog" aria-modal="true" aria-labelledby="r-dialog-title">
        <div className="r-dialog-head">
          <div>
            <span className="r-eyebrow">A note for Rudrant</span>
            <h2 id="r-dialog-title">Start a conversation.</h2>
          </div>
          <button className="r-close" aria-label="Close preview" onClick={onClose}>×</button>
        </div>
        <span className="r-preview-label">WhatsApp message preview</span>
        <div className="r-message-preview">{message}</div>
        <p className="r-dialog-caption">
          {whatsappLink
            ? "Continue to WhatsApp with this draft, then review and send it there."
            : "The WhatsApp number is not configured for this preview yet."}
        </p>
        <div className="r-dialog-actions">
          {whatsappLink && <a className="r-button" href={whatsappLink} target="_blank" rel="noopener noreferrer">Continue in WhatsApp <span aria-hidden="true">↗</span></a>}
          <button className="r-dialog-copy" onClick={copyMessage}>{copied ? "Message copied" : "Copy message"}</button>
        </div>
      </section>
    </div>
  );
}

export function ProductCard({ name, category, image }: { name: string; category: string; image: string }) {
  return (
    <a className="r-product-card" href={`/__mockup/preview/rudrant/Product?product=${encodeURIComponent(name)}`}>
      <div className="r-card-image">
        <img src={image} alt={`Rudrant product photo for ${name}`} loading="lazy" />
        <span className="r-card-mark" aria-hidden="true">↗</span>
      </div>
      <div className="r-card-info">
        <div><span className="r-card-category">{category}</span><h3 className="r-card-title">{name}</h3></div>
        <span className="r-card-arrow" aria-hidden="true">→</span>
      </div>
    </a>
  );
}
