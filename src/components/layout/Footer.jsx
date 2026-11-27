import { useMemo } from "react";
import { getContentText } from "../../services/siteContentApi.js";

const titleFromDivision = (division) =>
  division.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

// These are the six division identifiers accepted by the existing Product model.
const supportedDivisions = [
  "labels-stickers",
  "race-event-numbers",
  "mtb-boards",
  "stamps",
  "trophies",
  "laser-cut-work",
];

const Footer = ({ content, navigate, navigateToDivision, divisionsState = [], products = [], productsStatus = "loading" }) => {
  const currentYear = new Date().getFullYear();

  const text = (key, fallback = "") => getContentText(content, key) || fallback;
  const categories = useMemo(() => {
    return supportedDivisions.map((divisionId) => {
      const siteDivision = divisionsState.find((division) => division.id === divisionId);
      const hasActiveProduct = products.some((product) => product?.division === divisionId);
      return {
        id: divisionId,
        name: siteDivision?.name || titleFromDivision(divisionId),
        available: hasActiveProduct,
      };
    });
  }, [products, divisionsState]);

  const contact = content?.contact || content?.footer?.contact || content?.footer?.contactInfo || {};
  const contactEmail = contact.email || content?.footer?.email;
  const contactPhone = contact.phone || contact.phoneNumber || content?.footer?.phone || content?.footer?.phoneNumber;
  const contactAddress = contact.address || content?.footer?.address;
  const socialSource = content?.footer?.social || content?.social || [];
  const socialEntries = Array.isArray(socialSource)
    ? socialSource.map(item => [item?.platform || item?.name || item?.label, item?.url || item?.href])
    : Object.entries(socialSource);
  const socialLinks = socialEntries
    .filter(([, href]) => typeof href === "string" && /^https?:\/\//i.test(href));
  const legal = content?.legal || content?.footer?.legal || {};
  const privacyUrl = legal.privacyPolicyUrl || legal.privacyPolicy || content?.footer?.privacyPolicyUrl;
  const termsUrl = legal.termsUrl || legal.termsAndConditionsUrl || content?.footer?.termsUrl || content?.footer?.termsAndConditionsUrl;
  const isWebUrl = (value) => typeof value === "string" && /^https?:\/\//i.test(value);

  const quickLinks = [
    { label: "Home", route: "home" },
    { label: "Catalog", route: "catalog" },
    { label: "About", href: "#footer-about" },
    { label: "Contact", href: "#footer-contact" },
  ];

  return (
    <footer className="mt-20 border-t border-zinc-800 bg-zinc-950 text-zinc-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <section id="footer-about" aria-labelledby="footer-brand-heading">
            <button
              type="button"
              onClick={() => navigate("home")}
              className="mb-5 flex items-center gap-3 text-left"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500 text-lg font-black text-zinc-950">
                {text("brand.monogram", "DH")}
              </span>
              <span id="footer-brand-heading" className="text-xl font-bold text-white">
                {text("brand.name", "Digital Heroes")}
              </span>
            </button>
            <p className="max-w-sm text-sm leading-7 text-zinc-400">
              {text("footer.description", "Custom print and production for brands, events and creative projects.")}
            </p>
          </section>

          <nav aria-label="Footer quick links">
            <h2 className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-white">Quick Links</h2>
            <ul className="space-y-3 text-sm">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  {link.route ? (
                    <button type="button" onClick={() => navigate(link.route)} className="transition-colors hover:text-amber-400">
                      {link.label}
                    </button>
                  ) : (
                    <a href={link.href} className="transition-colors hover:text-amber-400">{link.label}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Product categories">
            <h2 className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-white">Product Divisions</h2>
            <ul className="space-y-3 text-sm">
              {categories.map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => navigateToDivision(category.id)}
                    className={`text-left transition-colors hover:text-amber-400 ${!category.available && productsStatus === "ready" ? "text-zinc-500" : ""}`}
                    aria-label={`${category.name}${!category.available && productsStatus === "ready" ? " (no active products currently listed)" : ""}`}
                  >
                    {category.name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <section id="footer-contact" aria-labelledby="footer-contact-heading">
            <h2 id="footer-contact-heading" className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-white">Contact</h2>
            <div className="space-y-3 text-sm">
              {contactEmail && <p><a className="break-all transition-colors hover:text-amber-400" href={`mailto:${contactEmail}`}>{contactEmail}</a></p>}
              {contactPhone && <p><a className="transition-colors hover:text-amber-400" href={`tel:${contactPhone}`}>{contactPhone}</a></p>}
              {contactAddress && <p className="leading-6">{contactAddress}</p>}
              {!contactEmail && !contactPhone && !contactAddress && <p className="text-zinc-500">Contact details have not been published.</p>}
              {socialLinks.length > 0 && (
                <ul className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                  {socialLinks.map(([name, href]) => (
                    <li key={name}><a href={href} target="_blank" rel="noreferrer" className="capitalize transition-colors hover:text-amber-400">{name}</a></li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-zinc-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-center text-xs text-zinc-500 sm:text-left">
            {text("footer.copyright", `© ${currentYear} ${text("brand.name", "Digital Heroes")}. All rights reserved.`)}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:justify-end">
            {isWebUrl(privacyUrl) && <a href={privacyUrl} className="transition-colors hover:text-amber-400">Privacy Policy</a>}
            {isWebUrl(termsUrl) && <a href={termsUrl} className="transition-colors hover:text-amber-400">Terms &amp; Conditions</a>}
            <button type="button" onClick={() => navigate("home")} className="font-semibold transition-colors hover:text-amber-400">
              Back to Home ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
