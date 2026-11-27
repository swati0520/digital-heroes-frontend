
import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";
import AdminTopbar from "./AdminTopbar.jsx";
import { fetchSiteContent } from "../../services/siteContentApi.js";
import { getProducts } from "../../services/productApi.js";

const pagePaths = {
  home: "/",
  catalog: "/catalog",
  product: "/product",
  designer: "/designer",
  gallery: "/gallery",
  customer: "/dashboard",
  admin: "/admin/dashboard",
  dashboard: "/dashboard",
  orders: "/orders",
  designs: "/designs",
  profile: "/profile",
};

const MainLayout = ({ user, logout, adminMode = false }) => {
  const [content, setContent] = useState({});
  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  const [products, setProducts] = useState([]);
  const [productsStatus, setProductsStatus] = useState(adminMode ? "ready" : "loading");
  const [productsError, setProductsError] = useState("");
  const [productsRetry, setProductsRetry] = useState(0);

  const refreshSiteContent = async () => {
    setStatus("loading");
    try {
      const nextContent = await fetchSiteContent();
      setContent(nextContent);
      setStatus("ready");
      return nextContent;
    } catch (error) {
      setStatus("unavailable");
      throw error;
    }
  };

  const [selectedDivisionId, setSelectedDivisionId] = useState(null);
  const [selectedDesignId, setSelectedDesignId] = useState(null);
  const [productConfig, setProductConfig] = useState({
    materialId: "",
    finishId: "",
    sizeId: "",
    quantity: "",
    jobReference: "",
  });

  const navigate = useNavigate();
  const location = useLocation();

  // Fetch website content
  useEffect(() => {
    const controller = new AbortController();

    fetchSiteContent({ signal: controller.signal })
      .then((data) => {
        setContent(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus("unavailable");
        }
      });

    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (adminMode) return undefined;
    const controller = new AbortController();
    getProducts({ signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result?.data)) throw new Error("The product response did not contain a list.");
        setProducts(result.data);
        setProductsStatus("ready");
        setProductsError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setProductsError(error.response?.data?.message || error.message || "Product data is unavailable.");
          setProductsStatus("unavailable");
        }
      });
    return () => controller.abort();
  }, [adminMode, productsRetry]);

  // Navigation helpers
  const go = (page) => {
    if (page === 'designer') setSelectedDesignId(null);
    navigate(pagePaths[page] || page || "/");
  };

  const navigateToDivision = (id, target = "product") => {
    if (target === 'designer') setSelectedDesignId(null);
    setSelectedDivisionId(id);
    navigate(
      target === "designer"
        ? "/designer"
        : `/product/${encodeURIComponent(id)}`
    );
  };

  const navigateToDesign = (id) => {
    setSelectedDesignId(id);
    navigate("/designer");
  };

  const showToast = (message, type = "success") => {
    (toast[type] || toast)(message);
  };

  // Shared data for all pages
  const divisionsState = content.catalog?.divisions || [];

  const pageData = {
    content,
    refreshSiteContent,
    dataStatus: status,
    products,
    productsStatus,
    productsError,
    divisionsState,
    orders: content.admin?.orders || [],
    usersList: content.admin?.users || [],
    savedDesigns: content.customer?.savedDesigns || [],
    invoices: content.customer?.invoices || [],
    user: user || {},
    productConfig,
    setProductConfig,
    selectedDivisionId,
    setSelectedDivisionId,
    selectedDesignId,
    navigateToDesign,
    priceQuote: content.catalog?.priceQuote,
    navigate: go,
    navigateToLogin: () => navigate('/login', { state: { from: location } }),
    navigateToDivision,
    showToast,
  };

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col font-sans antialiased selection:bg-amber-500 selection:text-zinc-950">
      {(status !== "ready" || productsStatus === "unavailable") && (
        <div className="flex items-center justify-center gap-3 bg-amber-50 px-4 py-2 text-sm text-zinc-700">
          <span>
            {status !== "ready"
              ? "Loading site content..."
              : productsError || "Product data is unavailable."}
          </span>

          {status === "unavailable" ? (
            <button
              className="font-semibold underline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry site content
            </button>
          ) : productsStatus === "unavailable" ? (
            <button className="font-semibold underline" onClick={() => setProductsRetry(value => value + 1)}>
              Retry products
            </button>
          ) : null}
        </div>
      )}

      {adminMode ? <AdminTopbar user={user} logout={logout} /> : <Navbar user={user} logout={logout} />}

      <main className="flex-1">
        <Outlet context={pageData} />
      </main>

      {!adminMode && (
        <Footer
          user={user}
          content={content}
          products={products}
          productsStatus={productsStatus}
          productsError={productsError}
          navigate={go}
          navigateToDivision={navigateToDivision}
          divisionsState={divisionsState}
          dataStatus={pageData.dataStatus}
        />
      )}
    </div>
  );
};

export default MainLayout;
