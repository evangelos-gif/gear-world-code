-- L404 (part A of the D1 costs, the owner's decision of 31 Dec 2026): the search index of the older sites is written again only when
-- a searchable text (or the id) changes, not at every price or date. The same trigger the Construction site has already.
DROP TRIGGER IF EXISTS products_fts_au;
CREATE TRIGGER products_fts_au
AFTER UPDATE OF product_name, brand, subcategory, retailer, merchant_category, id ON products
BEGIN
  INSERT INTO products_fts(products_fts, rowid, product_name, brand, subcategory, retailer, merchant_category)
  VALUES('delete', old.id, old.product_name, old.brand, old.subcategory, old.retailer, old.merchant_category);
  INSERT INTO products_fts(rowid, product_name, brand, subcategory, retailer, merchant_category)
  VALUES(new.id, new.product_name, new.brand, new.subcategory, new.retailer, new.merchant_category);
END;
