-- One time: products without a buying cost get a guess from their price, marked as an estimate. Real costs are left alone.
with est as (
  select p.id, (round(greatest(p.price, coalesce(p.compare_at_price, 0)) * (
    case c.slug when 'jackets' then .45 when 'shoes' then .45 when 'trousers' then .40 when 'dresses-and-skirts' then .40 when 'sets' then .40 else .35 end
    + case p.condition when 'new' then .05 when 'fair' then -.05 else 0 end) / 50) * 50)::int as cost
  from products p join categories c on c.id = p.category_id where p.cost is null
), upd as (
  update products p set cost = est.cost, cost_estimated = true from est where p.id = est.id and p.cost is null returning p.id, p.cost
)
update order_items i set cost = upd.cost, cost_estimated = true from upd where i.product_id = upd.id and i.cost is null;
