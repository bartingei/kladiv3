import { saveSupplier } from "@/actions/owner";
import { ActionForm, Field } from "@/components/form";
import { phoneText } from "@/lib/rider";

export const SupplierForm = ({ supplier }: { supplier?: { id: number; name: string; phone: string; place: string; notes: string } }) => (
  <ActionForm action={saveSupplier} submit={supplier ? "Save" : "Add supplier"} buttonClass={`btn justify-self-start ${supplier ? "btn-line" : "btn-buy"}`} className="grid gap-4 sm:grid-cols-2">
    <input type="hidden" name="id" value={supplier?.id ?? ""} />
    <Field id="name" label="Name" required maxLength={100} defaultValue={supplier?.name} autoComplete="off" />
    <Field id="phone" label="Phone (optional)" type="tel" maxLength={30} defaultValue={supplier?.phone ? phoneText(supplier.phone) : ""} autoComplete="off" />
    <div className="sm:col-span-2"><Field id="place" label="Where (optional)" maxLength={120} defaultValue={supplier?.place} placeholder="Market, stall or town" autoComplete="off" /></div>
    <label className="label sm:col-span-2">Notes (optional)<textarea name="notes" maxLength={1000} defaultValue={supplier?.notes} className="field mt-1 min-h-20!" /></label>
  </ActionForm>
);
