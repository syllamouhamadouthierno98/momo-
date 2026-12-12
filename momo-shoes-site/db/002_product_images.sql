CREATE TABLE IF NOT EXISTS product_images (
  product_id BIGINT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data BYTEA NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 3145728),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
