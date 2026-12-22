-- Demo stock items for local development (training types live in the migration).
insert into public.stock_items (name, category, unit, cost_price, sale_price, reorder_level) values
  ('Cricket Ball (Leather)', 'Balls',     'pcs', 350.00,  450.00, 10),
  ('Tennis Ball',            'Balls',     'pcs',  40.00,   60.00, 20),
  ('Batting Gloves',         'Equipment', 'pair', 900.00, 1200.00, 3),
  ('Academy Jersey',         'Apparel',   'pcs', 400.00,  600.00, 5),
  ('Stumps Set',             'Equipment', 'set', 800.00,    null, 1)
on conflict (name) do nothing;
