-- The way back of fts-trigger-narrow.sql: the trigger as it was before 2 Jan 2027 (every UPDATE).
DROP TRIGGER IF EXISTS products_fts_au;
CREATE TRIGGER products_fts_au
AFTER UPDATE ON products
BEGIN
  INSERT INTO products_fts(products_fts, rowid, product_name, brand, subcategory, retailer, merchant_category)
  VALUES('delete', old.id, old.product_name, old.brand, old.subcategory, old.retailer, old.merchant_category);
  INSERT INTO products_fts(rowid, product_name, brand, subcategory, retailer, merchant_category)
  VALUES(new.id, new.product_name, new.brand, new.subcategory, new.retailer, new.merchant_category);
END;
