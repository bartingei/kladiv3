"use client";

import Image from "next/image";
import { useState } from "react";
import { saveProduct, uploadImage } from "@/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { conditions, departments } from "@/config/shop";

type Option = { id: number | null; size: string; colour: string; stock: number; was: number };
type Product = { id: number; name: string; description: string; brand: string | null; categoryId: number; department: string; condition: string; price: number; compareAtPrice: number | null; cost: number | null; costEstimated: boolean; supplierId: number | null; images: string[]; colourImages: Record<string, string>; active: boolean; featured: boolean; variants: Option[] };

/** Phone photos are often over 5 MB, so they are made smaller before they are sent. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.88));
  } catch { return file; }
}

export function ProductForm({ product, categories, suppliers }: { product: Product | null; categories: { id: number; name: string }[]; suppliers: { id: number; name: string }[] }) {
  const [images, setImages] = useState(product?.images ?? []);
  const [options, setOptions] = useState<(Option & { key: number })[]>((product?.variants ?? [{ id: null, size: "", colour: "", stock: 1, was: 0 }]).map((o, key) => ({ ...o, key })));
  const [nextKey, setNextKey] = useState(options.length);
  const [colourImages, setColourImages] = useState<Record<string, string>>(product?.colourImages ?? {});
  const colours = [...new Set(options.map((o) => o.colour.trim()).filter(Boolean))];
  const showsColour = (src: string, colour: string) => setColourImages((all) => ({ ...Object.fromEntries(Object.entries(all).filter(([c, s]) => s !== src && c !== colour)), ...(colour ? { [colour]: src } : {}) }));
  const [upload, setUpload] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const change = (key: number, part: Partial<Option>) => setOptions((all) => all.map((o) => (o.key === key ? { ...o, ...part } : o)));

  async function addPhotos(files: FileList) {
    setUpload({ busy: true });
    let error: string | undefined;
    for (const file of Array.from(files).slice(0, 8 - images.length)) {
      const form = new FormData();
      form.set("file", new File([await shrink(file)], "photo.jpg"));
      const result = await uploadImage(form).catch(() => ({ url: undefined, error: "The upload did not go through. Try again." }));
      if (result.url) setImages((all) => [...all, result.url!]);
      else error = result.error;
    }
    setUpload({ busy: false, error });
  }

  return (
    <ActionForm action={saveProduct} submit={upload.busy ? "Wait for the photos" : "Save product"} className="mt-5 grid max-w-4xl gap-4">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input type="hidden" name="colourImages" value={JSON.stringify(colourImages)} />
      <input type="hidden" name="variants" value={JSON.stringify(options.map(({ id, size, colour, stock, was }) => ({ id, size, colour, stock, was })))} />
      <section className="panel grid gap-4">
        <h2>Photos</h2>
        <ul className="flex flex-wrap gap-3">
          {images.map((src, i) => (
            <li key={src} className="w-28">
              <div className="relative aspect-[4/5] bg-ground"><Image src={src} alt={`Photo ${i + 1}`} fill sizes="112px" className="object-contain" /></div>
              <div className="flex justify-between text-sm">
                {i ? <button type="button" className="link min-h-11" onClick={() => setImages([src, ...images.filter((s) => s !== src)])}>Make first</button> : <span className="grid min-h-11 items-center">First</span>}
                <button type="button" className="link min-h-11" aria-label={`Remove photo ${i + 1}`} onClick={() => setImages(images.filter((s) => s !== src))}>Remove</button>
              </div>
              {colours.length > 1 ? (
                <select aria-label={`Colour in photo ${i + 1}`} value={colours.find((c) => colourImages[c] === src) ?? ""} onChange={(e) => showsColour(src, e.target.value)} className="field px-1! text-sm!">
                  <option value="">Any colour</option>{colours.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : null}
            </li>
          ))}
        </ul>
        {colours.length > 1 ? <p className="text-sm text-muted">Choose the colour under a photo, and the shop shows that photo when a customer picks the colour.</p> : null}
        {images.length < 8 ? <label className="label">Add photos<input type="file" accept="image/*" multiple disabled={upload.busy} className="field mt-1" onChange={(e) => { if (e.target.files?.length) void addPhotos(e.target.files); e.target.value = ""; }} /></label> : null}
        <p aria-live="polite" className="text-sm">{upload.busy ? "Uploading…" : upload.error ? <span className="text-red">{upload.error}</span> : "The first photo shows in the shop. Up to 8."}</p>
      </section>
      <section className="panel grid gap-4 sm:grid-cols-2">
        <h2 className="sm:col-span-2">Details</h2>
        <div className="sm:col-span-2"><Field id="name" label="Name" required maxLength={120} defaultValue={product?.name} /></div>
        <label className="label sm:col-span-2">Description<textarea name="description" maxLength={4000} defaultValue={product?.description} className="field mt-1" placeholder="Fabric, fit, measurements, and any marks or repairs" /></label>
        <label className="label">Category<select name="categoryId" defaultValue={product?.categoryId} className="field mt-1">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="label">For<select name="department" defaultValue={product?.department ?? "unisex"} className="field mt-1">{Object.entries(departments).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="label">Condition<select name="condition" defaultValue={product?.condition ?? "good"} className="field mt-1">{Object.entries(conditions).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <Field id="brand" label="Brand (optional)" maxLength={60} defaultValue={product?.brand ?? ""} />
        <Field id="price" label="Price in KSh" type="number" min={1} required defaultValue={product?.price} />
        <Field id="compareAtPrice" label="Old price in KSh (optional)" type="number" min={0} defaultValue={product?.compareAtPrice ?? ""} hint="Fill this in to show the piece as on sale." />
        <div><Field id="cost" label="Buying cost of one piece in KSh (optional)" type="number" min={0} defaultValue={product?.cost ?? ""} hint={product?.costEstimated ? "This is an estimate. Change it to what you really paid. Customers never see this." : "What you paid for it. Customers never see this. Pieces already sold keep the cost they had."} /></div>
        <div><label className="label" htmlFor="supplierId">Bought from (optional)</label><select id="supplierId" name="supplierId" defaultValue={product?.supplierId ?? ""} className="field"><option value="">Not filled in</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><p className="mt-1 text-sm text-muted">{suppliers.length ? "Customers never see this." : "Add your suppliers on the Suppliers page first."}</p></div>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="size-5 accent-gold-dark" />Show in the shop</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="featured" defaultChecked={product?.featured} className="size-5 accent-gold-dark" />Put first on the home page</label>
      </section>
      <section className="panel">
        <h2>Sizes, colours and stock</h2>
        <ul className="mt-3 grid gap-3">
          {options.map((o, i) => (
            <li key={o.key} className="grid grid-cols-2 items-end gap-3 border-b border-line pb-3 sm:grid-cols-[1fr_1fr_6rem_auto]">
              <label className="label">Size<input value={o.size} maxLength={30} required placeholder="M, 32, 39, One size" onChange={(e) => change(o.key, { size: e.target.value })} className="field mt-1" /></label>
              <label className="label">Colour<input value={o.colour} maxLength={30} onChange={(e) => change(o.key, { colour: e.target.value })} className="field mt-1" /></label>
              <label className="label">In stock<input type="number" min={0} required value={Number.isNaN(o.stock) ? "" : o.stock} onChange={(e) => change(o.key, { stock: e.target.valueAsNumber })} className="field mt-1" /></label>
              <button type="button" className="link min-h-12" disabled={options.length === 1} aria-label={`Remove option ${i + 1}`} onClick={() => setOptions(options.filter((x) => x.key !== o.key))}>Remove</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-line btn-small mt-4" onClick={() => { setOptions([...options, { id: null, size: "", colour: options.at(-1)?.colour ?? "", stock: 1, was: 0, key: nextKey }]); setNextKey(nextKey + 1); }}>Add another option</button>
      </section>
    </ActionForm>
  );
}
