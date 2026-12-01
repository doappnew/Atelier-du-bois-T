import { Link } from "react-router-dom";
import { availabilityLabel, priceLabel, type Product } from "../lib/api";

export default function ProductCard({ product }: { product: Product }) {
  const img = product.images[0]?.url;
  const dispo = product.availability === "AVAILABLE";
  return (
    <Link
      to={`/produit/${product.slug}`}
      className="block overflow-hidden rounded-xl border border-pierre-300 bg-white shadow-sm transition hover:shadow-md"
    >
      <div className="aspect-square bg-pierre-100">
        {img && <img src={img} alt={product.name} loading="lazy" className="h-full w-full object-cover" />}
      </div>
      <div className="p-3">
        <p className="text-xs text-vert-500">{product.category.name}</p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-medium">{product.name}</h3>
        <p className="mt-1 font-titre text-lg text-vert-700">{priceLabel(product)}</p>
        <p className={`mt-1 text-xs ${dispo ? "text-piVert" : "text-vert-500"}`}>
          {availabilityLabel[product.availability]}
        </p>
      </div>
    </Link>
  );
}
