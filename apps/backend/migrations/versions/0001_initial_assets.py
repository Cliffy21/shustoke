"""Create the shared catalog when needed and add durable product images."""

from alembic import op

revision = "0001_initial_assets"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The quoted Product shape matches the existing Prisma schema. IF NOT EXISTS
    # allows this migration to coexist with a database already initialized by Prisma.
    op.execute(
        '''
        CREATE TABLE IF NOT EXISTS "Product" (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            sku TEXT NOT NULL UNIQUE,
            category TEXT NOT NULL,
            "priceCents" INTEGER NOT NULL,
            stock INTEGER NOT NULL,
            active BOOLEAN NOT NULL DEFAULT TRUE,
            badge TEXT NOT NULL,
            color TEXT NOT NULL,
            mark TEXT NOT NULL,
            "inStock" BOOLEAN NOT NULL,
            "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
        '''
    )
    op.execute(
        '''
        INSERT INTO "Product" (id, name, sku, category, "priceCents", stock, active, badge, color, mark, "inStock")
        VALUES
            ('cloudrunner-02', 'Cloudrunner 02', 'SHS-CR02-CRM', 'Running', 14800, 128, TRUE, 'Bestseller', 'runner', '02', TRUE),
            ('studio-high', 'Studio High', 'SHS-SH01-OLV', 'Lifestyle', 17200, 46, TRUE, 'Just landed', 'studio', 'SH', TRUE),
            ('terrain-one', 'Terrain One', 'SHS-TR01-SND', 'Everyday', 15600, 8, TRUE, 'Limited run', 'terrain', 'T1', TRUE)
        ON CONFLICT (id) DO NOTHING
        '''
    )
    op.execute('CREATE INDEX IF NOT EXISTS "Product_active_idx" ON "Product" (active)')
    op.execute('CREATE INDEX IF NOT EXISTS "Product_category_idx" ON "Product" (category)')
    op.execute(
        '''
        CREATE TABLE IF NOT EXISTS product_images (
            id VARCHAR(36) PRIMARY KEY,
            product_id TEXT NOT NULL REFERENCES "Product" (id) ON DELETE CASCADE,
            name VARCHAR(255) NOT NULL,
            category VARCHAR(32) NOT NULL,
            storage_name VARCHAR(80) NOT NULL UNIQUE,
            content_type VARCHAR(32) NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
        '''
    )
    op.execute(
        'CREATE INDEX IF NOT EXISTS ix_product_images_product_created '
        'ON product_images (product_id, created_at DESC)'
    )
    op.execute(
        '''
        CREATE TABLE IF NOT EXISTS alembic_version (
            version_num VARCHAR(32) NOT NULL PRIMARY KEY
        )
        '''
    )


def downgrade() -> None:
    op.execute('DROP TABLE IF EXISTS product_images')
