USE gamezone_db;
SET @has_image = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='articulos' AND COLUMN_NAME='imagen');
SET @migration = IF(@has_image=0, 'ALTER TABLE articulos ADD COLUMN imagen VARCHAR(500) NULL', 'SELECT 1');
PREPARE gz_stmt FROM @migration;
EXECUTE gz_stmt;
DEALLOCATE PREPARE gz_stmt;
