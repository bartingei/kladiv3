import Form from "next/form";
import { SearchIcon } from "./icons";

export function SearchForm({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <Form action="/shop" role="search" className="flex w-full">
      <input name="q" type="search" required maxLength={80} autoFocus={autoFocus} defaultValue={defaultValue} aria-label="Search the shop" placeholder="Search jackets, boots, bags" className="field min-w-0 flex-1 rounded-r-none border-transparent" />
      <button className="btn btn-buy rounded-l-none px-4" aria-label="Search"><SearchIcon size={18} /></button>
    </Form>
  );
}
